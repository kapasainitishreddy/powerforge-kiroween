import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {citationSensitivity,workbenchComparison,WORKBENCH_DEFAULTS,WORKBENCH_TIMINGS,WORKBENCH_TREATMENTS,SENSITIVITY_SCHEMA} from '../powerforge/talos-sensitivity.js';
import {buildBellInquest} from '../powerforge/bell-inquest.js';
import {replayBattle} from '../powerforge/model.js';
import {verifyTalosReceipt} from '../powerforge/talos-archive.js';

// Windows checkouts may use CRLF; normalize before matching file text.
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const text=read('tests/fixtures/talos-receipt.json');
const fixture=JSON.parse(text);
const GATE='Case evidence must cite EV-05, EV-06 and EV-07.';
const computed=citationSensitivity(text);
const report=computed.report;

test('the workbench selects the real paired rows for both timings and every treatment',()=>{
 assert.equal(computed.ok,true,computed.error);
 assert.deepEqual(WORKBENCH_TIMINGS,['recorded','strike-guard']);
 assert.deepEqual(WORKBENCH_TREATMENTS,['full','EV-05','EV-06','EV-07']);
 assert.deepEqual(WORKBENCH_DEFAULTS,{timing:'recorded',treatment:'EV-05'});
 for(const timing of WORKBENCH_TIMINGS){
  const block=timing==='recorded'?report.recorded:report.hypothetical;
  const full=workbenchComparison(report,{timing,treatment:'full'});
  assert.equal(full.ok,true,full.error);
  assert.deepEqual(full.control,block.original,'the control is the existing full-evidence row');
  assert.deepEqual(full.actions,timing==='recorded'?['guard']:['strike','guard']);
  assert.deepEqual(full.fixed.config,fixture.inputs.baseline.config);
  assert.equal(full.fixed.rules,fixture.inputs.baseline.rules);
  assert.equal(full.fixed.randomSeed,null);
  assert.match(full.fixed.note,/Deterministic game simulation/);
  const direct=buildBellInquest({record:{...fixture.inputs.baseline,actions:full.actions},effect:fixture.inputs.withEvidence.evidence,guardIndex:full.guardIndex});
  assert.equal(direct.available,true,direct.reason);
  assert.deepEqual([full.control.shield,full.control.hp,full.control.mana,full.control.enemyHp],[direct.withEvidence.shield,direct.withEvidence.hp,direct.withEvidence.mana,direct.withEvidence.enemyHp]);
  for(const treatment of WORKBENCH_TREATMENTS){
   const c=workbenchComparison(report,{timing,treatment});
   assert.equal(c.ok,true,c.error);
   assert.deepEqual(c.fixed,full.fixed,'same seed/loadout/config across the pair');
   assert.deepEqual(c.actions,full.actions,'same actions across the pair');
   assert.equal(c.turn,full.turn);
   assert.deepEqual(c.control,full.control,'the full-evidence control never changes');
   if(treatment==='full'){
    assert.deepEqual(c.treatment.gate,{accepted:true,reason:null});
    assert.deepEqual(c.delta,{shield:0,hp:0,mana:0,enemyHp:0});
    continue;
   }
   assert.equal(c.treatment.omitted,treatment);
   assert.deepEqual(c.treatment.cited,['EV-05','EV-06','EV-07'].filter(id=>id!==treatment));
   assert.deepEqual(c.treatment.gate,{accepted:false,reason:GATE});
   assert.equal(c.treatment.ward,'disabled');
   const without=replayBattle({...fixture.inputs.baseline,actions:c.actions});
   assert.deepEqual([c.treatment.outcome.shield,c.treatment.outcome.hp,c.treatment.outcome.mana,c.treatment.outcome.enemyHp],[without.shield,without.hp,without.mana,without.enemyHp],'the rejected row is the existing without-evidence replay');
   assert.deepEqual(c.delta,{shield:without.shield-full.control.shield,hp:without.hp-full.control.hp,mana:without.mana-full.control.mana,enemyHp:without.enemyHp-full.control.enemyHp});
  }
 }
});

