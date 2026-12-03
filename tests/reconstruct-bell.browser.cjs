/* Reconstruct the Bell keyboard acceptance: locked -> real SQLite discovery
 * -> unlocked -> wrong/valid/undetermined answers, with no case mutation.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/reconstruct-bell.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/reconstruct-bell.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'reconstruct-bell-'));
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
async function choose(page,id,value){
 const radio=page.locator(`input[name="recon-${id}"][value="${value}"]`);
 await radio.focus();
 await page.keyboard.press('Space');
 await page.locator(`button[data-recon="${id}"]`).focus();
 await page.keyboard.press('Enter');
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
    const context=await browser.newContext({viewport:{width:390,height:960}});
    const page=await context.newPage();
    await page.goto(base+'/powerforge/case.html');
    await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    assert.equal(await page.locator('.recon-card.locked').count(),3);
    const locked=await page.locator('#reconstructList').innerText();
    assert.ok(locked.includes('EV-03')&&locked.includes('EV-04'));
    assert.ok(!locked.includes('Orsa')&&!locked.includes('rope was cut'),'locked cards do not spoil statements');
    for(let i=0;i<3;i++){
     await page.click('#caseSuggest');
     await page.click('#caseAsk');
     await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+n+' questions'),i+1);
    }
    assert.equal(await page.locator('.recon-card.locked').count(),0);
    const cards=await page.locator('#reconstructList').innerText();
    for(const expected of ['Bellringer Orsa','Ledger Clerk Imre','The tower rope was cut before noon.','Warden Pell signed out the tower key at eleven.','signed','unsigned'])assert.ok(cards.includes(expected),expected);
    const before=await page.evaluate(key=>localStorage.getItem(key),KEY);
    await choose(page,'cut-before-stair','second');
    assert.match(await page.locator('#recon-status-cut-before-stair').innerText(),/Not supported/);
    await choose(page,'cut-before-stair','first');
    assert.match(await page.locator('#recon-status-cut-before-stair').innerText(),/Supported: EV-03 reports the rope cut before noon/);
    await choose(page,'same-hour-order','undetermined');
    assert.match(await page.locator('#recon-status-same-hour-order').innerText(),/Supported: Both statements are recorded at eleven/);
    assert.match(await page.locator('#recon-status-same-hour-order').innerText(),/no finer order/);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),KEY),before,'answers never change the saved case');
    assert.equal(await page.locator('#accuseStatus').innerText(),'','no auto-accusation');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    const shot=path.join(artifacts,'reconstruct-bell-390.png');
    await page.screenshot({path:shot,fullPage:true});
    await context.close();
   }finally{
    await browser.close();
   }
  }
  console.log(JSON.stringify({status:'PASS',base,artifacts},null,2));
 }finally{
  if(server)server.kill();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});