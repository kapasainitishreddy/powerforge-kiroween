/** Talos Evidence Archive UI: read-only receipt verification. No storage,
 * case, battle or conclusion access. */
import {verifyTalosReceipt,MAX_RECEIPT_BYTES} from './talos-archive.js';
import {citationSensitivity} from './talos-sensitivity.js';
import {escapeHtml,download} from '../shared/common.js';

const byId=id=>document.getElementById(id);
/** The last receipt that reproduced the simulation; cleared on every upload. */
let verifiedReceipt=null;
const signed=n=>(n>0?'+':n<0?'\u2212':'')+Math.abs(n);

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
 return '<div class="talos-table-wrap" role="region" aria-label="'+label+'" tabindex="0"><table><caption>'+caption+'</caption><thead><tr><th scope="col">Conclusion</th><th scope="col">Evidence gate</th><th scope="col">Guard grant</th><th scope="col">Post-strike shield</th><th scope="col">Post-strike health</th><th scope="col">Foe health</th><th scope="col">Contrast with original</th></tr></thead><tbody>'+sensitivityRows(block)+'</tbody></table></div>';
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
 if(report)report.addEventListener('click',()=>{
  const fresh=verifiedReceipt?citationSensitivity(verifiedReceipt):null;
  if(!fresh?.ok){byId('talosStatus').textContent='Report unavailable: '+(fresh?.error||'open a verified receipt first.');return;}
  download('powerforge-talos-sensitivity.json',fresh.report);
  byId('talosStatus').textContent='Sensitivity report downloaded from the verified receipt.';
 });
}

function renderVerified(receipt){
 const effect=receipt.inputs.withEvidence.evidence;
 const citations=effect.evidence.map(e=>`<li>${e.id} · ${escapeHtml(e.witness)} · ${escapeHtml(e.place)} · ${e.hour}:00 · “${escapeHtml(e.claim)}” · ${e.signed?'signed':'unsigned'}</li>`).join('');
 const withRow=receipt.outcomes.withEvidence,withoutRow=receipt.outcomes.withoutEvidence;
 byId('talosResult').innerHTML=`
  <div class="talos-verdict"><strong>Reproduces this simulation.</strong> The receipt's replay inputs, evidence and outcomes match the canonical Bell Inquest computation.</div>
  <section aria-labelledby="talosEvidenceHeading"><h3 id="talosEvidenceHeading">Canonical evidence citations</h3><ul>${citations}</ul></section>
  <section aria-labelledby="talosInputsHeading"><h3 id="talosInputsHeading">Replay inputs</h3><p>${escapeHtml(receipt.inputs.baseline.config.formA)} × ${escapeHtml(receipt.inputs.baseline.config.formB)} · ${escapeHtml(receipt.inputs.baseline.config.arena)} · ${escapeHtml(receipt.inputs.baseline.config.foe)} · rules ${receipt.inputs.baseline.rules} · actions ${receipt.inputs.baseline.actions.map(escapeHtml).join(', ')} · first Guard at action ${receipt.evidence.actionIndex+1} (turn ${receipt.evidence.turn}).</p></section>
  <section aria-labelledby="talosResultsHeading"><h3 id="talosResultsHeading">Post-Guard results</h3>
   <div class="talos-table-wrap" role="region" aria-label="Post-Guard results" tabindex="0"><table><caption>Same encounter, loadout and action prefix. The +${receipt.evidence.wardGrant} ward grant is a rule input; post-strike shield and health are outcomes after the same enemy response.</caption><thead><tr><th scope="col">Testimony</th><th scope="col">Ward grant</th><th scope="col">Post-strike shield</th><th scope="col">Post-strike health</th><th scope="col">Energy</th><th scope="col">Foe health</th></tr></thead><tbody>
    <tr><th scope="row">With validated conclusion</th><td>+${receipt.evidence.wardGrant} shield</td><td>${withRow.shield}</td><td>${withRow.hp} / ${withRow.maxHp}</td><td>${withRow.mana}</td><td>${withRow.enemyHp} / ${withRow.enemyMax}</td></tr>
    <tr><th scope="row">Without conclusion</th><td>none</td><td>${withoutRow.shield}</td><td>${withoutRow.hp} / ${withoutRow.maxHp}</td><td>${withoutRow.mana}</td><td>${withoutRow.enemyHp} / ${withoutRow.enemyMax}</td></tr>
   </tbody></table></div>
   <p>Post-strike difference: shield ${receipt.outcomes.postStrikeDelta.shield>=0?'+':''}${receipt.outcomes.postStrikeDelta.shield}, health ${receipt.outcomes.postStrikeDelta.hp>=0?'+':''}${receipt.outcomes.postStrikeDelta.hp}.</p>
  </section>
  <section aria-labelledby="talosProvHeading"><h3 id="talosProvHeading">Input, computation, output</h3><dl class="talos-prov"><dt>Input</dt><dd>${escapeHtml(receipt.provenance.entity)}</dd><dt>Computation</dt><dd>${escapeHtml(receipt.provenance.activity)}</dd><dt>Output</dt><dd>Post-Guard states, post-strike delta and this receipt.</dd></dl></section>
  <section class="talos-sensitivity" aria-labelledby="talosSensHeading"><h3 id="talosSensHeading">Three-citation sensitivity check</h3><p>Remove one citation at a time and pass the other two to the real case evidence gate and paired replay builder.</p><div class="row"><button class="btn secondary" id="talosSensitivityRun" type="button" aria-expanded="false" aria-controls="talosSensitivity">Run the three-citation check</button></div><div id="talosSensitivity" hidden></div></section>
  <p class="muted">This verifies only that the receipt reproduces the deterministic simulation. It does not verify real-world facts, identity, or that a person played the moves.</p>`;
 byId('talosSensitivityRun').addEventListener('click',toggleSensitivity);
}

byId('talosFile').addEventListener('change',async event=>{
 const file=event.target.files[0];
 const status=byId('talosStatus'),result=byId('talosResult');
 result.replaceChildren();
 verifiedReceipt=null;
 if(!file)return;
 status.textContent='Checking receipt…';
 try{
  if(file.size>MAX_RECEIPT_BYTES)throw new Error('Receipt is larger than the 16 KB limit.');
  const verified=verifyTalosReceipt(await file.text());
  if(!verified.ok){status.textContent='Rejected: '+verified.error;return;}
  verifiedReceipt=verified.receipt;
  renderVerified(verified.receipt);
  status.textContent='Reproduces this simulation.';
 }catch(error){
  status.textContent='Rejected: '+error.message;
 }finally{
  event.target.value='';
 }
});