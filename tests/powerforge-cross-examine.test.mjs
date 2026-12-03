import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EVIDENCE,emptyLog,recordQueryResult,crossExamine} from '../powerforge/case-model.js';

const discovered=(ids)=>{let log=emptyLog();log=recordQueryResult(log,EVIDENCE.filter(e=>ids.includes(e.id)));return log;};
const all=discovered(EVIDENCE.map(e=>e.id));

test('EV-03 with EV-05 corroborates the cut rope across signature status without naming a culprit',()=>{
 const before=JSON.stringify(all);
 const result=crossExamine(all,'EV-03','EV-05');
 assert.equal(result.ok,true);
 assert.equal(result.first.id,'EV-03');
 assert.equal(result.first.claim,'The tower rope was cut before noon.');
 assert.equal(result.first.signed,0);
 assert.equal(result.second.id,'EV-05');
 assert.equal(result.second.signed,1);
 assert.match(result.relationship,/corroborates the cut/);
 assert.match(result.relationship,/does not establish who made it/);
 assert.equal(JSON.stringify(all),before,'cross-examination is read-only');
});

test('EV-04 with EV-05 compares the stair and tower locations',()=>{
 const result=crossExamine(all,'EV-04','EV-05');
 assert.equal(result.ok,true);
 assert.match(result.relationship,/south stair/);
 assert.match(result.relationship,/another figure in the tower/);
 assert.match(result.relationship,/not a verdict/);
});

test('EV-06 with EV-07 links key access to the sooty return as a lead, not proof',()=>{
 const result=crossExamine(all,'EV-06','EV-07');
 assert.equal(result.ok,true);
 assert.match(result.relationship,/key record/);
 assert.match(result.relationship,/sooty return/);
 assert.match(result.relationship,/lead for an accusation, not a verdict/);
});

test('a neutral pair gets a reminder, not an invented claim',()=>{
 const result=crossExamine(all,'EV-01','EV-02');
 assert.equal(result.ok,true);
 assert.equal(result.authored,false);
 assert.match(result.relationship,/No authored relationship/);
 assert.match(result.relationship,/Compare the times and sources/);
});

test('same, undiscovered and invalid statements are refused without revealing rows',()=>{
 assert.match(crossExamine(all,'EV-03','EV-03').error,/two different/);
 assert.match(crossExamine(all,'EV-03','EV-99').error,/Choose two discovered/);
 const partial=discovered(['EV-03']);
 const hidden=crossExamine(partial,'EV-03','EV-05');
 assert.equal(hidden.ok,false);
 assert.match(hidden.error,/must be discovered/);
 assert.equal(hidden.first,undefined);
 assert.equal(hidden.second,undefined);
});

test('the case log exposes accessible cross-examination controls',()=>{
 const html=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 for(const id of ['crossHeading','crossA','crossB','crossCompare','crossStatus','crossResult'])assert.ok(html.includes(`id="${id}"`),id);
 const js=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 for(const token of ['crossExamine(','renderCrossOptions(','renderCross()','crossCompare'])assert.ok(js.includes(token),token);
 const css=readFileSync(new URL('../powerforge/case.css',import.meta.url),'utf8');
 assert.ok(css.includes('.cross-grid'));
 assert.ok(css.includes('@media(max-width:560px)'));
});