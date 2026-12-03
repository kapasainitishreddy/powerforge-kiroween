/* Complete PowerForge submission journey acceptance at phone width:
 * home start -> real SQLite case -> validated conclusion -> Glass route ->
 * one Guard -> Bell Inquest receipt -> Talos Archive verification.
 *
 * Invocation from repo root (Playwright + browser required):
 *   node tests/submission-journey.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/submission-journey.browser.cjs
 * Optional: PLAYWRIGHT_MODULE, CHROMIUM_EXECUTABLE, FORGE_ARTIFACTS. */
const {spawn}=require('child_process');
const fs=require('fs');
const http=require('http');
const net=require('net');
const os=require('os');
const path=require('path');
const assert=require('assert/strict');

const root=path.resolve(__dirname,'..');
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'powerforge-journey-'));
fs.mkdirSync(artifacts,{recursive:true});
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on('error',reject);});}
function waitForServer(url,child){
 const deadline=Date.now()+15000;
 return new Promise((resolve,reject)=>{
  const retry=()=>Date.now()>deadline?reject(new Error('server not ready')):setTimeout(poll,100);
  const poll=()=>{if(child&&child.exitCode!==null)return reject(new Error('server exited'));const req=http.get(url,res=>{res.resume();res.statusCode===200?resolve():retry();});req.on('error',retry);req.setTimeout(1000,()=>{req.destroy();retry();});};poll();
 });
}
async function discoverAll(page){
 await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
 for(let i=0;i<3;i++){
  await page.click('#caseSuggest');
  await page.click('#caseAsk');
  await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+n+' questions'),i+1);
 }
 assert.match(await page.locator('#logSummary').innerText(),/7 of 7 facts/);
}
async function cite(page,ids,prefix){
 for(const id of ids)await page.click(`[data-cite="${id}"]`);
 for(let i=0;i<ids.length;i++)assert.equal(await page.locator('#'+prefix+(i+1)).inputValue(),ids[i]);
}
(async()=>{
 let server=null,base=process.env.BASE_URL;
 if(!base){const port=await freePort();base='http://127.0.0.1:'+port;const fd=fs.openSync(path.join(artifacts,'server.log'),'w');server=spawn('node',['tools/serve.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:['ignore',fd,fd]});await waitForServer(base+'/powerforge/',server);}
 try{
  const options={headless:true};if(process.env.CHROMIUM_EXECUTABLE)options.executablePath=process.env.CHROMIUM_EXECUTABLE;
  const browser=await chromium.launch(options);
  try{
   const context=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',error=>errors.push(String(error)));
   await page.goto(base+'/powerforge/');
   assert.equal(await page.locator('#startEvidenceJourney').getAttribute('href'),'case.html#caseStart');
   assert.match(await page.locator('#firstJourneyHeading').innerText(),/Investigate, test one Guard, verify the receipt/);
   await page.locator('#startEvidenceJourney').focus();await page.keyboard.press('Enter');
   await page.waitForURL('**/powerforge/case.html#caseStart');
   await discoverAll(page);
   await cite(page,['EV-03','EV-04','EV-05'],'acc');
   await page.click('#accuseForm button[type=submit]');
   await page.waitForFunction(()=>document.querySelector('#accuseStatus').textContent.includes('case holds'));
   await cite(page,['EV-05','EV-06','EV-07'],'cul');
   await page.click('#culpritForm button[type=submit]');
   await page.waitForFunction(()=>document.querySelector('#culpritStatus').textContent.includes('Warden Pell'));
   assert.match(await page.locator('#caseConclusionCard').innerText(),/Next: test one Guard/);
   await page.click('#caseUseConclusion');
   assert.match(await page.locator('#caseConclusionStatus').innerText(),/Conclusion saved/);
   await page.locator('#journeyToTales').focus();await page.keyboard.press('Enter');
   await page.waitForURL('**/powerforge/tales.html#evidenceJourney');
   assert.match(await page.locator('#evidenceJourneyHeading').innerText(),/Check the case evidence before testing the ward/);
   await page.getByRole('button',{name:'Go down the stair'}).click();
   await page.getByRole('button',{name:'Take the glass road'}).click();
   await page.waitForSelector('#useCaseEvidence');
   assert.equal(await page.locator('#useCaseEvidence').isChecked(),true);
   await page.getByRole('button',{name:'Begin the fight'}).click();
   assert.match(await page.locator('#fEvidence').innerText(),/first Guard \+12 shield — ready/);
   await page.getByRole('button',{name:/Guard \(\+energy\)/}).click();
   await page.waitForFunction(()=>document.querySelector('#inquestCompare').disabled===false);
   assert.match(await page.locator('#fEvidence').innerText(),/used/);
   await page.click('#inquestCompare');
   assert.match(await page.locator('#inquestResult').innerText(),/11 vs 0/);
   const downloadPromise=page.waitForEvent('download');await page.click('#inquestReceipt');const download=await downloadPromise;
   const receiptPath=await download.path();
   const receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
   assert.equal(receipt.schema,'powerforge-bell-inquest-v1');
   assert.deepEqual(receipt.evidence.evidenceIds,['EV-05','EV-06','EV-07']);
   await page.setInputFiles('#talosFile',receiptPath);
   await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('Reproduces this simulation'));
   assert.match(await page.locator('#talosResult').innerText(),/Canonical evidence citations/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no phone-width overflow');
   assert.deepEqual(errors.filter(e=>!e.includes('ViewTransition opt-in disabled')),[],'no page errors');
   await page.screenshot({path:path.join(artifacts,'submission-journey-390.png'),fullPage:true});
   await context.close();
  }finally{await browser.close();}
  console.log(JSON.stringify({status:'PASS',base,artifacts},null,2));
 }finally{if(server)server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
