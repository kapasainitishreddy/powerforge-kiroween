import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {EVIDENCE,QUERIES,buildQuery,emptyLog,recordQueryResult,accuse,loadLog} from '../powerforge/case-model.js';
import {caseConclusion,validateEvidenceEffect,CASE_EFFECT_SHIELD} from '../powerforge/case-effect.js';
import {parseTale,startTale,step,replayTale,TALE_SCHEMA} from '../powerforge/tales.js';
import {chronicleTale} from '../powerforge/chronicle.js';

const tale=parseTale(readFileSync(new URL('../powerforge/tales/bell-crypt.html',import.meta.url),'utf8'));
const atGlass=()=>['Stair','Glass'].reduce((s,to)=>step(tale,s,{type:'go',to}),startTale(tale));
const atAsh=()=>['Stair','Ash'].reduce((s,to)=>step(tale,s,{type:'go',to}),startTale(tale));

/** Discover facts through the same parameterized SQL the case worker runs. */
function solvedCase(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE evidence (id TEXT PRIMARY KEY, witness TEXT, place TEXT, hour INTEGER, claim TEXT, signed INTEGER)');
 const insert=db.prepare('INSERT INTO evidence VALUES (?,?,?,?,?,?)');
 for(const e of EVIDENCE)insert.run(e.id,e.witness,e.place,e.hour,e.claim,e.signed);
 let log=emptyLog();
 const ask=(name,value)=>{const q=buildQuery(name,value);log=recordQueryResult(log,db.prepare(q.sql).all(...q.params));};
 ask('byPlace','North Tower');       // EV-01, EV-05
 ask('byWitness','Warden Pell');     // EV-02, EV-06
 ask('byWitness','Ledger Clerk Imre'); // EV-03, EV-07
 ask('byWitness','Bellringer Orsa'); // EV-01, EV-04
 ask('byWitness','Sexton Dova');     // EV-05
 ask('byWitness','Gatekeeper Brann'); // EV-06
 const first=accuse(log,['EV-03','EV-04','EV-05']);
 assert.equal(first.ok,true);
 const second=accuse(first.log,['EV-05','EV-06','EV-07'],2);
 assert.equal(second.ok,true);
 db.close();
 return second.log;
}

test('the only effect comes from the real SQLite case conclusion, never a fabricated clue',()=>{
 const unsolved=emptyLog();
 assert.equal(caseConclusion(unsolved),null);
 const stageOne=accuse(recordQueryResult(emptyLog(),EVIDENCE.filter(e=>['EV-03','EV-04','EV-05'].includes(e.id))),['EV-03','EV-04','EV-05']).log;
 assert.equal(caseConclusion(stageOne),null,'stage one alone is not the second-figure conclusion');
 const log=solvedCase();
 const effect=caseConclusion(log);
 assert.ok(effect);
 assert.deepEqual(effect.evidenceIds,['EV-05','EV-06','EV-07']);
 assert.deepEqual(effect.evidence.map(e=>e.id),['EV-05','EV-06','EV-07']);
 assert.ok(effect.evidence.every(e=>EVIDENCE.some(row=>JSON.stringify(row)===JSON.stringify(e))),'citations are exact case rows');
 assert.equal(effect.shieldBonus,CASE_EFFECT_SHIELD);
 assert.deepEqual(validateEvidenceEffect(effect),effect);
 // A stored flag without the discovered rows is not enough.
 assert.equal(caseConclusion(loadLog({schema:'powerforge-case-v2',found:['EV-05','EV-06','EV-07'],solved:true,culprit:true,queries:1})),null);
});

test('absolute or edited evidence effects are rejected, not normalized into a bonus',()=>{
 const effect=caseConclusion(solvedCase());
 for(const mutate of [
  e=>{e.shieldBonus=999;},
  e=>{e.absolute=true;},
  e=>{e.evidenceIds[0]='EV-01';},
  e=>{e.evidence[0]={...e.evidence[0],claim:'A fabricated claim'};},
  e=>{e.conclusion='The user says so.';},
  e=>{e.evidence.pop();}
 ]){
  const bad=structuredClone(effect);mutate(bad);assert.throws(()=>validateEvidenceEffect(bad));
 }
});

