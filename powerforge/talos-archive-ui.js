/** Talos Evidence Archive UI: read-only receipt verification. No storage,
 * case, battle or conclusion access. The bundled sample receipt is a copy of
 * the canonical test fixture and goes through exactly the same verifier and
 * sensitivity computation as an uploaded file. */
import {verifyTalosReceipt,MAX_RECEIPT_BYTES} from './talos-archive.js';
import {citationSensitivity,workbenchComparison,WORKBENCH_DEFAULTS} from './talos-sensitivity.js';
import {escapeHtml,download} from '../shared/common.js';

const byId=id=>document.getElementById(id);
/** The last receipt that reproduced the simulation; cleared on every upload. */
let verifiedReceipt=null;
/** Bumped by every upload or sample request so a slower earlier read cannot
 * overwrite a newer result. */
let generation=0;
const SAMPLE_URL=new URL('samples/talos-bell-inquest-sample.json',import.meta.url);
const SCROLL_CUE='<p class="talos-scroll-cue">Wide table: swipe sideways, or focus it and use the arrow keys, to see every column.</p>';
const signed=n=>(n>0?'+':n<0?'\u2212':'')+Math.abs(n);
const TREATMENT_IDS={full:'talosTreatmentFull','EV-05':'talosTreatmentEV05','EV-06':'talosTreatmentEV06','EV-07':'talosTreatmentEV07'};

function sensitivityRows(block){
 const original=block.original;
 const head='<tr><th scope="row">All three cited (original)</th><td>Accepted</td><td>+'+original.wardGrant+' shield</td><td>'+original.shield+'</td><td>'+original.hp+' / '+original.maxHp+'</td><td>'+original.enemyHp+' / '+original.enemyMax+'</td><td>\u2014</td></tr>';
 const rest=block.omissions.map(o=>{
  const gate=o.gate.accepted?'Accepted':'Rejected: '+escapeHtml(o.gate.reason);
  const grant=o.ward==='granted'?'+'+o.outcome.wardGrant+' shield':'none (ward disabled)';
  const c=o.contrastWithOriginal;
  return '<tr><th scope="row">Without '+o.omitted+' (cites '+o.cited.join(', ')+')</th><td class="talos-reason">'+gate+'</td><td>'+grant+'</td><td>'+o.outcome.shield+'</td><td>'+o.outcome.hp+' / '+o.outcome.maxHp+'</td><td>'+o.outcome.enemyHp+' / '+o.outcome.enemyMax+'</td><td>shield '+signed(-c.shield)+', health '+signed(-c.hp)+'</td></tr>';
 }).join('');
 return head+rest;
}
function sensitivityTable(block,label,caption){
 return SCROLL_CUE+'<div class="talos-table-wrap" role="region" aria-label="'+label+'" tabindex="0"><table><caption>'+caption+'</caption><thead><tr><th scope="col">Conclusion</th><th scope="col">Evidence gate</th><th scope="col">Guard grant</th><th scope="col">Post-strike shield</th><th scope="col">Post-strike health</th><th scope="col">Foe health</th><th scope="col">Contrast with original</th></tr></thead><tbody>'+sensitivityRows(block)+'</tbody></table></div>';
}
function disabledNote(block){
 const all=block.omissions.every(o=>o.ward==='disabled');
 return all?'<p>Every reduced conclusion is rejected, so the ward is disabled and each row is the existing without-evidence replay. No partial ward strength is computed.</p>':'';
}
function renderSensitivity(report){
 const rec=report.recorded,h=report.hypothetical;
 const recCaption='Recorded prefix: actions '+rec.actions.map(escapeHtml).join(', ')+', first Guard on turn '+rec.turn+'. Same encounter, loadout and actions in every row.';
 const parts=[
  '<p class="talos-rule"><strong>Game rule requirement.</strong> '+escapeHtml(report.ruleLabel)+'</p>',
  sensitivityTable(rec,'Recorded prefix sensitivity',recCaption),
  disabledNote(rec),
  '<h4 id="talosHypoHeading">Hypothetical timing: Strike, then Guard</h4>',
  '<p class="talos-hypo"><strong>Hypothetical.</strong> This prefix was not played. It is recomputed with the same rules, loadout and evidence through the first Guard.</p>'
 ];
 if(h.available&&h.sameAsRecorded){
  parts.push('<p class="talos-unavailable" role="note"><strong>Same as recorded.</strong> This receipt already used Strike then Guard, so the recorded table above is the timing result. No second comparison is shown.</p>');
 }else if(h.available){
  const t=h.timing;
  parts.push(sensitivityTable(h,'Hypothetical Strike then Guard sensitivity','Hypothetical prefix: strike, guard; first Guard on turn '+h.turn+'. Same encounter and loadout in every row.'));
  parts.push(disabledNote(h));
  parts.push('<p><strong>Why timing matters.</strong> The ward grant is +'+h.original.wardGrant+' shield in both timings. With the recorded prefix the full conclusion ends with shield '+signed(t.recorded.shield)+' and health '+signed(t.recorded.hp)+' against no conclusion; with Strike then Guard it ends with shield '+signed(t.preset.shield)+' and health '+signed(t.preset.hp)+'.'+(h.withoutConclusion.lastLog!==rec.withoutConclusion.lastLog?' The Guard meets a different enemy response on turn '+h.turn+': \u201c'+escapeHtml(h.withoutConclusion.lastLog)+'\u201d instead of \u201c'+escapeHtml(rec.withoutConclusion.lastLog)+'\u201d (without the conclusion).':'')+'</p>');
 }else{
  parts.push('<p class="talos-unavailable" role="note"><strong>Unavailable.</strong> '+escapeHtml(h.reason)+' No numbers are shown for this prefix.</p>');
 }
 parts.push('<div class="row"><button class="btn ghost" id="talosSensitivityReport" type="button">Download sensitivity report</button></div>');
 parts.push('<p class="muted">Required source trail, not real-world causality: the game requires all three citations. This does not show that any witness, fact or person caused anything.</p>');
 return parts.join('');
}
function toggleSensitivity(){
 const button=byId('talosSensitivityRun'),panel=byId('talosSensitivity');
 if(!panel.hidden){panel.hidden=true;button.setAttribute('aria-expanded','false');return;}
 const result=verifiedReceipt?citationSensitivity(verifiedReceipt):{ok:false,error:'Open a verified receipt first.'};
 panel.innerHTML=result.ok?renderSensitivity(result.report):'<p class="talos-unavailable" role="note"><strong>Unavailable.</strong> '+escapeHtml(result.error)+'</p>';
 panel.hidden=false;
 button.setAttribute('aria-expanded','true');
 const report=byId('talosSensitivityReport');
 if(report)report.addEventListener('click',downloadSensitivityReport);
}

