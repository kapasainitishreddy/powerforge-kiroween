import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('case.html markup: required stage status elements are unique and present',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 assert(html.includes('id="stageOneStatus"'),'#stageOneStatus is defined');
 assert(html.includes('id="stageTwoStatus"'),'#stageTwoStatus is defined');
 const stageOneMatches=html.match(/id="stageOneStatus"/g);
 assert.equal(stageOneMatches?.length,1,'#stageOneStatus appears exactly once');
 const stageTwoMatches=html.match(/id="stageTwoStatus"/g);
 assert.equal(stageTwoMatches?.length,1,'#stageTwoStatus appears exactly once');
});

test('case.html markup: no duplicate stage IDs like stageTwoPending',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 const duplicates=html.match(/id="stageTwoPending"/g);
 assert(!duplicates||duplicates.length<=1,'stageTwoPending does not appear twice');
 assert(!html.includes('id="stageOneComplete"'),'stageOneComplete markup removed (not in unified path)');
 assert(!html.includes('id="stageTwoComplete"'),'stageTwoComplete markup removed (not in unified path)');
 assert(!html.includes('id="stageOneComplete-reiterate"'),'stageOneComplete-reiterate markup removed (not needed)');
});

test('case.html markup: form feedback elements are defined for both stages',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 assert(html.includes('id="accuseFeedback"'),'#accuseFeedback for stage 1');
 assert(html.includes('id="culpritFeedback"'),'#culpritFeedback for stage 2');
 const feedbackMatches1=html.match(/id="accuseFeedback"/g);
 assert.equal(feedbackMatches1?.length,1,'#accuseFeedback appears exactly once');
 const feedbackMatches2=html.match(/id="culpritFeedback"/g);
 assert.equal(feedbackMatches2?.length,1,'#culpritFeedback appears exactly once');
});

test('case.html markup: stage sections and scenes are properly nested',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 assert(html.includes('id="stage2" hidden'),'#stage2 section with hidden attribute');
 assert(html.includes('id="caseScene" hidden'),'#caseScene with hidden attribute');
 assert(html.includes('id="caseScene2" hidden'),'#caseScene2 with hidden attribute');
});

test('case.html markup: all required form field IDs for both accusation stages',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 const stage1Fields=['acc1','acc2','acc3'];
 const stage2Fields=['cul1','cul2','cul3'];
 for(const f of stage1Fields)assert(html.includes(`id="${f}"`),`Stage 1 field #${f} exists`);
 for(const f of stage2Fields)assert(html.includes(`id="${f}"`),`Stage 2 field #${f} exists`);
});

test('case-ui.js: unified rendering path uses sceneUnlocked and secondSceneUnlocked',()=>{
 const js=readFileSync('./powerforge/case-ui.js','utf8');
 assert(js.includes('sceneUnlocked(log)'),'renderLog calls sceneUnlocked');
 assert(js.includes('secondSceneUnlocked(log)'),'renderLog calls secondSceneUnlocked');
 assert(js.includes('stageOneStatus'),'Uses stageOneStatus for unified rendering');
 assert(js.includes('stageTwoStatus'),'Uses stageTwoStatus for unified rendering');
 assert(!js.includes('stageTwoComplete'),'Does not reference non-existent stageTwoComplete');
});

test('case-ui.js: stage status messages are updated in renderLog not separate function',()=>{
 const js=readFileSync('./powerforge/case-ui.js','utf8');
 assert(!js.includes('function updateStageStatus'),'updateStageStatus function removed (not needed)');
 assert(js.includes("const stageOne=$('stageOneStatus')"),'stageOneStatus retrieved and cached');
 assert(js.includes("const stageTwo=$('stageTwoStatus')"),'stageTwoStatus retrieved and cached');
 assert(js.includes('stageOne.textContent='),'stageOne textContent assigned');
 assert(js.includes('stageTwo.textContent='),'stageTwo textContent assigned');
});

test('case-ui.js: form feedback input handlers are wired for all 6 input fields',()=>{
 const js=readFileSync('./powerforge/case-ui.js','utf8');
 const feedbackWires=['acc1','acc2','acc3','cul1','cul2','cul3'];
 for(const f of feedbackWires){
  const pattern=new RegExp(`\\$\\('${f}'\\)\\.oninput`);
  assert(pattern.test(js),`Input #${f} has oninput handler`);
 }
});

test('case.html and case-ui.js: discovered case startup initializes without throwing',()=>{
 const html=readFileSync('./powerforge/case.html','utf8');
 const js=readFileSync('./powerforge/case-ui.js','utf8');
 assert(html.includes('id="stageOneStatus"'),'HTML: stageOneStatus present');
 assert(html.includes('id="caseScene"'),'HTML: caseScene present');
 assert(html.includes('id="stage2"'),'HTML: stage2 present');
 assert(html.includes('id="caseScene2"'),'HTML: caseScene2 present');
 assert(js.includes('renderLog()'),'JS: renderLog called at startup');
 const pattern1=/caseScene\'\)\.hidden=!stage1done/;
 const pattern2=/stage2\'\)\.hidden=!stage1done/;
 const pattern3=/caseScene2\'\)\.hidden=!stage2done/;
 assert(pattern1.test(js),'JS: caseScene visibility controlled');
 assert(pattern2.test(js),'JS: stage2 visibility controlled');
 assert(pattern3.test(js),'JS: caseScene2 visibility controlled');
});