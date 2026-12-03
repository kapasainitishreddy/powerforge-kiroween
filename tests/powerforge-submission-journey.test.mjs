import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const home=read('powerforge/index.html');
const casePage=read('powerforge/case.html');
const tales=read('powerforge/tales.html');
const lab=read('powerforge/forge-lab.html');
const story=read('powerforge/tales/bell-crypt.html');

test('home starts the first complete journey at the real case anchor',()=>{
 assert.ok(home.includes('id="startEvidenceJourney"'));
 assert.ok(home.includes('href="case.html#caseStart"'));
 assert.ok(home.includes('Investigate, test one Guard, verify the receipt.'));
 for(const seam of ['Case:','Forge Tales:','Bell Inquest:','Talos Archive:'])assert.ok(home.includes(seam),seam);
 assert.ok(home.includes('fantasy writers, game designers and playtesters'));
});

test('the case completion card gives one explicit next action without changing its gate',()=>{
 assert.ok(casePage.includes('id="caseStart"'));
 assert.ok(casePage.includes('id="caseConclusionCard" class="callout" hidden'));
 assert.ok(casePage.includes('Conclusion verified. Next: test one Guard.'));
 assert.ok(casePage.includes('id="caseUseConclusion"'));
 assert.ok(casePage.includes('id="journeyToTales" href="tales.html#evidenceJourney"'));
 assert.ok(casePage.indexOf('caseConclusionCard')<casePage.indexOf('journeyToTales'));
});

test('Forge Tales names the actual route and one-Guard receipt workflow',()=>{
 assert.ok(tales.includes('id="evidenceJourney"'));
 assert.ok(tales.includes('href="case.html#caseStart"'));
 assert.ok(tales.includes('href="#talosArchive"'));
 for(const label of ['Go down the stair','Take the glass road','Apply the Thirteenth Bell conclusion','Begin the fight','Guard (+energy)','Compare the two testimonies','Download comparison receipt'])assert.ok(tales.includes(label),label);
 // Guard against guidance drifting from the bundled Twine route.
 assert.ok(story.includes('[[Go down the stair-&gt;Stair]]'));
 assert.ok(story.includes('[[Take the glass road-&gt;Glass]]'));
 assert.ok(story.includes('&lt;&lt;battle foe=warden arena=crypt'));
});

test('Forge Lab distinguishes narrative evidence from controlled balance work',()=>{
 assert.ok(lab.includes('id="chooseDeskHeading"'));
 assert.ok(lab.includes('id="labMatrix"'));
 assert.ok(lab.includes('href="case.html#caseStart"'));
 assert.ok(lab.includes('href="#labMatrix"'));
 assert.ok(lab.includes('one narrative consequence'));
 assert.ok(lab.includes('does not unlock case evidence or prove optimal play'));
});

test('the shipped cache is refreshed for the journey assets',()=>{
 const sw=read('service-worker.js');
 assert.ok(sw.includes('powerforge-submission-polish-v1'));
 for(const file of ['powerforge/index.html','powerforge/case.html','powerforge/tales.html','powerforge/forge-lab.html','powerforge/polish.css','powerforge/tales.css','powerforge/forge-lab.css'])assert.ok(sw.includes(`"${file}"`),file);
});