const outcomeText=o=>'shield '+o.shield+', health '+o.hp+' / '+o.maxHp;
/** Short visible summary computed from the same sensitivity report as the
 * detailed tables, so phone readers see the outcomes without scrolling. */
function computedSummary(receipt){
 const computed=citationSensitivity(receipt);
 if(!computed.ok)return '<p class="talos-unavailable" role="note"><strong>Summary unavailable.</strong> '+escapeHtml(computed.error)+'</p>';
 const rec=computed.report.recorded,h=computed.report.hypothetical;
 const allDisabled=rec.omissions.every(o=>o.ward==='disabled');
 const items=['<li><strong>Recorded Guard, turn '+rec.turn+':</strong> all three citations '+outcomeText(rec.original)+'; '+(allDisabled?'without the conclusion or with any one citation removed':'without the conclusion')+' '+outcomeText(rec.withoutConclusion)+'.</li>'];
 if(h.available&&!h.sameAsRecorded)items.push('<li><strong>Hypothetical Strike, then Guard, turn '+h.turn+':</strong> all three citations '+outcomeText(h.original)+'; without the conclusion '+outcomeText(h.withoutConclusion)+'.</li>');
 else if(!h.available)items.push('<li><strong>Hypothetical Strike, then Guard:</strong> unavailable. '+escapeHtml(h.reason)+'</li>');
 return '<section class="talos-summary" aria-labelledby="talosSummaryHeading"><h3 id="talosSummaryHeading">Computed result</h3><ul>'+items.join('')+'</ul></section>';
}

