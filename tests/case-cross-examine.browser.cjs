/* Cross-examination acceptance: real SQLite discovery, then compare observed
 * statements at phone width without changing the case.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/case-cross-examine.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/case-cross-examine.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'case-cross-examine-'));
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
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto(base+'/powerforge/case.html');
    await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    await page.click('#caseSuggest');
    await page.click('#caseAsk');
    await page.waitForFunction(()=>document.querySelector('#logSummary').textContent.includes('in 1 questions'));
    assert.equal(await page.locator('#crossA option').count(),5,'only the four discovered facts plus the prompt are selectable');
    for(let i=0;i<2;i++){
     await page.click('#caseSuggest');
     await page.click('#caseAsk');
     await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+(n+1)+' questions'),i+1);
    }
    assert.match(await page.locator('#logSummary').innerText(),/7 of 7 facts/);
    const before=await page.evaluate(key=>localStorage.getItem(key),KEY);
    await page.selectOption('#crossA','EV-03');
    await page.selectOption('#crossB','EV-05');
    await page.click('#crossCompare');
    assert.match(await page.locator('#crossStatus').innerText(),/Comparison ready/);
    const text=await page.locator('#crossResult').innerText();
    for(const expected of ['EV-03','EV-05','Ledger Clerk Imre','Sexton Dova','The tower rope was cut before noon.','Saw the rope cut and a second figure in the tower.','unsigned','Signed','corroborates the cut'])assert.ok(text.includes(expected),expected);
    await page.selectOption('#crossA','EV-01');
    await page.selectOption('#crossB','EV-02');
    await page.click('#crossCompare');
    assert.match(await page.locator('#crossResult').innerText(),/No authored relationship/);
    assert.match(await page.locator('#crossResult').innerText(),/Compare the times and sources/);
    await page.selectOption('#crossB','EV-01');
    await page.click('#crossCompare');
    assert.match(await page.locator('#crossStatus').innerText(),/two different statements/);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),KEY),before,'comparison never changes the saved case');
    assert.equal(await page.locator('#accuseStatus').innerText(),'','comparison never submits an accusation');
    assert.deepEqual(errors.filter(e=>!e.includes('ViewTransition opt-in disabled')),[],'no page errors');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    const shot=path.join(artifacts,'case-cross-examine-390.png');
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