test('the workbench refuses bad selections and unavailable timings without numbers',()=>{
 assert.equal(workbenchComparison(null,{}).ok,false);
 assert.match(workbenchComparison(null,{}).error,/verified receipt/);
 assert.equal(workbenchComparison(report,{timing:'other'}).ok,false);
 assert.equal(workbenchComparison(report,{treatment:'EV-01'}).ok,false);
 assert.match(workbenchComparison(report,{treatment:'EV-01'}).error,/exactly one omission/);
 const fake={schema:SENSITIVITY_SCHEMA,source:{evidenceIds:['EV-05','EV-06','EV-07'],rules:3,config:{formA:'wraith',formB:'banshee',arena:'crypt',foe:'warden'}},recorded:{available:false,reason:'The encounter ends before the Guard in this prefix, so there is no Guard result to compare.'},hypothetical:{available:false,reason:'The encounter ends before the Guard in this prefix, so there is no Guard result to compare.'}};
 const unavailable=workbenchComparison(fake,{timing:'strike-guard',treatment:'full'});
 assert.deepEqual(Object.keys(unavailable).sort(),['error','ok','timing','unavailable'].sort());
 assert.match(unavailable.error,/ends before the Guard/);
});

/* Minimal DOM double for the real archive UI. It models only the elements the
 * module touches and removes workbench nodes when a result is cleared. */
function harness({hash='',fetchImpl}={}){
 const els=new Map(),docHandlers={},fetches=[],storeCalls=[],downloads=[];
 const workbenchIds=['talosWorkbench','talosWorkbenchForm','talosTimingRecorded','talosTimingStrike','talosTreatmentFull','talosTreatmentEV05','talosTreatmentEV06','talosTreatmentEV07','talosWorkbenchRun','talosWorkbenchReset','talosWorkbenchStatus','talosWorkbenchResult'];
 const make=(hidden=false)=>{const handlers={},attrs={};return {hidden,textContent:'',value:'',_html:'',checked:false,focused:false,handlers,attrs,
  get innerHTML(){return this._html;},
  set innerHTML(v){this._html=v;
   if(this===els.get('talosResult')){
    els.set('talosSensitivityRun',make());els.set('talosSensitivity',make(true));els.delete('talosSensitivityReport');
    if(v.includes('id="talosWorkbenchForm"'))for(const id of workbenchIds)els.set(id,make());
    else for(const id of workbenchIds){els.delete(id);els.delete('talosWorkbenchReport');}
   }
   if(this===els.get('talosSensitivity')){if(v.includes('id="talosSensitivityReport"'))els.set('talosSensitivityReport',make());else els.delete('talosSensitivityReport');}
   if(this===els.get('talosWorkbenchResult')){if(v.includes('id="talosWorkbenchReport"'))els.set('talosWorkbenchReport',make());else els.delete('talosWorkbenchReport');}
  },
  replaceChildren(){this._html='';this.textContent='';if(this===els.get('talosResult')){for(const id of workbenchIds)els.delete(id);els.delete('talosSensitivityRun');els.delete('talosSensitivity');els.delete('talosSensitivityReport');els.delete('talosWorkbenchReport');}if(this===els.get('talosWorkbenchResult'))els.delete('talosWorkbenchReport');if(this===els.get('talosSensitivity'))els.delete('talosSensitivityReport');},
  addEventListener(t,f){handlers[t]=f;},setAttribute(k,v){attrs[k]=String(v);},getAttribute(k){return attrs[k];},focus(){this.focused=true;}};};
 for(const id of ['talosFile','talosStatus','talosResult','talosSampleOpen'])els.set(id,make());
 const store=new Map([['kiroween.powerforge.case.v1','{"sentinel":"case"}'],['kiroween.powerforge.caseEffect.v1','{"sentinel":"effect"}'],['kiroween.powerforge.tale.v1','{"sentinel":"tale"}']]);
 globalThis.localStorage={getItem:k=>(storeCalls.push(['get',k]),store.get(k)??null),setItem:(k,v)=>{storeCalls.push(['set',k]);store.set(k,v);},removeItem:k=>{storeCalls.push(['remove',k]);store.delete(k);},clear:()=>{storeCalls.push(['clear']);store.clear();}};
 globalThis.location={hash,pathname:'/powerforge-kiroween/powerforge/tales.html',search:''};
 globalThis.document={getElementById:id=>els.get(id)||null,addEventListener:(t,f)=>{docHandlers[t]=f;},createElement:()=>({click(){downloads.push(this.download);}})};
 globalThis.fetch=async url=>{fetches.push(String(url));return fetchImpl?fetchImpl(url):{ok:true,status:200,text:async()=>text};};
 const flush=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));};
 const upload=async body=>{await els.get('talosFile').handlers.change({target:{files:[{size:body.length,text:async()=>body}],value:'x'}});await flush();};
 const run=()=>els.get('talosWorkbenchForm').handlers.submit({preventDefault(){}});
 const change=()=>els.get('talosWorkbenchForm').handlers.change();
 const status=()=>els.get('talosStatus').textContent,result=()=>els.get('talosResult').innerHTML;
 const workbench=()=>els.get('talosWorkbenchResult').innerHTML,labStatus=()=>els.get('talosWorkbenchStatus').textContent;
 return {els,docHandlers,fetches,store,storeCalls,downloads,flush,upload,run,change,status,result,workbench,labStatus};
}
function cleanup(){for(const key of ['document','location','fetch','localStorage'])delete globalThis[key];}