function workbenchMarkup(receipt){
 const recorded=receipt.inputs.baseline;
 const turn=receipt.evidence.turn;
 const actions=recorded.actions.map(escapeHtml).join(', ');
 return `<section class="talos-workbench" id="talosWorkbench" aria-labelledby="talosWorkbenchHeading">
 <span class="eyebrow">CONTROLLED EXPERIMENT / ONE CHANGE AT A TIME</span>
 <h3 id="talosWorkbenchHeading">Controlled comparison workbench</h3>
 <p>Talos had one vulnerable joint. Hold the loadout, arena, foe, rules and actions fixed, then change only the timing or one citation. Run the paired deterministic game simulation to see the actual post-strike shield and health.</p>
 <form id="talosWorkbenchForm">
  <div class="talos-workbench-controls">
   <fieldset id="talosTimingField">
    <legend>1. Timing (action prefix)</legend>
    <label class="talos-choice" for="talosTimingRecorded"><input id="talosTimingRecorded" type="radio" name="talosTiming" value="recorded" checked> <span>Recorded Guard <span class="muted">(turn ${turn}; actions ${actions})</span></span></label>
    <label class="talos-choice" for="talosTimingStrike"><input id="talosTimingStrike" type="radio" name="talosTiming" value="strike-guard"> <span>Hypothetical Strike → Guard <span class="muted">(turn 2; not played)</span></span></label>
   </fieldset>
   <fieldset id="talosTreatmentField">
    <legend>2. Evidence treatment</legend>
    <label class="talos-choice" for="talosTreatmentFull"><input id="talosTreatmentFull" type="radio" name="talosTreatment" value="full"> <span>All three citations <span class="muted">(EV-05, EV-06, EV-07; control)</span></span></label>
    <label class="talos-choice" for="talosTreatmentEV05"><input id="talosTreatmentEV05" type="radio" name="talosTreatment" value="EV-05" checked> <span>Omit EV-05 <span class="muted">(cites EV-06, EV-07)</span></span></label>
    <label class="talos-choice" for="talosTreatmentEV06"><input id="talosTreatmentEV06" type="radio" name="talosTreatment" value="EV-06"> <span>Omit EV-06 <span class="muted">(cites EV-05, EV-07)</span></span></label>
    <label class="talos-choice" for="talosTreatmentEV07"><input id="talosTreatmentEV07" type="radio" name="talosTreatment" value="EV-07"> <span>Omit EV-07 <span class="muted">(cites EV-05, EV-06)</span></span></label>
   </fieldset>
  </div>
  <div class="row">
   <button class="btn secondary" id="talosWorkbenchRun" type="submit" aria-controls="talosWorkbenchResult">Run comparison</button>
   <button class="btn ghost" id="talosWorkbenchReset" type="button">Reset lab inputs</button>
  </div>
 </form>
 <p class="talos-workbench-status" id="talosWorkbenchStatus" role="status" aria-live="polite">Defaults: recorded Guard and omit EV-05. Change one control, then Run comparison.</p>
 <div class="talos-workbench-result" id="talosWorkbenchResult" role="region" aria-label="Controlled comparison result" tabindex="-1" aria-live="polite"></div>
 </section>`;
}
function selectedTiming(){
 return byId('talosTimingStrike')?.checked?'strike-guard':'recorded';
}
function selectedTreatment(){
 for(const [treatment,id] of Object.entries(TREATMENT_IDS))if(byId(id)?.checked)return treatment;
 return 'full';
}
function setLabInputs(timing,treatment){
 const recorded=byId('talosTimingRecorded'),strike=byId('talosTimingStrike');
 if(recorded)recorded.checked=timing==='recorded';
 if(strike)strike.checked=timing==='strike-guard';
 for(const [value,id] of Object.entries(TREATMENT_IDS)){const input=byId(id);if(input)input.checked=value===treatment;}
}
function comparisonCard(label,ids,gate,ward,outcome){
 return '<section class="talos-compare-card" aria-label="'+escapeHtml(label)+'"><h4>'+escapeHtml(label)+'</h4><p class="talos-compare-ids">'+escapeHtml(ids)+'</p><dl>'+
  '<dt>Evidence gate</dt><dd>'+gate+'</dd>'+
  '<dt>Ward grant</dt><dd>'+ward+'</dd>'+
  '<dt>Post-strike shield</dt><dd>'+outcome.shield+'</dd>'+
  '<dt>Post-strike health</dt><dd>'+outcome.hp+' / '+outcome.maxHp+'</dd>'+
  '<dt>Energy</dt><dd>'+outcome.mana+'</dd>'+
  '<dt>Foe health</dt><dd>'+outcome.enemyHp+' / '+outcome.enemyMax+'</dd>'+
  '</dl></section>';
}
function renderWorkbenchResult(c){
 if(!c.ok)return '<p class="talos-unavailable" role="alert"><strong>Unavailable.</strong> '+escapeHtml(c.error)+' No numbers are shown for this selection.</p>';
 const full=c.control,t=c.treatment,o=t.outcome;
 const label=t.omitted?'Without '+t.omitted+' (treatment)':'All three citations (control pair)';
 const treatmentGate=t.gate.accepted?'Accepted':'Rejected: '+escapeHtml(t.gate.reason);
 const cards=comparisonCard('Full evidence (control)',c.controlCited.join(', '),'Accepted',full.wardGrant>0?'+'+full.wardGrant+' shield':'none',full)
  +comparisonCard(label,t.cited.join(', '),treatmentGate,o.wardGrant>0?'+'+o.wardGrant+' shield':'none (ward disabled)',o);
 const delta=c.delta;
 const deltaText=t.omitted
  ? '<strong>Treatment − control:</strong> shield '+signed(delta.shield)+', health '+signed(delta.hp)+', energy '+signed(delta.mana)+', foe health '+signed(delta.enemyHp)+'.'
  : 'Both runs used all three citations, so no input changed and every outcome matches.';
 return '<div class="talos-compare-grid">'+cards+'</div>'+
  '<p class="talos-compare-delta">'+deltaText+'</p>'+
  '<section class="talos-held-fixed" aria-label="Held-fixed inputs"><h4>Held fixed across both runs</h4><dl class="talos-fixed-grid">'+
  '<dt>Timing</dt><dd>'+escapeHtml(c.timingLabel)+(c.sameAsRecorded?'; this receipt already recorded Strike then Guard':'')+'; first Guard on turn '+c.turn+'</dd>'+
  '<dt>Actions</dt><dd>'+c.actions.map(escapeHtml).join(', ')+'</dd>'+
  '<dt>Loadout</dt><dd>'+escapeHtml(c.fixed.config.formA)+' × '+escapeHtml(c.fixed.config.formB)+'</dd>'+
  '<dt>Arena / foe</dt><dd>'+escapeHtml(c.fixed.config.arena)+' / '+escapeHtml(c.fixed.config.foe)+'</dd>'+
  '<dt>Rules</dt><dd>'+c.fixed.rules+'</dd>'+
  '<dt>Seed / initial state</dt><dd>No random seed; identical deterministic opening state</dd>'+
  '<dt>Evidence changed</dt><dd>'+(t.omitted?escapeHtml(t.omitted)+' removed':'none (control pair)')+'</dd>'+
  '</dl><p class="muted">Same seed, loadout and actions across the pair: this is a deterministic game simulation, not a real-world trial.</p></section>'+
  '<div class="row"><button class="btn ghost" id="talosWorkbenchReport" type="button">Download full sensitivity report</button></div>';
}
function runWorkbench(event){
 event?.preventDefault?.();
 const status=byId('talosWorkbenchStatus'),result=byId('talosWorkbenchResult');
 if(!verifiedReceipt){status.textContent='Open a verified receipt first.';result.replaceChildren();return;}
 const computed=citationSensitivity(verifiedReceipt);
 const comparison=computed.ok
  ? workbenchComparison(computed.report,{timing:selectedTiming(),treatment:selectedTreatment()})
  : {ok:false,error:computed.error};
 result.innerHTML=renderWorkbenchResult(comparison);
 if(!comparison.ok){status.textContent='Comparison unavailable: '+comparison.error;return;}
 const treatment=comparison.treatment.omitted?'without '+comparison.treatment.omitted:'all three citations';
 const change=comparison.treatment.omitted?'only '+comparison.treatment.omitted+' removed':'no evidence change (control pair)';
 status.textContent='Comparison ready: '+comparison.timingLabel+', '+treatment+'; '+change+'.';
 const report=byId('talosWorkbenchReport');
 if(report)report.addEventListener('click',downloadSensitivityReport);
 if(typeof result.focus==='function')result.focus();
}
function workbenchChanged(){
 const result=byId('talosWorkbenchResult');
 if(result)result.replaceChildren();
 const status=byId('talosWorkbenchStatus');
 if(status)status.textContent='Controls changed. Run comparison to see the updated result.';
}
function resetWorkbench(){
 setLabInputs(WORKBENCH_DEFAULTS.timing,WORKBENCH_DEFAULTS.treatment);
 const result=byId('talosWorkbenchResult');
 if(result)result.replaceChildren();
 const status=byId('talosWorkbenchStatus');
 if(status)status.textContent='Lab inputs reset to recorded Guard and omit EV-05.';
}
function wireWorkbench(){
 setLabInputs(WORKBENCH_DEFAULTS.timing,WORKBENCH_DEFAULTS.treatment);
 const form=byId('talosWorkbenchForm');
 if(form){form.addEventListener('submit',runWorkbench);form.addEventListener('change',workbenchChanged);}
 const reset=byId('talosWorkbenchReset');
 if(reset)reset.addEventListener('click',resetWorkbench);
}
function downloadSensitivityReport(){
 const fresh=verifiedReceipt?citationSensitivity(verifiedReceipt):null;
 if(!fresh?.ok){byId('talosStatus').textContent='Report unavailable: '+(fresh?.error||'open a verified receipt first.');return;}
 download('powerforge-talos-sensitivity.json',fresh.report);
 byId('talosStatus').textContent='Sensitivity report downloaded from the verified receipt.';
}
function renderVerified(receipt,source='file'){
 const sampleNote=source==='sample'?'<p class="talos-sample-note" role="note"><strong>Sample receipt.</strong> This is the repository\u2019s canonical Bell Inquest fixture, checked by the same verifier and sensitivity computation as an uploaded file. Nothing was saved, and your case and tale saves are unchanged.</p>':'';
 const effect=receipt.inputs.withEvidence.evidence;
 const citations=effect.evidence.map(e=>`<li>${e.id} · ${escapeHtml(e.witness)} · ${escapeHtml(e.place)} · ${e.hour}:00 · “${escapeHtml(e.claim)}” · ${e.signed?'signed':'unsigned'}</li>`).join('');
 const withRow=receipt.outcomes.withEvidence,withoutRow=receipt.outcomes.withoutEvidence;
 byId('talosResult').innerHTML=`
  <div class="talos-verdict"><strong>Reproduces this simulation.</strong> The receipt's replay inputs, evidence and outcomes match the canonical Bell Inquest computation.</div>
  ${sampleNote}${workbenchMarkup(receipt)}${computedSummary(receipt)}
  <section aria-labelledby="talosEvidenceHeading"><h3 id="talosEvidenceHeading">Canonical evidence citations</h3><ul>${citations}</ul></section>
  <section aria-labelledby="talosInputsHeading"><h3 id="talosInputsHeading">Replay inputs</h3><p>${escapeHtml(receipt.inputs.baseline.config.formA)} × ${escapeHtml(receipt.inputs.baseline.config.formB)} · ${escapeHtml(receipt.inputs.baseline.config.arena)} · ${escapeHtml(receipt.inputs.baseline.config.foe)} · rules ${receipt.inputs.baseline.rules} · actions ${receipt.inputs.baseline.actions.map(escapeHtml).join(', ')} · first Guard at action ${receipt.evidence.actionIndex+1} (turn ${receipt.evidence.turn}).</p></section>
  <section aria-labelledby="talosResultsHeading"><h3 id="talosResultsHeading">Post-Guard results</h3>
   ${SCROLL_CUE}<div class="talos-table-wrap" role="region" aria-label="Post-Guard results" tabindex="0"><table><caption>Same encounter, loadout and action prefix. The +${receipt.evidence.wardGrant} ward grant is a rule input; post-strike shield and health are outcomes after the same enemy response.</caption><thead><tr><th scope="col">Testimony</th><th scope="col">Ward grant</th><th scope="col">Post-strike shield</th><th scope="col">Post-strike health</th><th scope="col">Energy</th><th scope="col">Foe health</th></tr></thead><tbody>
    <tr><th scope="row">With validated conclusion</th><td>+${receipt.evidence.wardGrant} shield</td><td>${withRow.shield}</td><td>${withRow.hp} / ${withRow.maxHp}</td><td>${withRow.mana}</td><td>${withRow.enemyHp} / ${withRow.enemyMax}</td></tr>
    <tr><th scope="row">Without conclusion</th><td>none</td><td>${withoutRow.shield}</td><td>${withoutRow.hp} / ${withoutRow.maxHp}</td><td>${withoutRow.mana}</td><td>${withoutRow.enemyHp} / ${withoutRow.enemyMax}</td></tr>
   </tbody></table></div>
   <p>Post-strike difference: shield ${receipt.outcomes.postStrikeDelta.shield>=0?'+':''}${receipt.outcomes.postStrikeDelta.shield}, health ${receipt.outcomes.postStrikeDelta.hp>=0?'+':''}${receipt.outcomes.postStrikeDelta.hp}.</p>
  </section>
  <section aria-labelledby="talosProvHeading"><h3 id="talosProvHeading">Input, computation, output</h3><dl class="talos-prov"><dt>Input</dt><dd>${escapeHtml(receipt.provenance.entity)}</dd><dt>Computation</dt><dd>${escapeHtml(receipt.provenance.activity)}</dd><dt>Output</dt><dd>Post-Guard states, post-strike delta and this receipt.</dd></dl></section>
  <section class="talos-sensitivity" aria-labelledby="talosSensHeading"><h3 id="talosSensHeading">Three-citation sensitivity check</h3><p>Remove one citation at a time and pass the other two to the real case evidence gate and paired replay builder.</p><div class="row"><button class="btn secondary" id="talosSensitivityRun" type="button" aria-expanded="false" aria-controls="talosSensitivity">Run the three-citation check</button></div><div id="talosSensitivity" hidden></div></section>
  <p class="muted">This verifies only that the receipt reproduces the deterministic simulation. It does not verify real-world facts, identity, or that a person played the moves.</p>`;
 byId('talosSensitivityRun').addEventListener('click',toggleSensitivity);
 wireWorkbench();
}

