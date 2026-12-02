import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {validateChallenge,challengeQuery,evaluateChallenge,simulate} from '../powerforge/forge-lab-model.js';
import {createLabDatabase,populateLab,challengeRows,selectReplay} from '../powerforge/forge-lab-db.js';
import {replayBattle} from '../powerforge/model.js';

const source=readFileSync(new URL('../powerforge/sql-wasm.js',import.meta.url),'utf8').replace('export default initSqlJs;','');
const forgeLab=fileURLToPath(new URL('../powerforge/',import.meta.url));
const scope={module:{exports:{}},require:createRequire(import.meta.url),__dirname:forgeLab,process,console,TextDecoder,TextEncoder,WebAssembly,setTimeout,clearTimeout};
vm.runInNewContext(source,scope);
const SQL=await scope.initSqlJs({locateFile:()=>fileURLToPath(new URL('../powerforge/sql-wasm.wasm',import.meta.url))});
const db=createLabDatabase(SQL);
const summary=populateLab(db);
const base={formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus',policy:'any',minHp:0,maxTurns:60,noAction:''};

test('matrix is complete before any challenge runs',()=>{
 assert.equal(summary.experiments,2304);
});

test('a challenge is bounded and structured, with no free-form SQL or absolute goals',()=>{
 for(const bad of [
  {...base,formA:'unknown'},
  {...base,formB:'unknown'},
  {...base,arena:'moon'},
  {...base,foe:'dragon'},
  {...base,policy:'optimal'},
  {...base,minHp:-1},
  {...base,minHp:109},
  {...base,minHp:1.5},
  {...base,maxTurns:0},
  {...base,maxTurns:61},
  {...base,noAction:'DROP TABLE actions'}
 ])assert.throws(()=>validateChallenge(bad));
 const q=challengeQuery(base);
 assert.match(q.sql,/^SELECT/);
 assert.equal((q.sql.match(/\?/g)||[]).length,4,'scenario values are bound parameters');
 assert.deepEqual(q.params,['created','revenant','graveyard','colossus']);
});

test('the exact scenario returns all four controlled policies from SQLite',()=>{
 const rows=challengeRows(db,base);
 assert.equal(rows.length,4);
 assert.deepEqual([...new Set(rows.map(r=>r.policy))].sort(),['first-guard','fuse-guard','fuse-strike','second-guard']);
 for(const row of rows){
  assert.equal(row.formA,'created');assert.equal(row.formB,'revenant');assert.equal(row.arena,'graveyard');assert.equal(row.foe,'colossus');
  const replay=JSON.parse(row.replay);
  assert.deepEqual(replayBattle(replay),replayBattle(selectReplay(db,row.id)));
 }
});

test('controlled pass/fail, tradeoffs and limits are tied to scenario and policy',()=>{
 const rows=challengeRows(db,base);
 const result=evaluateChallenge(base,rows);
 assert.equal(result.pass,true);
 assert.ok(result.qualifying.length>=1);
 assert.equal(result.rows.length,4);
 assert.ok(result.rows.every(r=>r.policyLabel));
 assert.deepEqual(result.scenario,{formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus'});
 assert.ok(result.limits.some(line=>/Scenario fixed/.test(line)));
 assert.ok(result.limits.some(line=>/Policy: any of the four/.test(line)));
 assert.ok(result.limits.some(line=>/not a search of every move sequence/.test(line)));
 // Independent oracle for each policy.
 for(const row of result.rows){
  const expected=simulate({formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus',policy:row.policy});
  assert.equal(row.result,expected.result);assert.equal(row.hp,expected.hp);assert.equal(row.turns,expected.turns);
 }
 const strict=evaluateChallenge({...base,minHp:108,maxTurns:1,noAction:'fuse'},rows);
 assert.equal(strict.pass,false);
 assert.ok(strict.rows.every(r=>!r.pass));
 assert.ok(strict.rows.some(r=>r.reasons.some(reason=>/below 108 HP|over 1 turns|used fuse|did not win/.test(reason))));
 const selected=evaluateChallenge({...base,policy:'fuse-guard'},rows);
 assert.ok(selected.rows.filter(r=>r.policy!=='fuse-guard').every(r=>r.reasons.includes('not the selected policy')));
 assert.ok(selected.qualifying.every(id=>id.includes(':fuse-guard')));
});

test('challenge rows cannot be opened without strict replay verification',()=>{
 const rows=challengeRows(db,base);
 db.run('UPDATE experiments SET hp = hp - 1 WHERE id = ?',[rows[0].id]);
 assert.throws(()=>selectReplay(db,rows[0].id),/verification/);
});

test('Forge Lab page exposes the bounded challenge workflow',()=>{
 const html=readFileSync(new URL('../powerforge/forge-lab.html',import.meta.url),'utf8');
 for(const id of ['challengePanel','challengeForm','chFormA','chFormB','chArena','chFoe','chPolicy','chMinHp','chMaxTurns','chNoAction','runChallenge','challengeStatus','challengeResult','challengeLimits'])assert.ok(html.includes(`id="${id}"`),id);
 const js=readFileSync(new URL('../powerforge/forge-lab-ui.js',import.meta.url),'utf8');
 for(const token of ['evaluateChallenge','challengeRows','data-challenge-open','data-challenge-fork','runChallenge'])assert.ok(js.includes(token)||readFileSync(new URL('../powerforge/forge-lab-worker.js',import.meta.url),'utf8').includes(token),token);
});