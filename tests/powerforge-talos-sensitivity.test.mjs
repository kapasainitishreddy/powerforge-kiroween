import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {citationSensitivity,prefixSensitivity,HYPOTHETICAL_PREFIX,SENSITIVITY_SCHEMA} from '../powerforge/talos-sensitivity.js';
import {buildBellInquest,bellInquestReceipt} from '../powerforge/bell-inquest.js';
import {replayBattle} from '../powerforge/model.js';
import {SECOND_CLUES} from '../powerforge/case-model.js';

// Windows checkouts may use CRLF; normalize before matching file text.
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const text=read('tests/fixtures/talos-receipt.json');
const fixture=JSON.parse(text);
const GATE='Case evidence must cite EV-05, EV-06 and EV-07.';

test('three leave-one-citation-out checks use the real gate and canonical IDs',()=>{
 const result=citationSensitivity(text);
 assert.equal(result.ok,true,result.error);
 const rec=result.report.recorded;
 assert.equal(result.report.schema,SENSITIVITY_SCHEMA);
 assert.deepEqual(rec.omissions.map(o=>o.omitted),SECOND_CLUES);
 assert.deepEqual(rec.omissions.map(o=>o.cited),[['EV-06','EV-07'],['EV-05','EV-07'],['EV-05','EV-06']]);
 for(const o of rec.omissions){
  assert.deepEqual(o.gate,{accepted:false,reason:GATE});
  assert.deepEqual(o.replayBuilder,{available:false,reason:GATE});
  assert.equal(o.ward,'disabled');
  assert.equal(o.outcome.wardGrant,0);
  assert.equal(o.outcome.wardUsed,false);
 }
});

test('rejected conclusions compare against the existing without-evidence replay, not a partial ward',()=>{
 const rec=citationSensitivity(text).report.recorded;
 assert.equal(rec.original.wardGrant,12);
 assert.equal(rec.original.shield,fixture.outcomes.withEvidence.shield);
 assert.equal(rec.original.hp,fixture.outcomes.withEvidence.hp);
 const without=replayBattle(fixture.inputs.baseline);
 for(const o of rec.omissions){
  assert.equal(o.outcome.shield,without.shield);
  assert.equal(o.outcome.hp,without.hp);
  assert.equal(o.outcome.enemyHp,without.enemyHp);
  assert.deepEqual(o.contrastWithOriginal,{shield:11,hp:1,mana:0,enemyHp:0});
 }
 assert.deepEqual(rec.withoutConclusion.shield,0);
 assert.deepEqual(rec.withoutConclusion.hp,107);
});

test('the hypothetical Strike then Guard prefix is recomputed by the real builder',()=>{
 const {hypothetical:h}=citationSensitivity(text).report;
 assert.deepEqual(HYPOTHETICAL_PREFIX,['strike','guard']);
 assert.equal(h.hypothetical,true);
 assert.equal(h.available,true,h.reason);
 const direct=buildBellInquest({record:{...fixture.inputs.baseline,actions:['strike','guard']},effect:fixture.inputs.withEvidence.evidence,guardIndex:1});
 assert.equal(direct.available,true);
 assert.equal(h.turn,2);
 assert.equal(h.original.shield,direct.withEvidence.shield);
 assert.equal(h.original.hp,direct.withEvidence.hp);
 assert.equal(h.withoutConclusion.shield,direct.withoutEvidence.shield);
 assert.equal(h.withoutConclusion.hp,direct.withoutEvidence.hp);
 assert.deepEqual([h.original.shield,h.original.hp,h.withoutConclusion.shield,h.withoutConclusion.hp],[3,88,0,79]);
 assert.deepEqual(h.timing.recorded,{shield:11,hp:1,mana:0,enemyHp:0});
 assert.deepEqual(h.timing.preset,{shield:3,hp:9,mana:0,enemyHp:0});
 assert.match(h.withoutConclusion.lastLog,/^T2: Mirror stance hits/);
 for(const o of h.omissions){assert.equal(o.gate.accepted,false);assert.equal(o.ward,'disabled');assert.equal(o.outcome.hp,79);}
});

test('a receipt already recorded as Strike then Guard is marked the same as the preset',()=>{
 const inquest=buildBellInquest({record:{...fixture.inputs.baseline,actions:['strike','guard']},effect:fixture.inputs.withEvidence.evidence,guardIndex:1});
 const receipt=bellInquestReceipt(inquest);
 const result=citationSensitivity(JSON.stringify(receipt));
 assert.equal(result.ok,true,result.error);
 assert.equal(result.report.hypothetical.sameAsRecorded,true);
 assert.equal(result.report.recorded.original.hp,88);
 assert.equal(result.report.recorded.withoutConclusion.hp,79);
});

test('a prefix that ends the encounter before the Guard is unavailable with no numbers',()=>{
 const base=fixture.inputs.baseline,effect=fixture.inputs.withEvidence.evidence;
 const ended=prefixSensitivity(base,effect,['strike','strike','strike','strike','guard'],4);
 assert.equal(replayBattle({...base,actions:['strike','strike','strike','strike']}).status,'lost');
 assert.deepEqual(Object.keys(ended).sort(),['available','reason']);
 assert.equal(ended.available,false);
 assert.match(ended.reason,/ends before the Guard/);
 const refused=prefixSensitivity(base,effect,['guard','guard'],1);
 assert.deepEqual(Object.keys(refused).sort(),['available','reason']);
 assert.match(refused.reason,/first Guard/);
});