test('the validated conclusion changes the first-Guard shield mechanic in the Mirror Warden fight',()=>{
 const effect=caseConclusion(solvedCase());
 const paired=step(tale,atGlass(),{type:'pair',a:'wraith',b:'banshee',evidence:effect});
 assert.equal(paired.battle.evidence.id,effect.id);
 assert.equal(paired.battle.shield,0,'the ward is a mechanic, not a free opening shield');
 const guarded=step(tale,paired,{type:'act',action:'guard'});
 assert.equal(guarded.battle.evidenceWardUsed,true);
 assert.equal(guarded.battle.shield,11,'19 Guard + 12 evidence - 20 Glass lash');
 assert.ok(guarded.battle.logs.some(line=>/cut-rope timing adds 12 shield/.test(line)&&line.includes('EV-05')));
 const control=step(tale,step(tale,atGlass(),{type:'pair',a:'wraith',b:'banshee'}),{type:'act',action:'guard'});
 assert.equal(control.battle.shield,0,'without the case evidence the same Guard is fully absorbed');
 const second=step(tale,guarded,{type:'act',action:'guard'});
 assert.equal(second.battle.logs.filter(line=>/cut-rope timing adds/.test(line)).length,1,'the bonus is first-Guard only');
 const record={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},{type:'pair',a:'wraith',b:'banshee',evidence:effect},{type:'act',action:'guard'}]};
 assert.deepEqual(replayTale(tale,record),guarded,'the effect is part of the deterministic replay');
});

test('the effect cannot be attached to another encounter or smuggled through a tampered replay',()=>{
 const effect=caseConclusion(solvedCase());
 assert.throws(()=>step(tale,atAsh(),{type:'pair',a:'wraith',b:'dullahan',evidence:effect}),/only applies/);
 const bad=structuredClone(effect);bad.shieldBonus=999;
 assert.throws(()=>step(tale,atGlass(),{type:'pair',a:'wraith',b:'banshee',evidence:bad}),/absolute/);
 const record={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},{type:'pair',a:'wraith',b:'banshee',evidence:bad}]};
 assert.throws(()=>replayTale(tale,record),/absolute/);
});

test('the verified tale chronicle cites exact evidence rows and the exact ward turn',()=>{
 const effect=caseConclusion(solvedCase());
 const steps=[{type:'go',to:'Stair'},{type:'go',to:'Glass'},{type:'pair',a:'wraith',b:'banshee',evidence:effect}];
 let state=replayTale(tale,{schema:TALE_SCHEMA,steps});
 state=step(tale,state,{type:'act',action:'guard'});steps.push({type:'act',action:'guard'});
 while(state.mode==='fighting'&&steps.length<40){
  const action=state.battle.mana>=31?'fuse':'guard';
  state=step(tale,state,{type:'act',action});steps.push({type:'act',action});
 }
 const record={schema:TALE_SCHEMA,steps};
 const project=chronicleTale(tale,record);
 assert.equal(project.schema,'panelmancer-rebirth-v1');
 const evidenceBlock=project.source.blocks.find(b=>b.text.includes('EV-05')&&b.text.includes('EV-06')&&b.text.includes('EV-07'));
 assert.ok(evidenceBlock,'the chronicle carries the exact case evidence block');
 for(const id of ['EV-05','EV-06','EV-07']){
  const row=EVIDENCE.find(e=>e.id===id);
  assert.ok(evidenceBlock.text.includes(row.claim),'exact claim for '+id);
 }
 const wardPanel=project.panels.find(p=>/turn 1 — the cut-rope guard/.test(p.title));
 assert.ok(wardPanel,'the first-Guard ward turn is a panel');
 assert.ok(wardPanel.caption.includes('cut-rope timing adds 12 shield'));
 assert.ok(wardPanel.caption.includes('EV-05'));
 assert.match(project.source.note,/encounter 1 turn 1/);
 for(const panel of project.panels){
  const block=project.source.blocks.find(b=>b.id===panel.evidence.blockId);
  assert.equal(block.text.slice(panel.evidence.start,panel.evidence.end),panel.evidence.quote);
  assert.equal(panel.caption,panel.evidence.quote);
 }
 assert.deepEqual(chronicleTale(tale,record),project,'chronicle generation is deterministic');
});

test('case and tale pages expose the evidence workflow controls',()=>{
 const caseHtml=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 for(const id of ['caseConclusionCard','caseConclusionText','caseUseConclusion','caseConclusionStatus'])assert.ok(caseHtml.includes(`id="${id}"`),id);
 const talesHtml=readFileSync(new URL('../powerforge/tales.html',import.meta.url),'utf8');
 for(const id of ['fEvidence','taleChronicle'])assert.ok(talesHtml.includes(`id="${id}"`),id);
 const caseUi=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 assert.ok(caseUi.includes('caseConclusion(log)'));
 assert.ok(caseUi.includes('CASE_EFFECT_KEY'));
 const talesUi=readFileSync(new URL('../powerforge/tales-ui.js',import.meta.url),'utf8');
 assert.ok(talesUi.includes('chronicleTale(tale, record)'));
 assert.ok(talesUi.includes('useCaseEvidence'));
});