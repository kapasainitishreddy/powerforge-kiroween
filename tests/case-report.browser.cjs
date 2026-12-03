/* Case report download acceptance: partial and solved reports, real bytes.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/case-report.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/case-report.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'case-report-'));
fs.mkdirSync(artifacts,{recursive:true});
const {chromium,firefox,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engines={chromium,firefox,webkit};
const KEY='kiroween.powerforge.case.v1';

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
async function discoverAll(page){
 await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
 for(let i=0;i<3;i++){
  await page.click('#caseSuggest');
  await page.click('#caseAsk');
  await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+n+' questions'),i+1);
 }
}
async function cite(page,ids,prefix){
 for(const id of ids){
  await page.click(`[data-cite="${id}"]`);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.cite),id);
 }
 for(let i=0;i<ids.length;i++)assert.equal(await page.locator('#'+prefix+(i+1)).inputValue(),ids[i]);
}
async function solveBoth(page){
 await discoverAll(page);
 await cite(page,['EV-03','EV-04','EV-05'],'acc');
 await page.click('#accuseForm button[type=submit]');
 await page.waitForFunction(()=>document.querySelector('#accuseStatus').textContent.includes('case holds'));
 await cite(page,['EV-05','EV-06','EV-07'],'cul');
 await page.click('#culpritForm button[type=submit]');
 await page.waitForFunction(()=>document.querySelector('#culpritStatus').textContent.includes('Warden Pell'));
}
async function downloadReport(page,name){
 const before=await page.evaluate(key=>localStorage.getItem(key),KEY);
 const downloadPromise=page.waitForEvent('download');
 await page.click('#caseReport');
 const download=await downloadPromise;
 const file=path.join(artifacts,name);
 fs.copyFileSync(await download.path(),file);
 const text=fs.readFileSync(file,'utf8');
 const after=await page.evaluate(key=>localStorage.getItem(key),KEY);
 assert.equal(after,before,'report download never changes the saved log');
 return text;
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
   try{
    const emptyContext=await browser.newContext({viewport:{width:390,height:960}});
    const emptyPage=await emptyContext.newPage();
    await emptyPage.goto(base+'/powerforge/case.html');
    await emptyPage.click('#caseReport');
    assert.match(await emptyPage.locator('#backupStatus').innerText(),/No case progress/);
    await emptyContext.close();

    const partialContext=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const partial=await partialContext.newPage();
    await partial.goto(base+'/powerforge/case.html');
    await partial.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    await partial.click('#caseSuggest');
    await partial.click('#caseAsk');
    await partial.waitForFunction(()=>document.querySelector('#logSummary').textContent.includes('in 1 questions'));
    const partialText=await downloadReport(partial,'case-report-partial.txt');
    assert.match(partialText,/THE THIRTEENTH BELL/);
    assert.match(partialText,/Discovered facts: 4 of 7 · Questions asked: 1/);
    for(const id of ['EV-02','EV-04','EV-05','EV-06'])assert.ok(partialText.includes(id),id);
    for(const id of ['EV-01','EV-03','EV-07'])assert.ok(!partialText.includes(id),'undiscovered '+id);
    assert.ok(!partialText.includes('was the second figure'),'no hidden resolution');
    assert.match(await partial.locator('#backupStatus').innerText(),/Case report downloaded: 4 discovered fact/);
    await partialContext.close();

    const solvedContext=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const solved=await solvedContext.newPage();
    await solved.goto(base+'/powerforge/case.html');
    await solveBoth(solved);
    const solvedText=await downloadReport(solved,'case-report-solved.txt');
    assert.match(solvedText,/Discovered facts: 7 of 7 · Questions asked: 3/);
    assert.ok(solvedText.includes('Stage 1: the rope was cut before the thirteenth stroke.'));
    assert.ok(solvedText.includes('Stage 2: Warden Pell was the second figure beside the cut rope.'));
    assert.ok(solvedText.includes('The cut-rope timing'));
    assert.ok(solvedText.includes('EV-03 · Ledger Clerk Imre · Archive · "The tower rope was cut before noon." · unsigned'));
    assert.ok(solvedText.indexOf('11:00')<solvedText.indexOf('12:00'),'chronological hour groups');
    assert.match(await solved.locator('#backupStatus').innerText(),/Case report downloaded: 7 discovered fact/);
    await solvedContext.close();
   }finally{
    await browser.close();
   }
  }
  console.log(JSON.stringify({status:'PASS',base,artifacts},null,2));
 }finally{
  if(server)server.kill();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});