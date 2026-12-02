import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {EVIDENCE,buildQuery,emptyLog,recordQueryResult,accuse} from '../powerforge/case-model.js';
import {caseConclusion} from '../powerforge/case-effect.js';
import {parseTale,replayTale,TALE_SCHEMA} from '../powerforge/tales.js';
import {buildBellInquest,inquestFromTaleRecord,bellInquestReceipt,verifyBellInquestReceipt,INQUEST_SCHEMA} from '../powerforge/bell-inquest.js';
import {replayBattle,RULES_VERSION} from '../powerforge/model.js';

const tale=parseTale(readFileSync(new URL('../powerforge/tales/bell-crypt.html',import.meta.url),'utf8'));

function solvedCase(){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE evidence (id TEXT PRIMARY KEY, witness TEXT, place TEXT, hour INTEGER, claim TEXT, signed INTEGER)');
 const insert=db.prepare('INSERT INTO evidence VALUES (?,?,?,?,?,?)');
 for(const e of EVIDENCE)insert.run(e.id,e.witness,e.place,e.hour,e.claim,e.signed);
 let log=emptyLog();
 const ask=(name,value)=>{const q=buildQuery(name,value);log=recordQueryResult(log,db.prepare(q.sql).all(...q.params));};
 ask('byPlace','North Tower');
 ask('byWitness','Warden Pell');
 ask('byWitness','Ledger Clerk Imre');
 ask('byWitness','Bellringer Orsa');
 ask('byWitness','Sexton Dova');
 ask('byWitness','Gatekeeper Brann');
 const first=accuse(log,['EV-03','EV-04','EV-05']);
 assert.equal(first.ok,true);
 const second=accuse(first.log,['EV-05','EV-06','EV-07'],2);
 assert.equal(second.ok,true);
 db.close();
 return second.log;
}
const effect=caseConclusion(solvedCase());
const pair={type:'pair',a:'wraith',b:'banshee',evidence:effect};
const baselineSteps=[{type:'go',to:'Stair'},{type:'go',to:'Glass'},pair,{type:'act',action:'guard'}];
const record={schema:TALE_SCHEMA,steps:baselineSteps};

test('the paired inquest replays the same first Guard with and without the validated conclusion',()=>{
 const before=JSON.stringify({record,effect});
 const inquest=inquestFromTaleRecord(tale,record);
 assert.equal(JSON.stringify({record,effect}),before,'inputs are not mutated');
 assert.equal(inquest.available,true);
 assert.deepEqual(inquest.actions,['guard']);
 assert.equal(inquest.guardIndex,0);
 assert.equal(inquest.turn,1);
 assert.deepEqual(inquest.evidenceIds,['EV-05','EV-06','EV-07']);
 assert.equal(inquest.wardGrant,12);
 assert.equal(inquest.preGuardVerified,true);
 assert.equal(inquest.withEvidence.shield,11,'19 Guard + 12 ward - 20 Glass lash');
 assert.equal(inquest.withEvidence.hp,108);
 assert.equal(inquest.withEvidence.wardUsed,true);
 assert.equal(inquest.withoutEvidence.shield,0,'the same strike without the ward');
 assert.equal(inquest.withoutEvidence.hp,107);
 assert.equal(inquest.withoutEvidence.wardUsed,false);
 assert.equal(inquest.delta.shield,11,'post-strike shield is not the +12 grant');
 assert.equal(inquest.delta.hp,1);
 assert.ok(inquest.withEvidence.log.some(line=>/cut-rope timing adds 12 shield/.test(line)));
 assert.ok(!inquest.withoutEvidence.log.some(line=>/cut-rope timing/.test(line)));
});

test('the comparison is unavailable without the conclusion or before the first Guard',()=>{
 const noEvidence={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},{type:'pair',a:'wraith',b:'banshee'},{type:'act',action:'guard'}]};
 const hidden=inquestFromTaleRecord(tale,noEvidence);
 assert.equal(hidden.available,false);
 assert.equal(hidden.hidden,true);
 const noGuard={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},pair]};
 const waiting=inquestFromTaleRecord(tale,noGuard);
 assert.equal(waiting.available,false);
 assert.equal(waiting.hidden,false);
 assert.match(waiting.reason,/first Guard/);
});