test('the verified sample opens an accessible workbench with an immediate controlled reveal',async()=>{
 const h=harness({hash:'#talosSample'});
 const before=[...h.store];
 await import('../powerforge/talos-archive-ui.js?workbench-sample');
 await h.flush();
 assert.equal(h.status(),'Sample receipt reproduces this simulation.');
 const page=h.result();
 for(const token of ['Controlled comparison workbench','id="talosWorkbenchForm"','<fieldset id="talosTimingField"','<legend>1. Timing (action prefix)</legend>','<fieldset id="talosTreatmentField"','<legend>2. Evidence treatment</legend>','id="talosTimingRecorded"','id="talosTimingStrike"','id="talosTreatmentFull"','id="talosTreatmentEV05"','id="talosTreatmentEV06"','id="talosTreatmentEV07"','id="talosWorkbenchRun"','id="talosWorkbenchReset"','role="status"','aria-live="polite"','tabindex="-1"','deterministic game simulation'])assert.ok(page.includes(token),token);
 assert.equal(h.els.get('talosTimingRecorded').checked,true,'recorded is the default timing');
 assert.equal(h.els.get('talosTimingStrike').checked,false);
 assert.equal(h.els.get('talosTreatmentEV05').checked,true,'one omission is the default treatment');
 assert.equal(h.els.get('talosTreatmentFull').checked,false);
 const citationsBefore=h.result().match(/<section aria-labelledby="talosEvidenceHeading">[\s\S]*?<\/section>/)[0];
 const receiptBefore=verifyTalosReceipt(text).receipt;
 h.run();
 const first=h.workbench();
 for(const token of ['Full evidence (control)','Without EV-05 (treatment)','Rejected: '+GATE,'+12 shield','none (ward disabled)','Post-strike shield','Post-strike health','108 / 108','107 / 108','Treatment − control:','shield −11, health −1','Held fixed across both runs','Recorded Guard','guard','wraith × banshee','crypt / warden','No random seed','Same seed, loadout and actions across the pair','Download full sensitivity report'])assert.ok(first.includes(token),token);
 assert.match(h.labStatus(),/^Comparison ready: Recorded Guard, without EV-05; only EV-05 removed\.$/);
 assert.equal(h.els.get('talosWorkbenchResult').focused,true,'the reveal receives focus for keyboard users');
 // The canonical receipt and its citations remain read-only beside the lab.
 assert.ok(h.result().includes('Canonical evidence citations'));
 assert.ok(h.result().includes('Sexton Dova'));
 assert.equal(verifyTalosReceipt(text).ok,true);
 assert.equal(h.result().match(/<section aria-labelledby="talosEvidenceHeading">[\s\S]*?<\/section>/)[0],citationsBefore,'the workbench does not rewrite source citations');
 assert.deepEqual(verifyTalosReceipt(text).receipt,receiptBefore,'the workbench does not mutate the canonical receipt');
 // Existing report export is reused, from the verified receipt.
 // Existing report export is reused, from the verified receipt.
 h.els.get('talosWorkbenchReport').handlers.click();
 assert.deepEqual(h.downloads,['powerforge-talos-sensitivity.json']);
 assert.deepEqual([...h.store],before);
 assert.deepEqual(h.storeCalls,[],'no storage access from the sample or the workbench');
 cleanup();
});

