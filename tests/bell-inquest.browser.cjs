/* Bell Inquest local browser acceptance: real SQLite case -> Forge Tales
 * Mirror Warden first Guard -> paired comparison -> JSON receipt.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/bell-inquest.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/bell-inquest.browser.cjs
 *
 * Optional env: PLAYWRIGHT_MODULE, BROWSERS, CHROMIUM_EXECUTABLE,
 * FIREFOX_EXECUTABLE, WEBKIT_EXECUTABLE, FORGE_ARTIFACTS.
 * If BASE_URL is absent, a local tools/serve.mjs server is started and stopped. */
const {spawn}=require('child_process');
const fs=require('fs');
const http=require('http');
const net=require('net');
const os=require('os');
const path=require('path');
const assert=require('assert/strict');

const root=path.resolve(__dirname,'..');
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'bell-inquest-'));
fs.mkdirSync(artifacts,{recursive:true});
const {chromium,firefox,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engines={chromium,firefox,webkit};
const results=[];

function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on('error',reject);});}
function waitForServer(url,child){
 const deadline=Date.now()+15000;
 return new Promise((resolve,reject)=>{
  const retry=()=>Date.now()>deadline?reject(new Error('server not ready')):setTimeout(poll,100);
  const poll=()=>{
   if(child&&child.exitCode!==null)return reject(new Error('server exited'));
   const req=http.get(url,res=>{res.resume();res.statusCode===200?resolve():retry();});
   req.on('error',retry);req.setTimeout(1000,()=>{req.destroy();retry();});
  };
  poll();
 });
}
async function solveCase(page,base){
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
 await page.click('#caseUseConclusion');
 assert.match(await page.locator('#caseConclusionStatus').innerText(),/Conclusion saved/);
}
async function run(browser,width,base){
 const page=await browser.newPage({viewport:{width,height:960}});
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 try{
  await solveCase(page,base);
  await page.goto(base+'/powerforge/tales.html');
  await page.waitForFunction(()=>document.querySelector('#taleProof').textContent.startsWith('0 steps'));
  await page.locator('#taleChoices button').first().click();
  await page.locator('#taleChoices button').first().click();
  await page.waitForSelector('#useCaseEvidence');
  assert.equal(await page.locator('#useCaseEvidence').isChecked(),true);
  await page.click('#pgo');
  await page.waitForSelector('#inquestPanel:not([hidden])');
  assert.equal(await page.locator('#inquestCompare').isDisabled(),true);
  assert.match(await page.locator('#inquestStatus').innerText(),/waits for the first Guard/);
  await page.click('#fActions [data-act=guard]');
  await page.waitForFunction(()=>document.querySelector('#inquestCompare').disabled===false);
  assert.match(await page.locator('#inquestStatus').innerText(),/Compare when ready/);
  const beforeRecord=await page.evaluate(()=>localStorage.getItem('kiroween.powerforge.tale.v1'));
  const beforeProof=await page.locator('#taleProof').innerText();
  await page.click('#inquestCompare');
  const text=await page.locator('#inquestResult').innerText();
  for(const expected of ['Ward grant','+12 shield','Post-strike shield','11 vs 0','Post-strike health','108 vs 107','Post-strike difference: shield +11, health +1','EV-05, EV-06, EV-07','affected turn 1']){
   assert.ok(text.includes(expected),'comparison shows '+expected);
  }
  assert.equal(await page.locator('#inquestResult tbody tr').count(),2);
  const region=page.locator('#inquestResult [role=region][aria-label="Paired testimony details"]');
  assert.equal(await region.count(),1);
  assert.equal(await region.getAttribute('tabindex'),'0');
  const tableMetrics=await region.evaluate(el=>{const cell=el.querySelector('th');const style=getComputedStyle(el);return {overflowX:style.overflowX,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,whiteSpace:getComputedStyle(cell).whiteSpace,wordBreak:getComputedStyle(cell).wordBreak};});
  assert.equal(tableMetrics.whiteSpace,'nowrap');
  assert.equal(tableMetrics.wordBreak,'normal');
  if(width===390){
   assert.equal(tableMetrics.overflowX,'auto');
   assert.ok(tableMetrics.scrollWidth>tableMetrics.clientWidth,'the details table scrolls inside its own region');
   await region.focus();
   assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Paired testimony details');
   assert.ok(await page.locator('#inquestPanel').evaluate(el=>el.clientWidth)<=390,'the Bell Inquest grid item stays within the 390px viewport');
  }else{
   assert.ok(tableMetrics.scrollWidth<=tableMetrics.clientWidth+1,'desktop table keeps its natural layout');
  }
  const downloadPromise=page.waitForEvent('download');
  await page.click('#inquestReceipt');
  const download=await downloadPromise;
  const receipt=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(receipt.schema,'powerforge-bell-inquest-v1');
  assert.deepEqual(receipt.inputs.baseline,receipt.inputs.withoutEvidence);
  assert.equal(receipt.inputs.withEvidence.evidence.id,'warden-cut-rope-timing');
  assert.deepEqual(receipt.evidence,{effectId:'warden-cut-rope-timing',evidenceIds:['EV-05','EV-06','EV-07'],turn:1,actionIndex:0,wardGrant:12});
  assert.equal(receipt.outcomes.withEvidence.shield,11);
  assert.equal(receipt.outcomes.withoutEvidence.shield,0);
  assert.deepEqual(receipt.outcomes.postStrikeDelta,{shield:11,hp:1,mana:0,enemyHp:0});
  assert.ok(receipt.provenance.entity&&receipt.provenance.activity&&receipt.provenance.agent);
  const afterRecord=await page.evaluate(()=>localStorage.getItem('kiroween.powerforge.tale.v1'));
  assert.equal(afterRecord,beforeRecord,'comparison and receipt do not mutate the live tale record');
  assert.equal(await page.locator('#taleProof').innerText(),beforeProof,'comparison and receipt do not mutate live state');
  assert.deepEqual(errors.filter(e=>!e.includes('ViewTransition opt-in disabled')),[],'no page errors');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow');
  const shot=path.join(artifacts,'bell-inquest-'+width+'.png');
  await page.screenshot({path:shot,fullPage:true});
  results.push({width,status:'PASS',screenshot:shot});
 }finally{
  await page.close();
 }
}
(async()=>{
 let server=null,base=process.env.BASE_URL;
 if(!base){
  const port=await freePort();base='http://127.0.0.1:'+port;
  const fd=fs.openSync(path.join(artifacts,'server.log'),'w');
  server=spawn('node',['tools/serve.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:['ignore',fd,fd]});
  await waitForServer(base+'/powerforge/',server);
 }
 const names=(process.env.BROWSERS||'chromium').split(',').map(s=>s.trim()).filter(Boolean);
 try{
  for(const name of names){
   const options={headless:true};
   const executable=process.env[name.toUpperCase()+'_EXECUTABLE'];
   if(executable)options.executablePath=executable;
   const browser=await engines[name].launch(options);
   try{for(const width of [390,1280])await run(browser,width,base);}finally{await browser.close();}
  }
  console.log(JSON.stringify({status:'PASS',base,results},null,2));
 }finally{
  fs.writeFileSync(path.join(artifacts,'bell-inquest-log.json'),JSON.stringify({base,results},null,2));
  if(server)server.kill();
 }
 console.log('Artifacts:',artifacts);
})().catch(error=>{console.error(error);process.exitCode=1;});