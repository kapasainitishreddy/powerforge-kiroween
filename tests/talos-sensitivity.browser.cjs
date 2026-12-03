/* Talos three-citation sensitivity check: verified fixture -> keyboard reveal
 * -> three rejected reduced conclusions, hypothetical Strike then Guard, report
 * download; a rejected upload clears the panel; saves untouched; 390px.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/talos-sensitivity.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/talos-sensitivity.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'talos-sensitivity-'));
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
    const keys=['kiroween.powerforge.case.v1','kiroween.powerforge.caseEffect.v1','kiroween.powerforge.tale.v1'];
    const readSaves=()=>page.evaluate(list=>list.map(k=>localStorage.getItem(k)),keys);
    const before=await readSaves();
    await page.setInputFiles('#talosFile',fixture);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('Reproduces this simulation'));
    const run=page.locator('#talosSensitivityRun');
    assert.equal(await run.getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('#talosSensitivity').isHidden(),true);
    await run.focus();
    await page.keyboard.press('Enter');
    assert.equal(await run.getAttribute('aria-expanded'),'true','keyboard reveals the check');
    const panel=page.locator('#talosSensitivity');
    await panel.waitFor({state:'visible'});
    const text=await panel.innerText();
    const expected=[
     'Game rule requirement','required source trail','not a claim about real-world causality',
     'Without EV-05 (cites EV-06, EV-07)','Without EV-06 (cites EV-05, EV-07)','Without EV-07 (cites EV-05, EV-06)',
     'Rejected: Case evidence must cite EV-05, EV-06 and EV-07.','none (ward disabled)','+12 shield',
     '108 / 108','107 / 108','Hypothetical','Strike, then Guard','88 / 108','79 / 108','Why timing matters','Mirror stance'
    ];
    for(const token of expected)assert.ok(text.includes(token),token);
    assert.equal(await panel.locator('[role="region"][tabindex="0"]').count(),2,'both tables are keyboard-scrollable regions');
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#talosSensitivityReport').click()]);
    assert.equal(download.suggestedFilename(),'powerforge-talos-sensitivity.json');
    const saved=path.join(artifacts,'powerforge-talos-sensitivity.json');
    await download.saveAs(saved);
    const report=JSON.parse(fs.readFileSync(saved,'utf8'));
    assert.equal(report.schema,'powerforge-talos-sensitivity-v1');
    assert.deepEqual(report.recorded.omissions.map(o=>o.ward),['disabled','disabled','disabled']);
    assert.deepEqual([report.hypothetical.original.shield,report.hypothetical.original.hp,report.hypothetical.withoutConclusion.hp],[3,88,79]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow at 390');
    await page.screenshot({path:path.join(artifacts,'talos-sensitivity-390.png'),fullPage:true});
    await run.focus();
    await page.keyboard.press('Enter');
    assert.equal(await run.getAttribute('aria-expanded'),'false','keyboard hides the check');
    const tampered=JSON.parse(fs.readFileSync(fixture,'utf8'));
    tampered.outcomes.withEvidence.shield=99;
    const tamperedPath=path.join(artifacts,'talos-sensitivity-tampered.json');
    fs.writeFileSync(tamperedPath,JSON.stringify(tampered));
    await page.setInputFiles('#talosFile',tamperedPath);
    await page.waitForFunction(()=>document.querySelector('#talosStatus').textContent.includes('Rejected'));
    assert.equal(await page.locator('#talosSensitivityRun').count(),0,'rejected upload removes the check');
    assert.deepEqual(await readSaves(),before,'case, effect and tale saves untouched');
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