test('changing one control clears the prior result, reset restores defaults, repeated runs replace it',async()=>{
 const h=harness({hash:'#talosSample'});
 await import('../powerforge/talos-archive-ui.js?workbench-controls');
 await h.flush();
 h.run();
 assert.ok(h.workbench().includes('Without EV-05'));
 h.els.get('talosTimingStrike').checked=true;h.els.get('talosTimingRecorded').checked=false;
 h.change();
 assert.equal(h.workbench(),'','the prior result is cleared, not left stale');
 assert.match(h.labStatus(),/Controls changed/);
 h.run();
 const hypo=h.workbench();
 for(const token of ['Hypothetical Strike, then Guard','strike, guard','88 / 108','79 / 108','first Guard on turn 2'])assert.ok(hypo.includes(token),token);
 // Change just the treatment; the hypothetical result is cleared too.
 h.els.get('talosTreatmentEV07').checked=true;h.els.get('talosTreatmentEV05').checked=false;
 h.change();
 assert.equal(h.workbench(),'');
 h.run();
 assert.ok(h.workbench().includes('Without EV-07'));
 assert.ok(h.workbench().includes('79 / 108'));
 // Repeated runs replace rather than append.
 h.run();
 assert.equal((h.workbench().match(/talos-compare-grid/g)||[]).length,1);
 // Reset restores the lab inputs and clears the result.
 h.els.get('talosWorkbenchReset').handlers.click();
 assert.equal(h.els.get('talosTimingRecorded').checked,true);
 assert.equal(h.els.get('talosTimingStrike').checked,false);
 assert.equal(h.els.get('talosTreatmentEV05').checked,true);
 assert.equal(h.els.get('talosTreatmentEV07').checked,false);
 assert.equal(h.workbench(),'');
 assert.match(h.labStatus(),/reset to recorded Guard and omit EV-05/);
 h.run();
 assert.ok(h.workbench().includes('Recorded Guard'));
 assert.deepEqual(h.storeCalls,[]);
 cleanup();
});

test('file receipts and rejected receipts replace the workbench without stale results',async()=>{
 const h=harness();
 await import('../powerforge/talos-archive-ui.js?workbench-files');
 await h.flush();
 await h.upload(text);
 assert.equal(h.status(),'Reproduces this simulation.');
 assert.ok(h.els.get('talosWorkbenchForm'),'an uploaded receipt gets the same workbench');
 h.run();
 assert.ok(h.workbench().includes('Without EV-05'));
 const bad=JSON.parse(text);bad.outcomes.withEvidence.shield=99;
 await h.upload(JSON.stringify(bad));
 assert.match(h.status(),/^Rejected: /);
 assert.equal(h.result(),'','a rejected receipt clears the whole result');
 assert.equal(h.els.get('talosWorkbenchForm'),undefined,'no workbench or stale result remains');
 assert.equal(h.els.get('talosWorkbenchReport'),undefined);
 // A later valid sample starts fresh, not from the rejected receipt.
 h.els.get('talosSampleOpen').handlers.click();
 await h.flush();
 assert.equal(h.status(),'Sample receipt reproduces this simulation.');
 assert.ok(h.els.get('talosWorkbenchForm'));
 assert.equal(h.workbench(),'','a fresh receipt starts with no prior comparison');
 h.run();
 assert.ok(h.workbench().includes('Without EV-05'));
 assert.deepEqual(h.storeCalls,[]);
 cleanup();
});

test('the workbench is documented and the offline cache is refreshed',()=>{
 assert.ok(read('service-worker.js').includes('powerforge-talos-workbench-v1'));
 assert.ok(read('.kiro/specs/powerforge/talos-workbench.md').includes('NIST'));
 assert.ok(read('docs/KIRO_USAGE.md').includes('controlled comparison workbench'));
 assert.ok(read('README.md').includes('Controlled comparison workbench'));
 assert.equal(read('README.md'),read('powerforge/README.md'));
});