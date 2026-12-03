/* Phone-width acceptance for citing discovered case facts.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/case-cite.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/case-cite.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'case-cite-'));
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
async function cite(page,id,slot,expected){
 await page.click(`[data-cite="${id}"]`);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.cite),id,'focus stays on the cite control');
 assert.equal(await page.locator(slot).inputValue(),id);
 assert.match(await page.locator('#citeStatus').innerText(),expected);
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
    const page=await browser.newPage({viewport:{width:390,height:960}});
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto(base+'/powerforge/case.html');
    await page.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    for(let i=0;i<3;i++){
     await page.click('#caseSuggest');
     await page.click('#caseAsk');
     await page.waitForFunction(n=>document.querySelector('#logSummary').textContent.includes('in '+n+' questions'),i+1);
    }
    assert.match(await page.locator('#logSummary').innerText(),/7 of 7 facts/);
    assert.equal(await page.locator('#logList [data-cite]').count(),7);
    await cite(page,'EV-03','#acc1',/EV-03 cited in slot 1/);
    await cite(page,'EV-04','#acc2',/EV-04 cited in slot 2/);
    await cite(page,'EV-05','#acc3',/EV-05 cited in slot 3/);
    await page.click('[data-cite="EV-03"]');
    assert.match(await page.locator('#citeStatus').innerText(),/already cited/);
    assert.deepEqual(await page.locator('#acc1,#acc2,#acc3').evaluateAll(nodes=>nodes.map(n=>n.value)),['EV-03','EV-04','EV-05']);
    await page.click('[data-cite="EV-06"]');
    assert.match(await page.locator('#citeStatus').innerText(),/All three slots are full/);
    assert.deepEqual(await page.locator('#acc1,#acc2,#acc3').evaluateAll(nodes=>nodes.map(n=>n.value)),['EV-03','EV-04','EV-05']);
    assert.equal(await page.locator('#accuseStatus').innerText(),'','citing never auto-submits');
    await page.click('#accuseForm button[type=submit]');
    await page.waitForFunction(()=>document.querySelector('#accuseStatus').textContent.includes('case holds'));
    assert.equal(await page.locator('#stage2').isVisible(),true);
    await cite(page,'EV-05','#cul1',/EV-05 cited in slot 1/);
    await cite(page,'EV-06','#cul2',/EV-06 cited in slot 2/);
    await cite(page,'EV-07','#cul3',/EV-07 cited in slot 3/);
    await page.click('[data-cite="EV-05"]');
    assert.match(await page.locator('#citeStatus').innerText(),/already cited/);
    await page.click('[data-cite="EV-01"]');
    assert.match(await page.locator('#citeStatus').innerText(),/All three slots are full/);
    assert.equal(await page.locator('#culpritStatus').innerText(),'','citing never auto-submits stage 2');
    await page.click('#culpritForm button[type=submit]');
    await page.waitForFunction(()=>document.querySelector('#culpritStatus').textContent.includes('Warden Pell'));
    assert.equal(await page.locator('#caseConclusionCard').isVisible(),true);
    await page.click('#caseUseConclusion');
    assert.match(await page.locator('#caseConclusionStatus').innerText(),/Conclusion saved/);
    const effect=await page.evaluate(()=>JSON.parse(localStorage.getItem('kiroween.powerforge.caseEffect.v1')));
    assert.deepEqual(effect.evidenceIds,['EV-05','EV-06','EV-07']);
    assert.deepEqual(errors.filter(e=>!e.includes('ViewTransition opt-in disabled')),[],'no page errors');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    const shot=path.join(artifacts,'case-cite-390.png');
    await page.screenshot({path:shot,fullPage:true});
    results.push({width:390,status:'PASS',screenshot:shot});
    await page.close();
   }finally{
    await browser.close();
   }
  }
  console.log(JSON.stringify({status:'PASS',base,results},null,2));
 }finally{
  fs.writeFileSync(path.join(artifacts,'case-cite-log.json'),JSON.stringify({base,results},null,2));
  if(server)server.kill();
 }
 console.log('Artifacts:',artifacts);
})().catch(error=>{console.error(error);process.exitCode=1;});