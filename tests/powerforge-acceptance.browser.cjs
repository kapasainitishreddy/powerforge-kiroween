/* Local browser acceptance for the three PowerForge features.
 *
 * Invocation (from the repo root, with Playwright and a browser installed):
 *   node tests/powerforge-acceptance.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/powerforge-acceptance.browser.cjs
 *   BROWSERS=chromium,firefox,webkit node tests/powerforge-acceptance.browser.cjs
 *
 * Optional environment:
 *   PLAYWRIGHT_MODULE  absolute path to a Playwright module (defaults to require('playwright'))
 *   CHROMIUM_EXECUTABLE / FIREFOX_EXECUTABLE / WEBKIT_EXECUTABLE  browser binary overrides
 *   FORGE_ARTIFACTS    directory for screenshots and the JSON run log
 *
 * If BASE_URL is omitted, a local tools/serve.mjs server is started on a free
 * port and stopped at the end. No cloud browser or external service is used. */
const {spawn}=require('child_process');
const fs=require('fs');
const http=require('http');
const net=require('net');
const os=require('os');
const path=require('path');
const assert=require('assert/strict');

const root=path.resolve(__dirname,'..');
const fixture=path.join(__dirname,'fixtures','expedition-full.json');
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'powerforge-acceptance-'));
fs.mkdirSync(artifacts,{recursive:true});
const modulePath=process.env.PLAYWRIGHT_MODULE||'playwright';
const {chromium,firefox,webkit}=require(modulePath);
const engines={chromium,firefox,webkit};
const results=[];