function begin(message){
 generation+=1;
 verifiedReceipt=null;
 const result=byId('talosResult');
 result.replaceChildren();
 if(message!=null)byId('talosStatus').textContent=message;
 return generation;
}
function showReceipt(text,source){
 const status=byId('talosStatus');
 const verified=verifyTalosReceipt(text);
 if(!verified.ok){status.textContent=(source==='sample'?'Sample rejected: ':'Rejected: ')+verified.error;return;}
 verifiedReceipt=verified.receipt;
 renderVerified(verified.receipt,source);
 status.textContent=source==='sample'?'Sample receipt reproduces this simulation.':'Reproduces this simulation.';
}
/** Load the bundled sample (same origin, relative to this module, so it also
 * works under the GitHub Pages project base) and verify it like an upload. */
async function openSample(){
 const gen=begin('Loading the verified sample receipt\u2026');
 let text;
 try{
  const response=await fetch(SAMPLE_URL);
  if(!response.ok)throw new Error('HTTP '+response.status);
  text=await response.text();
 }catch(error){
  if(gen===generation)byId('talosStatus').textContent='Sample unavailable: the sample receipt could not be loaded ('+(error.message||'unknown error')+'). You can still choose a receipt file.';
  return;
 }
 if(gen===generation)showReceipt(text,'sample');
}

byId('talosSampleOpen').addEventListener('click',openSample);
// Same-page links to #talosSample (e.g. the evidence-journey card) open the
// sample explicitly, even when the hash is already #talosSample.
document.addEventListener('click',event=>{
 const link=event.target?.closest?.('a[href]');
 if(link&&link.hash==='#talosSample'&&link.pathname===location.pathname&&link.search===location.search)openSample();
});
// Deep link: tales.html#talosSample opens the sample on arrival.
if(globalThis.location?.hash==='#talosSample')openSample();

byId('talosFile').addEventListener('change',async event=>{
 const file=event.target.files[0];
 const status=byId('talosStatus');
 if(!file){begin(null);return;}
 const gen=begin('Checking receipt\u2026');
 try{
  if(file.size>MAX_RECEIPT_BYTES)throw new Error('Receipt is larger than the 16 KB limit.');
  const text=await file.text();
  if(gen===generation)showReceipt(text,'file');
 }catch(error){
  if(gen===generation)status.textContent='Rejected: '+error.message;
 }finally{
  event.target.value='';
 }
});
