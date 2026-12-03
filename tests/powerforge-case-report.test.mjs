import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CASE_VERSION,emptyLog} from '../powerforge/case-model.js';
import {caseReport} from '../powerforge/case-report.js';

const log=(found,queries,solved=false,culprit=false)=>({schema:CASE_VERSION,found:[...found].sort(),queries,solved,culprit});

test('an empty case reports an accessible empty state, not a file',()=>{
 const report=caseReport(emptyLog());
 assert.equal(report.ok,false);
 assert.match(report.message,/No case progress/);
});

test('a partial report counts the saved log and lists only discovered facts',()=>{
 const before=JSON.stringify(log(['EV-02','EV-04','EV-05','EV-06'],1));
 const report=caseReport(log(['EV-02','EV-04','EV-05','EV-06'],1));
 assert.equal(report.ok,true);
 assert.equal(report.count,4);
 assert.equal(report.queries,1);
 assert.match(report.text,/Discovered facts: 4 of 7 · Questions asked: 1/);
 for(const id of ['EV-02','EV-04','EV-05','EV-06'])assert.ok(report.text.includes(id),id);
 for(const id of ['EV-01','EV-03','EV-07'])assert.ok(!report.text.includes(id),'undiscovered '+id);
 assert.ok(!report.text.includes('was the second figure'),'no hidden second-figure resolution');
 assert.ok(!report.text.includes('cut-rope timing'),'no hidden effect');
 assert.ok(report.text.includes('No conclusion verified yet.'));
 assert.equal(JSON.stringify(log(['EV-02','EV-04','EV-05','EV-06'],1)),before,'report is read-only');
});

test('verified stages are included only when the case model says they are solved',()=>{
 const stageOne=caseReport(log(['EV-03','EV-04','EV-05'],3,true,false));
 assert.ok(stageOne.text.includes('Stage 1: the rope was cut before the thirteenth stroke.'));
 assert.ok(!stageOne.text.includes('Warden Pell'));
 const stageTwo=caseReport(log(['EV-03','EV-04','EV-05','EV-06','EV-07'],5,true,true));
 assert.ok(stageTwo.text.includes('Stage 1: the rope was cut before the thirteenth stroke.'));
 assert.ok(stageTwo.text.includes('Stage 2: Warden Pell was the second figure beside the cut rope.'));
 assert.ok(stageTwo.text.includes('The cut-rope timing'));
 assert.ok(stageTwo.text.includes('adds 12 extra shield'));
});

test('facts are chronological from the existing timeline and carry IDs, times and signed status',()=>{
 const report=caseReport(log(['EV-07','EV-03','EV-01'],3));
 const eleven=report.text.indexOf('11:00');
 const twelve=report.text.indexOf('12:00');
 assert.ok(eleven>=0&&twelve>eleven,'hour groups are chronological');
 assert.ok(report.text.indexOf('EV-01')<report.text.indexOf('EV-07'),'IDs sort within the hour');
 assert.ok(report.text.includes('EV-03 · Ledger Clerk Imre · Archive · "The tower rope was cut before noon." · unsigned'));
 assert.ok(report.text.includes('EV-07 · Ledger Clerk Imre · Archive · "Warden Pell signed out the tower key at eleven." · signed'));
});

test('the case page exposes a separate report control and status wiring',()=>{
 const html=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 assert.ok(html.includes('id="caseReport"'));
 assert.ok(html.includes('Download case report'));
 const js=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 for(const token of ['caseReport(','CASE_REPORT_FILENAME',"'text/plain'"])assert.ok(js.includes(token),token);
});
test('the PowerForge theme keeps dark button text on the peach hover',()=>{
 const css=readFileSync(new URL('../powerforge/polish.css',import.meta.url),'utf8');
 assert.match(css,/\.btn\.secondary:hover:not\(:disabled\),\.btn\.ghost:hover:not\(:disabled\)\{[^}]*color:#201712/);
 assert.ok(!/\.btn\.secondary:hover:not\(:disabled\)[^{]*\{[^}]*color:#e1e8ed/.test(css));
});