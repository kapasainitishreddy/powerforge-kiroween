/* Talos Evidence Archive roundtrip: valid fixture -> verified simulation;
 * tampered and differing-prefix receipts -> rejected and cleared.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/talos-archive.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/talos-archive.browser.cjs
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
const fixture=path.join(__dirname,'fixtures','talos-receipt.json');
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'talos-archive-'));
fs.mkdirSync(artifacts,{recursive:true});
const {chromium,firefox,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engines={chromium,firefox,webkit};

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
    const context=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const page=await context.newPage();
    await page.goto(base+'/powerforge/tales.html');
    await page.evaluate(()=>{
     localStorage.setItem('kiroween.powerforge.case.v1',JSON.stringify({sentinel:'case'}));
     localStorage.setItem('kiroween.powerforge.caseEffect.v1',JSON.stringify({sentinel:'effect'}));
     localStorage.setItem('kiroween.powerforge.tale.v1',JSON.stringify({sentinel:'tale'}));
    });
    assert.equal(await page.locator('#talosArchive').isVisible(),true,'archive is reachable without a saved tale');
    await page.setInputFiles('#talosFile',fixture);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('Reproduces this simulation'));
    const text=await page.locator('#talosResult').innerText();
    for(const expected of ['EV-05','EV-06','EV-07','+12 shield','11','108 / 108','107 / 108','post-strike shield','does not verify real-world facts','Input','Computation','Output'])assert.ok(text.includes(expected),expected);
    const sentinels=await page.evaluate(()=>[localStorage.getItem('kiroween.powerforge.case.v1'),localStorage.getItem('kiroween.powerforge.caseEffect.v1'),localStorage.getItem('kiroween.powerforge.tale.v1')]);
    assert.deepEqual(sentinels.map(v=>JSON.parse(v).sentinel),['case','effect','tale'],'archive leaves saves untouched');
    const tampered=JSON.parse(fs.readFileSync(fixture,'utf8'));
    tampered.outcomes.withEvidence.shield=99;
    const tamperedPath=path.join(artifacts,'talos-tampered.json');
    fs.writeFileSync(tamperedPath,JSON.stringify(tampered));
    await page.setInputFiles('#talosFile',tamperedPath);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('Rejected'));
    assert.equal(await page.locator('#talosResult').innerText(),'','bad upload clears the earlier result');
    const different=JSON.parse(fs.readFileSync(fixture,'utf8'));
    different.inputs.withEvidence.actions=['strike'];
    const differentPath=path.join(artifacts,'talos-different-prefix.json');
    fs.writeFileSync(differentPath,JSON.stringify(different));
    await page.setInputFiles('#talosFile',differentPath);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('prefixes differ'));
    assert.equal(await page.locator('#talosResult').innerText(),'');
    const after=await page.evaluate(()=>[localStorage.getItem('kiroween.powerforge.case.v1'),localStorage.getItem('kiroween.powerforge.caseEffect.v1'),localStorage.getItem('kiroween.powerforge.tale.v1')]);
    assert.deepEqual(after,sentinels,'rejected uploads leave saves untouched');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    const shot=path.join(artifacts,'talos-archive-390.png');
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