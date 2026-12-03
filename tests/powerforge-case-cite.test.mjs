import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EVIDENCE,CASE_VERSION,emptyLog,recordQueryResult,loadLog,citeEvidence} from '../powerforge/case-model.js';

const discovered=(ids)=>{let log=emptyLog();log=recordQueryResult(log,EVIDENCE.filter(e=>ids.includes(e.id)));return log;};

test('cite fills the first empty slot without mutating the log or slots',()=>{
 const log=discovered(['EV-03','EV-04']);
 const slots=['','',''];
 const first=citeEvidence(log,'EV-03',slots);
 assert.equal(first.ok,true);
 assert.equal(first.index,0);
 assert.deepEqual(first.slots,['EV-03','','']);
 assert.deepEqual(slots,['','','']);
 const second=citeEvidence(log,'EV-04',first.slots);
 assert.equal(second.index,1);
 assert.deepEqual(second.slots,['EV-03','EV-04','']);
 assert.deepEqual(log.found,['EV-03','EV-04']);
});

test('cite rejects duplicates, full stages, unknown IDs and facts not in the validated log',()=>{
 const log=discovered(['EV-03','EV-04','EV-05','EV-06']);
 const duplicate=citeEvidence(log,'EV-03',['EV-03','','']);
 assert.equal(duplicate.ok,false);
 assert.equal(duplicate.reason,'duplicate');
 assert.deepEqual(duplicate.slots,undefined);
 const full=citeEvidence(log,'EV-06',['EV-03','EV-04','EV-05']);
 assert.equal(full.ok,false);
 assert.equal(full.reason,'full');
 const missing=citeEvidence(log,'EV-07',['','','']);
 assert.equal(missing.ok,false);
 assert.equal(missing.reason,'not-found');
 assert.equal(citeEvidence(log,'EV-99',['','','']).reason,'invalid');
 const forged=loadLog({schema:CASE_VERSION,found:['EV-03'],solved:true,culprit:true});
 assert.equal(citeEvidence(forged,'EV-05',['','','']).reason,'not-found','stored flags cannot bypass the validated log');
});

test('the case page exposes native Cite controls and a polite status region',()=>{
 const html=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 assert.ok(html.includes('id="citeStatus"'));
 assert.ok(html.includes('role="status"'));
 assert.ok(html.includes('never submits'));
 const js=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 for(const token of ['citeEvidence(','citeRow(','dataset.cite','citeStatus','sceneUnlocked(log)?2:1'])assert.ok(js.includes(token),token);
 assert.ok(!/function citeRow[\s\S]*?accuse\(/.test(js.slice(js.indexOf('function citeRow'),js.indexOf('function renderLog'))),'citing does not submit the accusation');
});