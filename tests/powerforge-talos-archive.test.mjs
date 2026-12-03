import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyTalosReceipt,MAX_RECEIPT_BYTES} from '../powerforge/talos-archive.js';

const text=readFileSync(new URL('./fixtures/talos-receipt.json',import.meta.url),'utf8');
const fixture=JSON.parse(text);

test('a canonical Bell Inquest receipt reproduces the simulation',()=>{
 const result=verifyTalosReceipt(text);
 assert.equal(result.ok,true,result.error);
 assert.deepEqual(result.receipt.evidence.evidenceIds,['EV-05','EV-06','EV-07']);
 assert.equal(result.receipt.evidence.wardGrant,12);
 assert.equal(result.receipt.evidence.turn,1);
 assert.equal(result.receipt.outcomes.withEvidence.shield,11);
 assert.equal(result.receipt.outcomes.withoutEvidence.shield,0);
 assert.equal(result.receipt.outcomes.withEvidence.hp,108);
 assert.equal(result.receipt.outcomes.withoutEvidence.hp,107);
 assert.equal(result.receipt.outcomes.postStrikeDelta.shield,11);
});

test('malformed, oversized, unknown-schema and structurally incomplete files are rejected',()=>{
 assert.equal(verifyTalosReceipt('').ok,false);
 assert.equal(verifyTalosReceipt('{nope').ok,false);
 assert.equal(verifyTalosReceipt('x'.repeat(MAX_RECEIPT_BYTES+1)).ok,false);
 assert.equal(verifyTalosReceipt(JSON.stringify({schema:'other'})).ok,false);
 assert.equal(verifyTalosReceipt(JSON.stringify({schema:'powerforge-bell-inquest-v1'})).ok,false);
 const missing=structuredClone(fixture);delete missing.inputs.withoutEvidence;
 assert.equal(verifyTalosReceipt(JSON.stringify(missing)).ok,false);
});

test('differing recorded action prefixes or encounter inputs are rejected',()=>{
 const actions=structuredClone(fixture);actions.inputs.withEvidence.actions=['strike'];
 assert.match(verifyTalosReceipt(JSON.stringify(actions)).error,/action prefixes differ/);
 const config=structuredClone(fixture);config.inputs.withEvidence.config.foe='colossus';
 assert.match(verifyTalosReceipt(JSON.stringify(config)).error,/encounter inputs differ/);
 const rules=structuredClone(fixture);rules.inputs.withEvidence.rules=2;
 assert.match(verifyTalosReceipt(JSON.stringify(rules)).error,/encounter inputs differ/);
});

test('tampered outcomes, evidence, provenance and extra fields are rejected',()=>{
 for(const mutate of [
  r=>{r.outcomes.withEvidence.shield=99;},
  r=>{r.evidence.wardGrant=13;},
  r=>{r.provenance.entity='A real-world claim';},
  r=>{r.extra=true;},
  r=>{r.inputs.withEvidence.evidence.shieldBonus=999;},
  r=>{r.inputs.withEvidence.evidence.evidenceIds=['EV-01'];}
 ]){
  const bad=structuredClone(fixture);mutate(bad);assert.equal(verifyTalosReceipt(JSON.stringify(bad)).ok,false,JSON.stringify(bad).slice(0,120));
 }
});

test('the archive is read-only and makes no storage, case or battle writes',()=>{
 const pure=readFileSync(new URL('../powerforge/talos-archive.js',import.meta.url),'utf8');
 for(const forbidden of ['localStorage','accuse(','save(','renderLog','caseConclusion','createBattle','act('])assert.ok(!pure.includes(forbidden),'pure archive must not use '+forbidden);
 const ui=readFileSync(new URL('../powerforge/talos-archive-ui.js',import.meta.url),'utf8');
 for(const forbidden of ['localStorage','accuse(','caseConclusion','createBattle','act('])assert.ok(!ui.includes(forbidden),'archive UI must not use '+forbidden);
 assert.ok(ui.includes('result.replaceChildren()'),'a new upload clears the previous result first');
});

test('Forge Tales exposes the archive and its accessible upload controls',()=>{
 const html=readFileSync(new URL('../powerforge/tales.html',import.meta.url),'utf8');
 for(const id of ['talosArchive','talosHeading','talosFile','talosHelp','talosStatus','talosResult'])assert.ok(html.includes(`id="${id}"`),id);
 assert.ok(html.includes('talos-archive-ui.js'));
 assert.ok(html.includes('Argonautica'));
 const js=readFileSync(new URL('../powerforge/talos-archive-ui.js',import.meta.url),'utf8');
 for(const token of ['verifyTalosReceipt(','MAX_RECEIPT_BYTES','role="region"','tabindex="0"','post-strike shield'])assert.ok(js.includes(token),token);
});