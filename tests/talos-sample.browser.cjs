/* Talos verified sample receipt at 390px: the tales.html#talosSample deep link
 * opens the bundled canonical sample with a visible computed summary and a
 * scroll cue; the table region scrolls by keyboard; the journey-card link and
 * the keyboard button re-open it; user files still replace it and rejected
 * files clear it; a failed sample load reports a useful status; storage is
 * unchanged by every archive action.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/talos-sample.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/talos-sample.browser.cjs
 * BASE_URL may include a project base such as https://host/powerforge-kiroween;
 * every page and asset path below is relative to it.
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'talos-sample-'));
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
    const context=await browser.newContext({viewport:{width:390,height:960},serviceWorkers:'block'});
    const page=await context.newPage();
    const snapshot=()=>page.evaluate(()=>{const out={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);out[k]=localStorage.getItem(k);}return out;});
    const status=()=>page.locator('#talosStatus').innerText();
    await page.goto(base+'/powerforge/tales.html');
    await page.waitForLoadState('networkidle');
    await page.evaluate(()=>{
     localStorage.setItem('kiroween.powerforge.case.v1',JSON.stringify({sentinel:'case'}));
     localStorage.setItem('talos.sample.canary',JSON.stringify({sentinel:'canary'}));
    });
    // The PowerForge landing page initializes its own saves (for example
    // kiroween.powerforge.replay.v1), so visit it before taking the baseline.
    await page.goto(base+'/powerforge/');
    await page.waitForLoadState('networkidle');
    const initial=await snapshot();
    // Real document load through the deep link (relative to the base).
    await page.goto(base+'/powerforge/tales.html#talosSample');
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Sample receipt reproduces this simulation.');
    assert.deepEqual(await snapshot(),initial,'deep-link load leaves saves as they were');
    const summary=page.locator('.talos-summary');
    assert.equal(await summary.isVisible(),true);
    const summaryText=await summary.innerText();
    for(const figure of ['shield 11, health 108 / 108','shield 0, health 107 / 108','shield 3, health 88 / 108','shield 0, health 79 / 108','Hypothetical'])assert.ok(summaryText.includes(figure),figure);
    const box=await summary.boundingBox();
    assert.ok(box&&box.x>=0&&box.x+box.width<=390,'summary is fully on screen at 390px');
    assert.ok((await page.locator('#talosResult').innerText()).includes('Sample receipt.'));
    const cue=page.locator('#talosResult .talos-scroll-cue').first();
    assert.equal(await cue.isVisible(),true,'scroll cue visible on phones');
    const region=page.locator('#talosResult .talos-table-wrap[role="region"]').first();
    await region.focus();
    const regionHandle=await region.elementHandle();
    assert.ok(regionHandle,'scroll region exists');
    await page.waitForFunction(el=>el===document.activeElement,regionHandle,{timeout:2000});
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(el=>el.scrollWidth>el.clientWidth&&el.scrollLeft>0,regionHandle,{timeout:2000});
    // Keyboard-operable sample button.
    await page.locator('#talosSampleOpen').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Sample receipt reproduces this simulation.');
    // User file replaces the sample; a rejected file clears it.
    await page.setInputFiles('#talosFile',fixture);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Reproduces this simulation.');
    assert.ok(!(await page.locator('#talosResult').innerText()).includes('Sample receipt.'));
    const tampered=JSON.parse(fs.readFileSync(fixture,'utf8'));
    tampered.outcomes.withEvidence.shield=99;
    const tamperedPath=path.join(artifacts,'talos-sample-tampered.json');
    fs.writeFileSync(tamperedPath,JSON.stringify(tampered));
    await page.setInputFiles('#talosFile',tamperedPath);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.startsWith('Rejected'));
    assert.equal(await page.locator('#talosResult').innerText(),'');
    // Evidence-journey card link re-opens the sample on the same page.
    await page.locator('#journeySampleLink').click();
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Sample receipt reproduces this simulation.');
    await page.locator('#talosSensitivityRun').click();
    assert.ok((await page.locator('#talosSensitivity').innerText()).includes('Rejected: Case evidence must cite EV-05, EV-06 and EV-07.'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    await page.screenshot({path:path.join(artifacts,'talos-sample-390.png'),fullPage:true});
    // A failed sample load gives a useful status and no stale result.
    await page.route('**/powerforge/samples/talos-bell-inquest-sample.json',route=>route.fulfill({status:404,body:''}));
    await page.locator('#talosSampleOpen').click();
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.startsWith('Sample unavailable'));
    assert.match(await status(),/HTTP 404\). You can still choose a receipt file\.$/);
    assert.equal(await page.locator('#talosResult').innerText(),'');
    await page.unroute('**/powerforge/samples/talos-bell-inquest-sample.json');
    assert.deepEqual(await snapshot(),initial,'no archive action changed any save');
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