test('only verified receipts are analysed; tampering is rejected before any check runs',()=>{
 const bad=structuredClone(fixture);bad.outcomes.withEvidence.shield=99;
 assert.equal(citationSensitivity(JSON.stringify(bad)).ok,false);
 const reduced=structuredClone(fixture);
 reduced.inputs.withEvidence.evidence.evidenceIds=['EV-05','EV-06'];
 reduced.inputs.withEvidence.evidence.evidence.pop();
 const r=citationSensitivity(JSON.stringify(reduced));
 assert.equal(r.ok,false);
 assert.equal('report' in r,false);
 assert.equal(citationSensitivity('{nope').ok,false);
});

test('the check is read-only and leaves the receipt unchanged',()=>{
 const copy=structuredClone(fixture);
 const first=citationSensitivity(copy);
 assert.deepEqual(copy,fixture);
 assert.deepEqual(citationSensitivity(copy),first,'deterministic');
 const pure=read('powerforge/talos-sensitivity.js');
 for(const forbidden of ['localStorage','sessionStorage','indexedDB','accuse(','caseConclusion','createBattle','save(','fetch('])assert.ok(!pure.includes(forbidden),'sensitivity module must not use '+forbidden);
 const ui=read('powerforge/talos-archive-ui.js');
 for(const forbidden of ['localStorage','sessionStorage','indexedDB','accuse(','caseConclusion','createBattle'])assert.ok(!ui.includes(forbidden),'archive UI must not use '+forbidden);
 assert.deepEqual(ui.match(/fetch\([^)]*\)/g),['fetch(SAMPLE_URL)'],'the only fetch is the bundled same-origin sample');
});

test('the report labels rule requirements, source trail and the hypothetical prefix',()=>{
 const {report}=citationSensitivity(text);
 assert.match(report.ruleLabel,/game\u2019s rule requirements/);
 assert.match(report.ruleLabel,/required source trail/);
 assert.match(report.ruleLabel,/not a claim about real-world causality/);
 assert.ok(report.limits.some(l=>/hypothetical/.test(l)));
 assert.ok(report.limits.some(l=>/not an estimated partial ward/.test(l)));
 assert.ok(JSON.stringify(report).length<16384,'small report');
});

/* Minimal DOM double: enough to drive the real archive UI module end to end. */
function fakeDom(){
 const els=new Map(),downloads=[];
 const make=(hidden=false)=>{const handlers={},attrs={};return {hidden,textContent:'',value:'',_html:'',handlers,attrs,
  get innerHTML(){return this._html;},set innerHTML(v){this._html=v;if(this===els.get('talosResult')){els.set('talosSensitivityRun',make());els.set('talosSensitivity',make(true));els.delete('talosSensitivityReport');}if(this===els.get('talosSensitivity')&&v.includes('id="talosSensitivityReport"'))els.set('talosSensitivityReport',make());},
  replaceChildren(){this._html='';this.textContent='';},addEventListener(t,f){handlers[t]=f;},setAttribute(k,v){attrs[k]=String(v);},getAttribute(k){return attrs[k];}};};
 for(const id of ['talosFile','talosStatus','talosResult','talosSampleOpen'])els.set(id,make());
 globalThis.document={getElementById:id=>els.get(id)||null,createElement:()=>({click(){downloads.push(this.download);}}),addEventListener(){}};
 return {els,downloads};
}

test('the archive UI reveals the check after verification and resets it on a new upload',async()=>{
 const {els,downloads}=fakeDom();
 await import('../powerforge/talos-archive-ui.js?sensitivity-ui');
 const upload=async body=>els.get('talosFile').handlers.change({target:{files:[{size:body.length,text:async()=>body}],value:'x'}});
 await upload(text);
 assert.equal(els.get('talosStatus').textContent,'Reproduces this simulation.');
 const run=els.get('talosSensitivityRun');
 assert.match(els.get('talosResult').innerHTML,/aria-controls="talosSensitivity"/);
 assert.equal(els.get('talosSensitivity').hidden,true);
 run.handlers.click();
 const panel=els.get('talosSensitivity');
 assert.equal(panel.hidden,false);
 assert.equal(run.attrs['aria-expanded'],'true');
 for(const token of ['Without EV-05 (cites EV-06, EV-07)','Without EV-06 (cites EV-05, EV-07)','Without EV-07 (cites EV-05, EV-06)','Rejected: '+GATE,'none (ward disabled)','+12 shield','107 / 108','108 / 108','shield \u221211, health \u22121','Hypothetical.','88 / 108','79 / 108','Why timing matters','Mirror stance','Required source trail, not real-world causality','role="region"','tabindex="0"'])assert.ok(panel.innerHTML.includes(token),token);
 els.get('talosSensitivityReport').handlers.click();
 assert.deepEqual(downloads,['powerforge-talos-sensitivity.json']);
 run.handlers.click();
 assert.equal(panel.hidden,true);
 assert.equal(run.attrs['aria-expanded'],'false');
 const bad=structuredClone(fixture);bad.outcomes.withEvidence.shield=99;
 await upload(JSON.stringify(bad));
 assert.match(els.get('talosStatus').textContent,/^Rejected/);
 assert.equal(els.get('talosResult').innerHTML,'','rejected upload clears the check');
 delete globalThis.document;
});

test('docs and cache record the sensitivity check',()=>{
 const sw=read('service-worker.js');
 assert.ok(sw.includes('powerforge-talos-workbench-v1'));
 assert.ok(sw.includes('"powerforge/talos-sensitivity.js"'));
 assert.ok(read('docs/KIRO_USAGE.md').includes('three-citation sensitivity'));
 assert.ok(read('README.md').includes('three-citation sensitivity'));
 assert.equal(read('README.md'),read('powerforge/README.md'));
});