function freePort(){
 return new Promise((resolve,reject)=>{
  const server=net.createServer();
  server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});
  server.on('error',reject);
 });
}
function waitForServer(url,child){
 const deadline=Date.now()+15000;
 return new Promise((resolve,reject)=>{
  const poll=()=>{
   if(child&&child.exitCode!==null)return reject(new Error('Local server exited early'));
   const req=http.get(url,res=>{res.resume();res.statusCode===200?resolve():retry();});
   req.on('error',retry);
   req.setTimeout(1000,()=>{req.destroy();retry();});
  };
  const retry=()=>Date.now()>deadline?reject(new Error('Local server did not become ready')):setTimeout(poll,100);
  poll();
 });
}
async function withPage(browser,width,name,fn){
 const page=await browser.newPage({viewport:{width,height:960}});
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 try{
  await fn(page);
  assert.deepEqual(errors.filter(e=>!e.includes('ViewTransition opt-in disabled')),[],name+' page errors');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  assert.equal(overflow,true,name+' has no horizontal overflow at '+width);
  const shot=path.join(artifacts,name.replace(/[^a-z0-9]+/gi,'-')+'-'+width+'.png');
  await page.screenshot({path:shot,fullPage:true});
  results.push({name,width,status:'PASS',screenshot:shot});
 }finally{
  await page.close();
 }
}
async function runFeature(browser,width,base){
 // 1. Real SQLite case conclusion -> validated first-Guard ward -> verified chronicle.
 await withPage(browser,width,'evidence-to-shield-to-chronicle',async page=>{
  await page.goto(base+'/powerforge/case.html');
  await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
  for(let i=0;i<3;i++){
   await page.click('#caseSuggest');
   await page.click('#caseAsk');
   await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+n+' questions'),i+1);
  }
  assert.match(await page.locator('#logSummary').innerText(),/7 of 7 facts/);
  await page.fill('#acc1','EV-03');await page.fill('#acc2','EV-04');await page.fill('#acc3','EV-05');
  await page.click('#accuseForm button[type=submit]');
  await page.waitForFunction(()=>document.querySelector('#accuseStatus').textContent.includes('case holds'));
  await page.fill('#cul1','EV-05');await page.fill('#cul2','EV-06');await page.fill('#cul3','EV-07');
  await page.click('#culpritForm button[type=submit]');
  await page.waitForFunction(()=>document.querySelector('#culpritStatus').textContent.includes('Warden Pell'));
  assert.equal(await page.locator('#caseConclusionCard').isVisible(),true);
  await page.click('#caseUseConclusion');
  assert.match(await page.locator('#caseConclusionStatus').innerText(),/Conclusion saved/);
  await page.goto(base+'/powerforge/tales.html');
  await page.waitForFunction(()=>document.querySelector('#taleProof').textContent.startsWith('0 steps'));
  await page.locator('#taleChoices button').first().click();
  await page.locator('#taleChoices button').first().click();
  await page.waitForSelector('#useCaseEvidence');
  assert.equal(await page.locator('#useCaseEvidence').isChecked(),true);
  await page.click('#pgo');
  await page.waitForSelector('#taleFight:not([hidden])');
  await page.click('#fActions [data-act=guard]');
  await page.waitForFunction(()=>document.querySelector('#fShield').textContent==='Shield 11');
  assert.match(await page.locator('#fEvidence').innerText(),/used/);
  assert.match(await page.locator('#fLog').innerText(),/cut-rope timing adds 12 shield/);
  assert.match(await page.locator('#fLog').innerText(),/EV-05/);
  const downloadPromise=page.waitForEvent('download');
  await page.click('#taleChronicle');
  const download=await downloadPromise;
  const project=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  const evidenceBlock=project.source.blocks.find(b=>b.text.includes('EV-05')&&b.text.includes('EV-06')&&b.text.includes('EV-07'));
  assert.ok(evidenceBlock,'chronicle carries exact case evidence');
  assert.ok(project.panels.some(p=>/turn 1 — the cut-rope guard/.test(p.title)));
  assert.match(project.source.note,/encounter 1 turn 1/);
 });

 // 2. Bounded SQLite challenge -> controlled pass/fail -> verified replay -> fork.
 await withPage(browser,width,'lab-challenge-to-replay-to-fork',async page=>{
  await page.goto(base+'/powerforge/forge-lab.html');
  await page.click('#buildLab');
  await page.waitForSelector('#queryLab:enabled',{timeout:30000});
  await page.selectOption('#chFormA','created');
  await page.selectOption('#chFormB','revenant');
  await page.selectOption('#chArena','graveyard');
  await page.selectOption('#chFoe','colossus');
  await page.selectOption('#chPolicy','any');
  await page.fill('#chMinHp','108');
  await page.fill('#chMaxTurns','1');
  await page.click('#runChallenge');
  await page.waitForFunction(()=>document.querySelector('#challengeStatus').textContent.startsWith('Challenge failed'));
  assert.equal(await page.locator('#challengeResult tbody tr').count(),4);
  await page.fill('#chMinHp','0');
  await page.fill('#chMaxTurns','60');
  await page.click('#runChallenge');
  await page.waitForFunction(()=>document.querySelector('#challengeStatus').textContent.startsWith('Challenge passed'));
  assert.match(await page.locator('#challengeLimits').innerText(),/Scenario fixed/);
  await page.locator('[data-challenge-open]').first().click();
  await page.waitForURL('**/powerforge/');
  assert.equal(await page.locator('#foe').inputValue(),'colossus');
  assert.match(await page.locator('#replayProof').innerText(),/^\d+ validated actions/);
  await page.goto(base+'/powerforge/forge-lab.html');
  await page.click('#buildLab');
  await page.waitForSelector('#queryLab:enabled',{timeout:30000});
  await page.click('#runChallenge');
  await page.waitForFunction(()=>document.querySelector('#challengeStatus').textContent.startsWith('Challenge passed'));
  await page.locator('[data-challenge-fork]').first().click();
  await page.waitForURL('**/powerforge/#forkBlock');
  assert.equal(await page.locator('#forkBlock').isVisible(),true);
  assert.ok(await page.locator('#forkTurn option').count()>0);
  await page.click('#forkShow');
  await page.waitForFunction(()=>document.querySelector('#forkResult').textContent.includes('Alternatives to move'));
 });

 // 3. Full expedition fixture -> verified comic/timeline -> offline attribution.
 await withPage(browser,width,'expedition-fixture-to-comic-timeline',async page=>{
  await page.goto(base+'/powerforge/');
  await page.setInputFiles('#importReplay',fixture);
  await page.waitForSelector('#expeditionComicBlock:not([hidden])');
  const comicText=await page.locator('#expeditionComic').innerText();
  for(const name of ['Ashbound Colossus','Mirror Warden','Hollow Leech'])assert.ok(comicText.includes(name),name);
  assert.ok(comicText.includes('Bind the ember'));
  await page.selectOption('#expeditionJump','1:1');
  await page.click('#expeditionJumpGo');
  await page.waitForSelector('#expeditionScrub:not([hidden])');
  assert.match(await page.locator('#expeditionScrub').innerText(),/Encounter 1 · Turn 1 \(recorded\)/);
  assert.match(await page.locator('#expeditionScrub').innerText(),/health/);
  const downloadPromise=page.waitForEvent('download');
  await page.click('#exportExpeditionComic');
  const download=await downloadPromise;
  const html=fs.readFileSync(await download.path(),'utf8');
  for(const name of ['Ashbound Colossus','Mirror Warden','Hollow Leech'])assert.ok(html.includes(name),name);
  assert.ok(html.includes('Bind the ember'));
  assert.ok(html.includes('id="leg-1-turn-1"'));
  assert.ok(html.includes('href="#leg-1-turn-1"'));
  assert.ok(html.includes('Adobe Firefly Image 5'));
  assert.ok(html.includes('id="powerforge-expedition"'));
 });
}

(async()=>{
 let server=null;
 let base=process.env.BASE_URL;
 if(!base){
  const port=await freePort();
  base='http://127.0.0.1:'+port;
  const logPath=path.join(artifacts,'server.log');
  const logFd=fs.openSync(logPath,'w');
  server=spawn('node',['tools/serve.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:['ignore',logFd,logFd]});
  await waitForServer(base+'/powerforge/',server);
 }
 const names=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
 try{
  for(const name of names){
   const engine=engines[name];
   if(!engine)throw new Error('Unknown browser '+name);
   const options={headless:true};
   const executable=process.env[name.toUpperCase()+'_EXECUTABLE'];
   if(executable)options.executablePath=executable;
   const browser=await engine.launch(options);
   try{
    for(const width of [390,1280])await runFeature(browser,width,base);
   }finally{
    await browser.close();
   }
  }
  console.log(JSON.stringify({status:'PASS',base,results},null,2));
 }finally{
  fs.writeFileSync(path.join(artifacts,'acceptance-log.json'),JSON.stringify({base,results},null,2));
  if(server)server.kill();
 }
 console.log('Artifacts:',artifacts);
})().catch(error=>{console.error(error);process.exitCode=1;});