import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EVIDENCE,emptyLog,recordQueryResult,reconstructionState,checkReconstruction,RECONSTRUCTIONS} from '../powerforge/case-model.js';

const discovered=(ids)=>{let log=emptyLog();log=recordQueryResult(log,EVIDENCE.filter(e=>ids.includes(e.id)));return log;};

test('locked reconstructions name only the missing IDs, never the witnesses or claims',()=>{
 const empty=reconstructionState(emptyLog());
 assert.equal(empty.length,3);
 for(const state of empty){
  assert.equal(state.unlocked,false);
  assert.match(state.message,/Locked: discover EV-\d\d and EV-\d\d/);
  const text=JSON.stringify(state);
  for(const hidden of ['Orsa','Pell','Dova','rope was cut','thirteenth stroke'])assert.ok(!text.includes(hidden),'no spoiler '+hidden);
 }
 const partial=reconstructionState(discovered(['EV-03']));
 assert.equal(partial[0].unlocked,false);
 assert.match(partial[0].message,/EV-04 has not been discovered/);
 assert.ok(!JSON.stringify(partial[0]).includes('Orsa'));
});

test('each reconstruction unlocks only when both statements are in the canonical log',()=>{
 const states=reconstructionState(discovered(['EV-03','EV-04','EV-07','EV-02','EV-01']));
 assert.equal(states[0].unlocked,true);
 assert.equal(states[0].first.claim,'The tower rope was cut before noon.');
 assert.equal(states[0].second.witness,'Bellringer Orsa');
 assert.equal(states[1].unlocked,true);
 assert.equal(states[1].first.id,'EV-07');
 assert.equal(states[1].second.id,'EV-02');
 assert.equal(states[2].unlocked,true);
 assert.equal(states[2].first.hour,11);
 assert.equal(states[2].second.hour,11);
});

test('the cut and key reconstructions accept the supported order and explain wrong choices',()=>{
 const log=discovered(['EV-03','EV-04','EV-07','EV-02']);
 const first=checkReconstruction(log,'cut-before-stair','first');
 assert.equal(first.ok,true);
 assert.equal(first.correct,true);
 assert.match(first.message,/Supported: EV-03 reports the rope cut before noon/);
 const wrong=checkReconstruction(log,'cut-before-stair','second');
 assert.equal(wrong.correct,false);
 assert.match(wrong.message,/Not supported: EV-03 reports the rope cut before noon/);
 const key=checkReconstruction(log,'key-before-stroke','first');
 assert.equal(key.correct,true);
 assert.match(key.message,/key came first in the record/);
});

test('the same-hour pair is undetermined and explains why an assumed order is unsupported',()=>{
 const log=discovered(['EV-01','EV-07']);
 const correct=checkReconstruction(log,'same-hour-order','undetermined');
 assert.equal(correct.correct,true);
 assert.match(correct.message,/Both statements are recorded at eleven/);
 assert.match(correct.message,/assuming one would go beyond the reports/);
 for(const choice of ['first','second']){
  const wrong=checkReconstruction(log,'same-hour-order',choice);
  assert.equal(wrong.correct,false);
  assert.match(wrong.message,/no finer order/);
 }
});

test('answers are retryable, do not mutate the log and refuse locked or unknown inputs',()=>{
 const log=discovered(['EV-03','EV-04']);
 const before=JSON.stringify(log);
 assert.equal(checkReconstruction(log,'cut-before-stair','first').correct,true);
 assert.equal(checkReconstruction(log,'cut-before-stair','second').correct,false);
 assert.equal(checkReconstruction(log,'cut-before-stair','first').correct,true,'retry freely');
 assert.equal(JSON.stringify(log),before,'no case/backup/unlock mutation');
 assert.equal(checkReconstruction(emptyLog(),'cut-before-stair','first').unlocked,false);
 assert.match(checkReconstruction(log,'unknown','first').error,/Unknown reconstruction/);
 assert.match(checkReconstruction(log,'cut-before-stair',undefined).error,/Choose an answer/);
});

test('the case page exposes the reconstruction workbench and keyboard-native controls',()=>{
 const html=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 assert.ok(html.includes('id="reconstructHeading"'));
 assert.ok(html.includes('id="reconstructList"'));
 assert.ok(html.includes('not objective truth'));
 const js=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 for(const token of ['reconstructionState(','checkReconstruction(','renderReconstructions(','data-recon','type="radio"'])assert.ok(js.includes(token),token);
 assert.ok(js.includes('document.querySelector(`input[name="recon-${id}"]:checked`)'));
 const css=readFileSync(new URL('../powerforge/case.css',import.meta.url),'utf8');
 assert.ok(css.includes('.recon-card'));
 assert.ok(css.includes('min-height:44px'));
});