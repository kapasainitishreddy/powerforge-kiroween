/* Case log backup/restore acceptance across two isolated browser contexts.
 *
 * Invocation from the repo root (Playwright and a browser required):
 *   node tests/case-backup.browser.cjs
 *   BASE_URL=http://127.0.0.1:8080 node tests/case-backup.browser.cjs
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
const artifacts=process.env.FORGE_ARTIFACTS||fs.mkdtempSync(path.join(os.tmpdir(),'case-backup-'));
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
async function askAndCite(page,ids,prefix){
 for(const id of ids){
  await page.click(`[data-cite="${id}"]`);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.cite),id);
 }
 for(let i=0;i<ids.length;i++)assert.equal(await page.locator('#'+prefix+(i+1)).inputValue(),ids[i]);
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
async function solveBoth(page){
 await askAndCite(page,['EV-03','EV-04','EV-05'],'acc');
 await page.click('#accuseForm button[type=submit]');
 await page.waitForFunction(()=>document.querySelector('#accuseStatus').textContent.includes('case holds'));
 await askAndCite(page,['EV-05','EV-06','EV-07'],'cul');
 await page.click('#culpritForm button[type=submit]');
 await page.waitForFunction(()=>document.querySelector('#culpritStatus').textContent.includes('Warden Pell'));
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
    const contextA=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const pageA=await contextA.newPage();
    await pageA.goto(base+'/powerforge/case.html');
    await discoverAll(pageA);
    await solveBoth(pageA);
    const downloadPromise=pageA.waitForEvent('download');
    await pageA.click('#caseExport');
    const download=await downloadPromise;
    const transfer=path.join(artifacts,'case-backup-transfer.json');
    fs.copyFileSync(await download.path(),transfer);
    const exported=JSON.parse(fs.readFileSync(transfer,'utf8'));
    assert.equal(exported.schema,'powerforge-case-backup-v1');
    assert.equal(exported.log.found.length,7);
    assert.equal(exported.log.solved,true);
    assert.equal(exported.log.culprit,true);
    assert.ok(!JSON.stringify(exported).includes('caseEffect'));
    const sourceLog=await pageA.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1'));
    await contextA.close();

    const contextB=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const pageB=await contextB.newPage();
    await pageB.goto(base+'/powerforge/case.html');
    await pageB.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    assert.match(await pageB.locator('#logSummary').innerText(),/0 of 7 facts/);
    await pageB.setInputFiles('#caseImport',transfer);
    await pageB.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Case log restored'));
    assert.match(await pageB.locator('#logSummary').innerText(),/7 of 7 facts found in 3 questions/);
    assert.match(await pageB.locator('#stageOneStatus').innerText(),/Stage 1 solved/);
    assert.match(await pageB.locator('#stageTwoStatus').innerText(),/Stage 2 solved/);
    assert.equal(await pageB.locator('#caseConclusionCard').isVisible(),true);
    assert.equal(await pageB.evaluate(()=>localStorage.getItem('kiroween.powerforge.caseEffect.v1')),null,'import never sets the Forge Tales effect');
    await pageB.click('#caseUseConclusion');
    assert.match(await pageB.locator('#caseConclusionStatus').innerText(),/Conclusion saved/);
    const effect=await pageB.evaluate(()=>JSON.parse(localStorage.getItem('kiroween.powerforge.caseEffect.v1')));
    assert.deepEqual(effect.evidenceIds,['EV-05','EV-06','EV-07']);
    const secondDownload=pageB.waitForEvent('download');
    await pageB.click('#caseExport');
    const roundTrip=JSON.parse(fs.readFileSync(await (await secondDownload).path(),'utf8'));
    assert.deepEqual(roundTrip.log,exported.log,'restored log exports identically');

    const invalid=path.join(artifacts,'case-backup-invalid.json');
    fs.writeFileSync(invalid,JSON.stringify({schema:'powerforge-case-backup-v1',version:1,log:{schema:'powerforge-case-v2',found:['EV-01'],queries:1,solved:true,culprit:false}}));
    const beforeInvalid=await pageB.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1'));
    const summaryBeforeInvalid=await pageB.locator('#logSummary').innerText();
    await pageB.setInputFiles('#caseImport',invalid);
    await pageB.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Import rejected'));
    assert.equal(await pageB.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1')),beforeInvalid,'invalid file leaves persisted progress alone');
    assert.equal(await pageB.locator('#logSummary').innerText(),summaryBeforeInvalid,'invalid file leaves the UI alone');

    const smaller=path.join(artifacts,'case-backup-smaller.json');
    fs.writeFileSync(smaller,JSON.stringify({schema:'powerforge-case-backup-v1',version:1,log:{schema:'powerforge-case-v2',found:['EV-03'],queries:1,solved:false,culprit:false}}));
    const dismiss=dialog=>dialog.dismiss();
    pageB.on('dialog',dismiss);
    await pageB.setInputFiles('#caseImport',smaller);
    await pageB.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Import cancelled'));
    assert.equal(await pageB.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1')),beforeInvalid,'cancelling replacement preserves progress');
    pageB.removeListener('dialog',dismiss);
    pageB.on('dialog',dialog=>dialog.accept());
    await pageB.setInputFiles('#caseImport',smaller);
    await pageB.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Case log restored'));
    assert.match(await pageB.locator('#logSummary').innerText(),/1 of 7 facts found/);
    assert.equal(await pageB.locator('#stage2').isVisible(),false);
    assert.equal(await pageB.locator('#caseConclusionCard').isVisible(),false);
    assert.ok(sourceLog,'source context exported a real log');
    await contextB.close();

    // Durable failure regression: reject only the case-log write, then import
    // the completed case over a one-question case. UI and storage must stay put.
    const contextC=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const pageC=await contextC.newPage();
    await pageC.goto(base+'/powerforge/case.html');
    await pageC.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    await pageC.click('#caseSuggest');
    await pageC.click('#caseAsk');
    await pageC.waitForFunction(()=>document.querySelector('#logSummary').textContent.includes('in 1 questions'));
    const beforeFailed=await pageC.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1'));
    assert.ok(beforeFailed&&JSON.parse(beforeFailed).found.length===4);
    await pageC.evaluate(key=>{
     window.__origSetItem=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('QuotaExceededError','QuotaExceededError');return window.__origSetItem.call(this,k,v);};
    },'kiroween.powerforge.case.v1');
    pageC.once('dialog',dialog=>dialog.accept());
    await pageC.setInputFiles('#caseImport',transfer);
    await pageC.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Import failed'));
    assert.equal(await pageC.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1')),beforeFailed,'failed import leaves the saved case intact');
    assert.match(await pageC.locator('#logSummary').innerText(),/4 of 7 facts found in 1 questions/,'failed import leaves the current UI intact');
    assert.equal(await pageC.evaluate(()=>localStorage.getItem('kiroween.powerforge.caseEffect.v1')),null,'failed import never sets the Forge Tales effect');
    await pageC.evaluate(()=>{Storage.prototype.setItem=window.__origSetItem;delete window.__origSetItem;});
    await pageC.reload();
    await pageC.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    assert.match(await pageC.locator('#logSummary').innerText(),/4 of 7 facts found in 1 questions/,'reload keeps the prior case');
    await contextC.close();

    // Worker reply race: delay a genuine SQLite results message across a
    // successful restore. The stale result must not overwrite restored state,
    // while queries issued after the restore boundary must still apply.
    const emptyBackup=path.join(artifacts,'case-backup-empty.json');
    fs.writeFileSync(emptyBackup,JSON.stringify({schema:'powerforge-case-backup-v1',version:1,log:{schema:'powerforge-case-v2',found:[],queries:0,solved:false,culprit:false}}));
    const contextD=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const pageD=await contextD.newPage();
    await pageD.addInitScript(()=>{
     const RealWorker=window.Worker;
     window.__delayResults=false;
     window.Worker=class extends RealWorker{
      constructor(...args){
       super(...args);
       let handler=null;
       Object.defineProperty(this,'onmessage',{configurable:true,get:()=>handler,set:fn=>{handler=fn;}});
       this.addEventListener('message',event=>{
        if(window.__delayResults&&event.data&&event.data.type==='results')setTimeout(()=>{try{handler?.call(this,event);}catch{}},1500);
        else handler?.call(this,event);
       });
      }
     };
    });
    await pageD.goto(base+'/powerforge/case.html');
    await pageD.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    await pageD.evaluate(()=>{window.__delayResults=true;});
    await pageD.click('#caseSuggest');
    await pageD.click('#caseAsk');
    await pageD.setInputFiles('#caseImport',emptyBackup);
    await pageD.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Case log restored'));
    assert.match(await pageD.locator('#logSummary').innerText(),/0 of 7 facts found in 0 questions/);
    await pageD.waitForTimeout(1800);
    assert.match(await pageD.locator('#logSummary').innerText(),/0 of 7 facts found in 0 questions/,'stale pre-restore result is ignored');
    assert.equal(await pageD.evaluate(()=>JSON.parse(localStorage.getItem('kiroween.powerforge.case.v1')).found.length),0);
    await pageD.evaluate(()=>{window.__delayResults=false;});
    await pageD.click('#caseSuggest');
    await pageD.click('#caseAsk');
    await pageD.waitForFunction(()=>document.querySelector('#logSummary').textContent.includes('in 1 questions'));
    assert.match(await pageD.locator('#logSummary').innerText(),/4 of 7 facts/,'new queries after the restore boundary still apply');
    await pageD.evaluate(()=>{window.__delayResults=true;});
    await pageD.click('#caseSuggest');
    await pageD.click('#caseAsk');
    await pageD.setInputFiles('#caseImport',invalid);
    await pageD.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Import rejected'));
    await pageD.waitForTimeout(1800);
    assert.match(await pageD.locator('#logSummary').innerText(),/in 2 questions/,'rejected import leaves pending results alone');
    await contextD.close();

    // Clear log transaction: cancel, write failure, then a successful clear
    // with a delayed pre-clear query that must not repopulate the case.
    const contextE=await browser.newContext({viewport:{width:390,height:960},acceptDownloads:true});
    const pageE=await contextE.newPage();
    await pageE.addInitScript(()=>{
     const RealWorker=window.Worker;
     window.__delayResults=false;
     window.Worker=class extends RealWorker{
      constructor(...args){
       super(...args);
       let handler=null;
       Object.defineProperty(this,'onmessage',{configurable:true,get:()=>handler,set:fn=>{handler=fn;}});
       this.addEventListener('message',event=>{
        if(window.__delayResults&&event.data&&event.data.type==='results')setTimeout(()=>{try{handler?.call(this,event);}catch{}},1500);
        else handler?.call(this,event);
       });
      }
     };
    });
    await pageE.goto(base+'/powerforge/case.html');
    await pageE.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    await pageE.click('#caseSuggest');
    await pageE.click('#caseAsk');
    await pageE.waitForFunction(()=>document.querySelector('#logSummary').textContent.includes('in 1 questions'));
    const beforeClear=await pageE.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1'));
    pageE.once('dialog',dialog=>dialog.dismiss());
    await pageE.click('#logReset');
    assert.match(await pageE.locator('#logSummary').innerText(),/4 of 7 facts found in 1 questions/,'cancel keeps the UI');
    assert.equal(await pageE.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1')),beforeClear,'cancel keeps storage');
    await pageE.evaluate(key=>{
     window.__origSetItem=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('QuotaExceededError','QuotaExceededError');return window.__origSetItem.call(this,k,v);};
    },'kiroween.powerforge.case.v1');
    pageE.once('dialog',dialog=>dialog.accept());
    await pageE.click('#logReset');
    await pageE.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Clear failed'));
    assert.match(await pageE.locator('#logSummary').innerText(),/4 of 7 facts found in 1 questions/,'failed clear keeps the UI');
    assert.equal(await pageE.evaluate(()=>localStorage.getItem('kiroween.powerforge.case.v1')),beforeClear,'failed clear keeps storage');
    await pageE.evaluate(()=>{Storage.prototype.setItem=window.__origSetItem;delete window.__origSetItem;});
    await pageE.evaluate(()=>{window.__delayResults=true;});
    await pageE.click('#caseSuggest');
    await pageE.click('#caseAsk');
    pageE.once('dialog',dialog=>dialog.accept());
    await pageE.click('#logReset');
    await pageE.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('Case log cleared'));
    assert.match(await pageE.locator('#logSummary').innerText(),/0 of 7 facts found in 0 questions/);
    assert.equal(await pageE.evaluate(()=>JSON.parse(localStorage.getItem('kiroween.powerforge.case.v1')).found.length),0);
    assert.equal(await pageE.evaluate(()=>localStorage.getItem('kiroween.powerforge.caseEffect.v1')),null,'clear does not touch Forge Tales');
    await pageE.waitForTimeout(1800);
    assert.match(await pageE.locator('#logSummary').innerText(),/0 of 7 facts found in 0 questions/,'a pre-clear query cannot repopulate the case');
    await pageE.reload();
    await pageE.waitForFunction(()=>document.querySelector('#caseAsk').disabled===false);
    assert.match(await pageE.locator('#logSummary').innerText(),/0 of 7 facts found in 0 questions/,'the cleared case stays cleared after reload');
    await contextE.close();
   }finally{
    await browser.close();
   }
  }
  console.log(JSON.stringify({status:'PASS',base,artifacts},null,2));
 }finally{
  if(server)server.kill();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});