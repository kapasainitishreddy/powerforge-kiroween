import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Each UI module chooses its own `$` helper. A mismatch is a real runtime
// failure: getElementById('#chFormA') returns null and aborts the whole module.
const cases=[
 {js:'powerforge/forge-lab-ui.js',html:'powerforge/forge-lab.html',mode:'id',label:'Forge Lab'},
 {js:'powerforge/case-ui.js',html:'powerforge/case.html',mode:'id',label:'Thirteenth Bell'},
 {js:'powerforge/chronicle-studio-ui.js',html:'powerforge/chronicle-studio.html',mode:'id',label:'Chronicle Studio'},
 {js:'powerforge/app.js',html:'powerforge/index.html',mode:'selector',label:'Battle screen'},
 {js:'powerforge/tales-ui.js',html:'powerforge/tales.html',mode:'selector',label:'Forge Tales',dynamic:new Set(['pa','pb','pgo','useCaseEvidence','labReplay'])}
];

for(const c of cases){
 test(c.label+' UI references existing elements with the correct selector style',()=>{
  const code=readFileSync(c.js,'utf8');
  const page=readFileSync(c.html,'utf8');
  const ids=new Set([...page.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  const refs=c.mode==='id'
   ? [...code.matchAll(/\$\('([^']+)'\)/g)].map(m=>m[1])
   : [...code.matchAll(/\$\('#([^']+)'\)/g)].map(m=>m[1]);
  assert.ok(refs.length>0,c.js+' has static ID references to audit');
  if(c.mode==='id'){
   const bad=refs.filter(id=>id.startsWith('#'));
   assert.deepEqual(bad,[],c.js+' uses getElementById; references must be bare IDs, not '+bad.join(', '));
  }else{
   const bare=[...code.matchAll(/\$\('([^']+)'\)/g)].map(m=>m[1]).filter(x=>!x.startsWith('#')&&!x.startsWith('.')&&!x.startsWith('['));
   assert.deepEqual(bare,[],c.js+' uses querySelector; ID references need a leading #: '+bare.join(', '));
  }
  const missing=refs.filter(id=>!id.startsWith('#')&&!ids.has(id)&&!c.dynamic?.has(id));
  assert.deepEqual(missing,[],c.js+' references IDs missing from '+c.html+': '+missing.join(', '));
 });
}

test('the Forge Lab challenge controls are wired before the worker starts',()=>{
 const js=readFileSync('powerforge/forge-lab-ui.js','utf8');
 const html=readFileSync('powerforge/forge-lab.html','utf8');
 for(const id of ['chFormA','chFormB','chPolicy','runChallenge','challengeStatus','challengeResult','challengeLimits']){
  assert.ok(html.includes(`id="${id}"`),'forge-lab.html has #'+id);
 }
 // These three calls previously used '#chFormA' with getElementById, aborting
 // the module before the build button handler was installed.
 assert.ok(js.includes("$('chFormA').value='created'"));
 assert.ok(js.includes("$('chFormB').value='revenant'"));
 assert.ok(js.includes("$('chPolicy').insertAdjacentHTML"));
 assert.ok(!js.includes("$('#chFormA')"));
 assert.ok(!js.includes("$('#chFormB')"));
 assert.ok(!js.includes("$('#chPolicy')"));
 assert.ok(js.includes("controls=['queryLab','exampleLab','exportLab','runChallenge']"),'challenge button is enabled with the matrix');
});

test('the offline cache version changes so the corrected Forge Lab module is re-fetched',()=>{
 const sw=readFileSync('service-worker.js','utf8');
 assert.ok(sw.includes('powerforge-deep-sensitivity-v1'));
 assert.ok(sw.includes('"powerforge/talos-archive.js"'));
 assert.ok(sw.includes('"powerforge/talos-archive-ui.js"'));
 assert.ok(sw.includes('"powerforge/talos-sensitivity.js"'));
 assert.ok(sw.includes('"powerforge/forge-lab-ui.js"'));
 assert.ok(sw.includes('"powerforge/forge-lab.html"'));
 assert.ok(sw.includes('"powerforge/bell-inquest.js"'));
 assert.ok(sw.includes('"powerforge/case-report.js"'));
});

test('Forge Tales Bell Inquest selectors use querySelector IDs',()=>{
 const js=readFileSync('powerforge/tales-ui.js','utf8');
 const html=readFileSync('powerforge/tales.html','utf8');
 for(const id of ['inquestPanel','inquestCompare','inquestReceipt','inquestStatus','inquestResult']){
  assert.ok(html.includes(`id="${id}"`),'tales.html has #'+id);
  assert.ok(js.includes(`$('#${id}')`),'tales-ui.js selects #'+id+' with querySelector');
  assert.ok(!js.includes(`$('${id}')`),'tales-ui.js must not pass bare '+id+' to querySelector');
 }
});
