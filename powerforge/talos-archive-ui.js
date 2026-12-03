/** Talos Evidence Archive UI: read-only receipt verification. No storage,
 * case, battle or conclusion access. */
import {verifyTalosReceipt,MAX_RECEIPT_BYTES} from './talos-archive.js';
import {escapeHtml} from '../shared/common.js';

const byId=id=>document.getElementById(id);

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
  <p class="muted">This verifies only that the receipt reproduces the deterministic simulation. It does not verify real-world facts, identity, or that a person played the moves.</p>`;
}

byId('talosFile').addEventListener('change',async event=>{
 const file=event.target.files[0];
 const status=byId('talosStatus'),result=byId('talosResult');
 result.replaceChildren();
 if(!file)return;
 status.textContent='Checking receipt…';
 try{
  if(file.size>MAX_RECEIPT_BYTES)throw new Error('Receipt is larger than the 16 KB limit.');
  const verified=verifyTalosReceipt(await file.text());
  if(!verified.ok){status.textContent='Rejected: '+verified.error;return;}
  renderVerified(verified.receipt);
  status.textContent='Reproduces this simulation.';
 }catch(error){
  status.textContent='Rejected: '+error.message;
 }finally{
  event.target.value='';
 }
});