test('mismatched, incomplete and arbitrary-evidence records are unavailable',()=>{
 const baseline={schema:'powerforge-replay-v1',rules:RULES_VERSION,config:{formA:'wraith',formB:'banshee',arena:'crypt',foe:'warden'},actions:['guard']};
 assert.equal(buildBellInquest({record:baseline,effect,guardIndex:0}).available,true);
 assert.match(buildBellInquest({record:{...baseline,actions:['guard','guard']},effect,guardIndex:1}).reason,/first Guard/);
 assert.match(buildBellInquest({record:{...baseline,actions:['strike']},effect,guardIndex:0}).reason,/first Guard/);
 assert.match(buildBellInquest({record:{...baseline,config:{...baseline.config,arena:'graveyard'}},effect,guardIndex:0}).reason,/Mirror Warden/);
 assert.match(buildBellInquest({record:{...baseline,actions:['dance']},effect,guardIndex:0}).reason,/first Guard|Invalid action/);
 const arbitrary=structuredClone(effect);arbitrary.evidenceIds=['EV-01','EV-02','EV-03'];
 assert.match(buildBellInquest({record:baseline,effect:arbitrary,guardIndex:0}).reason,/EV-05, EV-06 and EV-07/);
 const absolute=structuredClone(effect);absolute.absolute=999;
 assert.match(buildBellInquest({record:baseline,effect:absolute,guardIndex:0}).reason,/Unexpected case evidence field/);
 const badRecord={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},pair,{type:'act',action:'dance'}]};
 assert.match(inquestFromTaleRecord(tale,badRecord).reason,/Invalid action|No fight|not affordable/);
});

test('the receipt carries both replay inputs, outcomes, evidence and PROV vocabulary',()=>{
 const inquest=inquestFromTaleRecord(tale,record);
 const receipt=bellInquestReceipt(inquest);
 assert.equal(receipt.schema,INQUEST_SCHEMA);
 assert.deepEqual(receipt.inputs.baseline,receipt.inputs.withoutEvidence);
 assert.deepEqual(receipt.inputs.withEvidence.evidence,effect);
 assert.deepEqual(receipt.inputs.withEvidence.actions,['guard']);
 assert.deepEqual(receipt.evidence,{effectId:effect.id,evidenceIds:['EV-05','EV-06','EV-07'],turn:1,actionIndex:0,wardGrant:12});
 assert.equal(receipt.outcomes.withEvidence.shield,11);
 assert.equal(receipt.outcomes.withoutEvidence.shield,0);
 assert.deepEqual(receipt.outcomes.postStrikeDelta,{shield:11,hp:1,mana:0,enemyHp:0});
 assert.ok(receipt.provenance.entity&&receipt.provenance.activity&&receipt.provenance.agent);
 assert.ok(receipt.limits.some(line=>/not an empirical causal estimate/.test(line)));
 assert.ok(JSON.stringify(receipt).length<20000,'receipt stays small');
 const verified=verifyBellInquestReceipt(JSON.parse(JSON.stringify(receipt)));
 assert.equal(verified.verified,true);
 const tampered=structuredClone(receipt);tampered.outcomes.withEvidence.shield=99;
 assert.throws(()=>verifyBellInquestReceipt(tampered),/outcomes do not match/);
});

test('rule versions and older imports are unchanged',()=>{
 assert.equal(RULES_VERSION,3);
 const old={schema:'powerforge-replay-v1',rules:3,config:{formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus'},actions:['guard']};
 assert.equal(replayBattle(old).turn,2);
 const plain={schema:TALE_SCHEMA,steps:[{type:'go',to:'Stair'},{type:'go',to:'Glass'},{type:'pair',a:'wraith',b:'banshee'},{type:'act',action:'guard'}]};
 assert.equal(replayTale(tale,plain).mode,'fighting');
});

test('Forge Tales exposes the paired inquest controls and receipt wiring',()=>{
 const html=readFileSync(new URL('../powerforge/tales.html',import.meta.url),'utf8');
 for(const id of ['inquestPanel','inquestHeading','inquestCompare','inquestReceipt','inquestStatus','inquestResult'])assert.ok(html.includes(`id="${id}"`),id);
 const js=readFileSync(new URL('../powerforge/tales-ui.js',import.meta.url),'utf8');
 for(const token of ['inquestFromTaleRecord(','bellInquestReceipt(','inquestCompare','inquestReceipt'])assert.ok(js.includes(token),token);
 const css=readFileSync(new URL('../powerforge/tales.css',import.meta.url),'utf8');
 assert.ok(css.includes('.inquest-table'));
 assert.ok(css.includes('@media(max-width:560px)'));
});