import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const source=readFileSync(new URL('../powerforge/sql-wasm.js',import.meta.url),'utf8').replace('export default initSqlJs;','');
const forgeLab=fileURLToPath(new URL('../powerforge/',import.meta.url));
const scope={module:{exports:{}},require:createRequire(import.meta.url),__dirname:forgeLab,process,console,TextDecoder,TextEncoder,WebAssembly,setTimeout,clearTimeout};
vm.runInNewContext(source,scope);const initSqlJs=scope.initSqlJs;
import {configurations,simulate,verifyExperiment,verifyTrace,filterQuery,MATRIX_SIZE,inspectEvidence} from '../powerforge/forge-lab-model.js';
import {createLabDatabase,populateLab,queryLab,selectReplay,readStoredEvidence} from '../powerforge/forge-lab-db.js';
import {replayBattle} from '../powerforge/model.js';
const wasmPath=fileURLToPath(new URL('../powerforge/sql-wasm.wasm',import.meta.url));
const SQL=await initSqlJs({locateFile:()=>wasmPath});
const db=createLabDatabase(SQL),summary=populateLab(db);
test('matrix contains all 2304 ordered, unique configurations and legal deterministic replays',()=>{
 const configs=[...configurations()];assert.equal(configs.length,MATRIX_SIZE);assert.equal(summary.experiments,2304);assert.equal(summary.actions,38745);
 const ids=new Set();for(const c of configs){const r=simulate(c);assert(!ids.has(r.id));ids.add(r.id);assert.deepEqual(verifyExperiment(r),replayBattle(r.replay));assert(r.turns<=60);}
});
test('SQL filters equal an independent direct JavaScript oracle',()=>{
 const all=[...configurations()].map(simulate);
 const scenarios=[{}, {foe:'leech',minHp:70,noAction:'fuse',result:'won'}, {foe:'warden',arena:'crypt',policy:'fuse-strike'}, {result:'timeout'}, {noAction:'guard',minHp:108}, {policy:'first-guard',result:'lost'}, {foe:'colossus',arena:'storm',result:'won',minHp:108}];
 for(const f of scenarios){const expected=all.filter(r=>(!f.foe||r.foe===f.foe)&&(!f.arena||r.arena===f.arena)&&(!f.policy||r.policy===f.policy)&&(!f.result||r.result===f.result)&&r.hp>=(f.minHp||0)&&(!f.noAction||!r.replay.actions.includes(f.noAction))).sort((a,b)=>b.hp-a.hp||a.turns-b.turns||(a.id<b.id?-1:a.id>b.id?1:0));const actual=queryLab(db,f);assert.equal(actual.total,expected.length);assert.deepEqual(actual.rows.map(r=>r.id),expected.map(r=>r.id));}
 assert.equal(queryLab(db,{foe:'leech',minHp:70,noAction:'fuse',result:'won'}).total,96);
});
test('database export round-trip preserves metadata, queries and replay selection',()=>{
 const bytes=db.export();assert.equal(new TextDecoder().decode(bytes.slice(0,15)),'SQLite format 3');const copy=new SQL.Database(bytes);assert.deepEqual(queryLab(copy,{result:'won'}),queryLab(db,{result:'won'}));const row=queryLab(copy,{}).rows[0];assert.deepEqual(selectReplay(copy,row.id),selectReplay(db,row.id));assert.equal(copy.exec("SELECT value FROM metadata WHERE key='complete'")[0].values[0][0],'true');copy.close();
});
test('corrupt statistics, foreign config, unknown policy and SQL injection parameters are rejected',()=>{
 const row=simulate([...configurations()][0]);for(const key of ['hp','enemyHp','energy','turns']){const bad=structuredClone(row);bad[key]++;assert.throws(()=>verifyExperiment(bad));}const bad=structuredClone(row);bad.formA='wraith';assert.throws(()=>verifyExperiment(bad));assert.throws(()=>simulate({...row,policy:'bad'}));for(const f of [{foe:"leech' OR 1=1--"},{minHp:109},{minHp:0.5},{noAction:'DROP TABLE actions'},{result:'fighting'}])assert.throws(()=>filterQuery(f));assert.throws(()=>selectReplay(db,"' OR 1=1--"));
});
test('query result replay is reverified, not trusted as saved final statistics',()=>{
 const row=queryLab(db,{}).rows[0];db.run('UPDATE experiments SET hp = hp - 1 WHERE id = ?',[row.id]);assert.throws(()=>selectReplay(db,row.id),/verification/);db.close();
});

test('Kiro-assisted trace regression: intermediate values, action, order, shape and replay legality',()=>{
 const sample=simulate([...configurations()][0]);const before=structuredClone(sample);assert.equal(verifyTrace(sample),true);assert.deepEqual(sample,before);
 for(const key of ['hp','energy','enemyHp','step']){const bad=structuredClone(sample);bad.trace[1][key]++;assert.throws(()=>verifyTrace(bad));}
 for(const mutate of [r=>r.trace[0].action='guard',r=>r.trace.pop(),r=>r.trace.push({...r.trace.at(-1)}),r=>delete r.trace[0].hp,r=>r.trace[0]=null,r=>r.replay.rules=99,r=>r.replay.actions[0]='unknown',r=>r.replay.config=null]){const bad=structuredClone(sample);mutate(bad);assert.throws(()=>verifyTrace(bad));}
});

test('inspect replay evidence reads real SQLite rows and reports a stored trace mismatch',()=>{
 const local=createLabDatabase(SQL),r=simulate([...configurations()][0]);
 local.run('INSERT INTO experiments VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',[r.id,r.formA,r.formB,r.arena,r.foe,r.policy,r.result,r.hp,r.enemyHp,r.energy,r.turns,JSON.stringify(r.replay)]);
 for(const a of r.trace)local.run('INSERT INTO actions VALUES (?,?,?,?,?,?)',[r.id,a.step,a.action,a.hp,a.energy,a.enemyHp]);
 const clean=readStoredEvidence(local,r.id),ok=inspectEvidence(clean.summary,clean.trace);
 assert.equal(ok.verified,true);assert.equal(ok.mismatch,null);assert.equal(ok.reproduced.id,r.id);assert.equal(ok.reproduced.turns,r.turns);assert.equal(ok.reproduced.result,r.result);assert.equal(ok.traceDetail.reproduced.hp,r.trace[0].hp);
 const wrongId=inspectEvidence({...clean.summary,id:'unexpected'},clean.trace);
 assert.equal(wrongId.verified,false);assert.match(wrongId.mismatch,/Experiment ID/);assert.equal(wrongId.reproduced.id,r.id);
 local.run('UPDATE actions SET hp = hp + 1 WHERE experiment_id = ? AND step = 1',[r.id]);
 const stored=readStoredEvidence(local,r.id),bad=inspectEvidence(stored.summary,stored.trace);
 assert.equal(bad.verified,false);assert.match(bad.mismatch,/Trace/);assert.equal(bad.stored.id,r.id);assert.equal(bad.reproduced.turns,r.turns);
 assert.equal(bad.traceDetail.stored.hp,r.trace[0].hp+1);assert.equal(bad.traceDetail.reproduced.hp,r.trace[0].hp);
 local.close();
});
