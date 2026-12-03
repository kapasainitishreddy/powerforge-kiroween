/* Talos controlled comparison workbench, at 390px and desktop. The verified
 * sample opens with an immediate one-change experiment: recorded Guard or
 * hypothetical Strike -> Guard, all three citations or one omission, an
 * explicit Run comparison, side-by-side full/treatment outcomes and the held-
 * fixed inputs. Keyboard operation, stale-result clearing, reset, repeated use,
 * wrong-receipt errors and unchanged game saves are exercised.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/talos-workbench.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/talos-workbench.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'talos-workbench-'));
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
    const context=await browser.newContext({viewport:{width:390,height:960},serviceWorkers:'block',acceptDownloads:true});
    const page=await context.newPage();
    const snapshot=()=>page.evaluate(()=>{const out={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);out[k]=localStorage.getItem(k);}return out;});
    const status=()=>page.locator('#talosStatus').innerText();
    const labStatus=()=>page.locator('#talosWorkbenchStatus').innerText();
    const resultText=()=>page.locator('#talosWorkbenchResult').innerText();
    // Normal startup first: warm Tales so its one-time blank-tale save is
    // written, then warm the landing page; only then take the baseline.
    await page.goto(base+'/powerforge/tales.html');
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(()=>localStorage.getItem('kiroween.powerforge.tale.v1')!==null);
    await page.goto(base+'/powerforge/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(()=>localStorage.setItem('talos.workbench.canary',JSON.stringify({sentinel:'canary'})));
    const initial=await snapshot();
    // Built-in sample through the real deep link, navigated from home so the
    // initial #talosSample loader runs on a fresh document.
    await page.goto(base+'/powerforge/tales.html#talosSample');
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Sample receipt reproduces this simulation.');
    assert.deepEqual(await snapshot(),initial,'the direct sample changes no save');
    const workbench=page.locator('#talosWorkbench');
    assert.equal(await workbench.isVisible(),true);
    const wbox=await workbench.boundingBox();
    assert.ok(wbox&&wbox.x>=0&&wbox.x+wbox.width<=390,'workbench fits 390px');
    assert.equal(await page.locator('#talosTimingRecorded').isChecked(),true);
    assert.equal(await page.locator('#talosTreatmentEV05').isChecked(),true);
    // Keyboard: run the default recorded Guard / omit EV-05 comparison.
    await page.locator('#talosWorkbenchRun').focus();
    await page.keyboard.press('Enter');
    await page.locator('#talosWorkbenchResult .talos-compare-grid').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'talosWorkbenchResult','keyboard reveal moves focus to the result');
    let text=await resultText();
    for(const token of ['Full evidence (control)','Without EV-05 (treatment)','Rejected: Case evidence must cite EV-05, EV-06 and EV-07.','+12 shield','none (ward disabled)','Post-strike shield','Post-strike health','108 / 108','107 / 108','Held fixed across both runs','No random seed','Same seed, loadout and actions across the pair'])assert.ok(text.includes(token),token);
    assert.equal(await page.locator('#talosWorkbench table').count(),0,'the comparison uses cards, not another wide table');
    assert.match(await labStatus(),/^Comparison ready: Recorded Guard, without EV-05/);
    // Change one control: the prior result must clear, not go stale.
    await page.locator('#talosTimingStrike').focus();
    await page.keyboard.press('Space');
    await page.waitForFunction(()=>document.querySelector('#talosWorkbenchResult').textContent==='');
    assert.match(await labStatus(),/Controls changed/);
    await page.locator('#talosTreatmentEV07').focus();
    await page.keyboard.press('Space');
    await page.locator('#talosWorkbenchRun').focus();
    await page.keyboard.press('Enter');
    await page.locator('#talosWorkbenchResult .talos-compare-grid').waitFor({state:'visible'});
    text=await resultText();
    for(const token of ['Hypothetical Strike, then Guard','Without EV-07 (treatment)','strike, guard','first Guard on turn 2','88 / 108','79 / 108'])assert.ok(text.includes(token),token);
    // Reset restores the lab inputs and clears the reveal.
    await page.locator('#talosWorkbenchReset').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#talosTimingRecorded').isChecked(),true);
    assert.equal(await page.locator('#talosTreatmentEV05').isChecked(),true);
    assert.equal(await page.locator('#talosWorkbenchResult').innerText(),'');
    assert.match(await labStatus(),/reset to recorded Guard and omit EV-05/);
    // Repeated use replaces the result rather than appending.
    await page.locator('#talosWorkbenchRun').click();
    await page.locator('#talosWorkbenchResult .talos-compare-grid').waitFor({state:'visible'});
    await page.locator('#talosWorkbenchRun').click();
    assert.equal(await page.locator('#talosWorkbenchResult .talos-compare-grid').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    await page.screenshot({path:path.join(artifacts,'talos-workbench-390.png'),fullPage:true});
    // A wrong receipt gives a specific error and removes workbench and result.
    const tampered=JSON.parse(fs.readFileSync(fixture,'utf8'));
    tampered.outcomes.withEvidence.shield=99;
    const tamperedPath=path.join(artifacts,'talos-workbench-tampered.json');
    fs.writeFileSync(tamperedPath,JSON.stringify(tampered));
    await page.setInputFiles('#talosFile',tamperedPath);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.startsWith('Rejected'));
    assert.equal(await page.locator('#talosResult').innerText(),'');
    assert.equal(await page.locator('#talosWorkbench').count(),0);
    assert.deepEqual(await snapshot(),initial,'a rejected file changes no save');
    // The sample can be opened again after the error with no stale comparison.
    await page.locator('#talosSampleOpen').click();
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent==='Sample receipt reproduces this simulation.');
    assert.equal(await page.locator('#talosWorkbenchResult').innerText(),'');
    // Desktop: the same controls and a true side-by-side comparison.
    await page.setViewportSize({width:1280,height:900});
    await page.locator('#talosWorkbenchRun').focus();
    await page.keyboard.press('Enter');
    await page.locator('#talosWorkbenchResult .talos-compare-grid').waitFor({state:'visible'});
    const cards=page.locator('#talosWorkbenchResult .talos-compare-card');
    assert.equal(await cards.count(),2);
    const a=await cards.nth(0).boundingBox(),b=await cards.nth(1).boundingBox();
    assert.ok(a&&b&&Math.abs(a.y-b.y)<2&&b.x>a.x,'desktop shows full and treatment side by side');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow on desktop');
    await page.screenshot({path:path.join(artifacts,'talos-workbench-desktop.png'),fullPage:true});
    // A failed sample load is specific and leaves no stale result.
    await page.route('**/powerforge/samples/talos-bell-inquest-sample.json',route=>route.fulfill({status:404,body:''}));
    await page.locator('#talosSampleOpen').click();
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.startsWith('Sample unavailable'));
    assert.match(await status(),/HTTP 404\)\. You can still choose a receipt file\.$/);
    assert.equal(await page.locator('#talosResult').innerText(),'');
    await page.unroute('**/powerforge/samples/talos-bell-inquest-sample.json');
    assert.deepEqual(await snapshot(),initial,'no workbench or sample action changed any save');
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