import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyTalosReceipt} from '../powerforge/talos-archive.js';
import {citationSensitivity} from '../powerforge/talos-sensitivity.js';
import {buildBellInquest,bellInquestReceipt} from '../powerforge/bell-inquest.js';

// Windows checkouts may use CRLF; normalize before comparing file text.
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const SAMPLE='powerforge/samples/talos-bell-inquest-sample.json';
const sampleText=read(SAMPLE);
const fixtureText=read('tests/fixtures/talos-receipt.json');
const html=read('powerforge/tales.html');

test('the bundled sample is the canonical verified Bell Inquest fixture',()=>{
 assert.equal(sampleText,fixtureText,'sample is a copy of tests/fixtures/talos-receipt.json');
 const sample=JSON.parse(sampleText);
 const regenerated=bellInquestReceipt(buildBellInquest({record:sample.inputs.baseline,effect:sample.inputs.withEvidence.evidence,guardIndex:sample.evidence.actionIndex}));
 assert.deepEqual(regenerated,sample,'the sample is exactly what the Bell Inquest computes');
 const verified=verifyTalosReceipt(sampleText);
 assert.equal(verified.ok,true,verified.error);
 assert.deepEqual(citationSensitivity(sampleText),citationSensitivity(fixtureText),'same sensitivity computation as an import');
});

test('the archive exposes an accessible sample control and the journey card links to it',()=>{
 assert.match(html,/<div class="talos-sample" id="talosSample">/);
 assert.match(html,/<button class="btn secondary" id="talosSampleOpen" type="button" aria-describedby="talosHelp">Open the verified sample receipt<\/button>/);
 const card=html.slice(html.indexOf('id="evidenceJourney"'),html.indexOf('</aside>',html.indexOf('id="evidenceJourney"')));
 assert.ok(card.includes('href="tales.html#talosSample"'),'relative deep link from the evidence-journey card');
 assert.ok(card.includes('href="#talosArchive"'),'existing upload link preserved');
 assert.ok(card.includes('href="case.html#caseStart"'),'full case path preserved');
 assert.ok(html.includes('id="talosFile" type="file"'),'manual upload preserved');
 assert.ok(html.indexOf('id="talosSample"')<html.indexOf('id="talosFile"'));
 assert.ok(!/href="\/|href="https?:[^"]*talosSample/.test(html),'deep link stays relative to the Pages project base');
 const css=read('powerforge/tales.css');
 assert.ok(css.includes('.talos-scroll-cue{display:none'));
 assert.match(css,/@media\(max-width:560px\)\{\.talos-scroll-cue\{display:block\}/);
});

test('the offline cache carries the sample and the current cache key',()=>{
 const sw=read('service-worker.js');
 assert.ok(sw.includes('const CACHE="powerforge-talos-workbench-v1"'));
 assert.ok(sw.includes('"'+SAMPLE+'"'));
});

/* Minimal DOM double for the real archive UI module. */
function harness({hash='',fetchImpl}={}){
 const els=new Map(),docHandlers={},fetches=[],storeCalls=[];
 const make=(hidden=false)=>{const handlers={},attrs={};return {hidden,textContent:'',value:'',_html:'',handlers,attrs,
  get innerHTML(){return this._html;},
  set innerHTML(v){this._html=v;if(this===els.get('talosResult')){els.set('talosSensitivityRun',make());els.set('talosSensitivity',make(true));els.delete('talosSensitivityReport');}if(this===els.get('talosSensitivity')&&v.includes('id="talosSensitivityReport"'))els.set('talosSensitivityReport',make());},
  replaceChildren(){this._html='';this.textContent='';},addEventListener(t,f){handlers[t]=f;},setAttribute(k,v){attrs[k]=String(v);}};};
 for(const id of ['talosFile','talosStatus','talosResult','talosSampleOpen'])els.set(id,make());
 const store=new Map([['kiroween.powerforge.case.v1','{"sentinel":"case"}'],['kiroween.powerforge.caseEffect.v1','{"sentinel":"effect"}'],['kiroween.powerforge.tale.v1','{"sentinel":"tale"}']]);
 globalThis.localStorage={getItem:k=>(storeCalls.push(['get',k]),store.get(k)??null),setItem:(k,v)=>{storeCalls.push(['set',k]);store.set(k,v);},removeItem:k=>{storeCalls.push(['remove',k]);store.delete(k);},clear:()=>{storeCalls.push(['clear']);store.clear();}};
 globalThis.location={hash,pathname:'/powerforge-kiroween/powerforge/tales.html',search:''};
 globalThis.document={getElementById:id=>els.get(id)||null,addEventListener:(t,f)=>{docHandlers[t]=f;},createElement:()=>({click(){}})};
 globalThis.fetch=async url=>{fetches.push(String(url));return fetchImpl?fetchImpl(url):{ok:true,status:200,text:async()=>sampleText};};
 const flush=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));};
 const upload=async body=>{await els.get('talosFile').handlers.change({target:{files:[{size:body.length,text:async()=>body}],value:'x'}});await flush();};
 const status=()=>els.get('talosStatus').textContent,result=()=>els.get('talosResult').innerHTML;
 return {els,docHandlers,fetches,store,storeCalls,flush,upload,status,result};
}
function cleanup(){for(const key of ['document','location','fetch','localStorage'])delete globalThis[key];}
const FIGURES=['shield 11, health 108 / 108','shield 0, health 107 / 108','shield 3, health 88 / 108','shield 0, health 79 / 108'];

test('the deep link opens the verified sample with computed figures and leaves stores untouched',async()=>{
 const h=harness({hash:'#talosSample'});
 const before=[...h.store];
 await import('../powerforge/talos-archive-ui.js?sample-deep-link');
 await h.flush();
 assert.equal(h.fetches.length,1);
 assert.ok(h.fetches[0].endsWith('/powerforge/samples/talos-bell-inquest-sample.json'),h.fetches[0]);
 assert.equal(h.status(),'Sample receipt reproduces this simulation.');
 for(const token of ['Sample receipt.','Computed result','Recorded Guard, turn 1:','without the conclusion or with any one citation removed','Hypothetical Strike, then Guard, turn 2:','talos-scroll-cue','role="region"','tabindex="0"','EV-05','EV-06','EV-07',...FIGURES])assert.ok(h.result().includes(token),token);
 h.els.get('talosSensitivityRun').handlers.click();
 assert.ok(h.els.get('talosSensitivity').innerHTML.includes('Rejected: Case evidence must cite EV-05, EV-06 and EV-07.'),'sensitivity runs on the sample like an import');
 assert.deepEqual([...h.store],before);
 assert.deepEqual(h.storeCalls,[],'no storage access at all');
 cleanup();
});

test('sample and user file interact: each new source replaces the last and rejections clear',async()=>{
 const h=harness();
 await import('../powerforge/talos-archive-ui.js?sample-interaction');
 await h.flush();
 assert.equal(h.fetches.length,0,'no sample without an explicit request');
 assert.equal(h.result(),'');
 h.els.get('talosSampleOpen').handlers.click();
 await h.flush();
 assert.equal(h.status(),'Sample receipt reproduces this simulation.');
 const bad=JSON.parse(fixtureText);bad.outcomes.withEvidence.shield=99;
 await h.upload(JSON.stringify(bad));
 assert.match(h.status(),/^Rejected: /);
 assert.equal(h.result(),'','a rejected file clears the sample result');
 await h.upload(fixtureText);
 assert.equal(h.status(),'Reproduces this simulation.');
 assert.ok(!h.result().includes('Sample receipt.'),'an uploaded file is not labelled as the sample');
 for(const figure of FIGURES)assert.ok(h.result().includes(figure),figure);
 // Journey-card link on the same page re-opens the sample even if the hash is unchanged.
 h.docHandlers.click({target:{closest:()=>({hash:'#talosSample',pathname:'/powerforge-kiroween/powerforge/tales.html',search:''})}});
 await h.flush();
 assert.equal(h.status(),'Sample receipt reproduces this simulation.');
 h.docHandlers.click({target:{closest:()=>({hash:'#talosArchive',pathname:'/powerforge-kiroween/powerforge/tales.html',search:''})}});
 h.docHandlers.click({target:{closest:()=>null}});
 await h.flush();
 assert.equal(h.fetches.length,2,'other links do not load the sample');
 assert.deepEqual(h.storeCalls,[]);
 cleanup();
});

test('a slow sample cannot overwrite a newer uploaded file',async()=>{
 let release;
 const h=harness({fetchImpl:()=>new Promise(r=>{release=()=>r({ok:true,status:200,text:async()=>sampleText});})});
 await import('../powerforge/talos-archive-ui.js?sample-race');
 h.els.get('talosSampleOpen').handlers.click();
 await h.flush();
 assert.equal(h.status(),'Loading the verified sample receipt\u2026');
 await h.upload(fixtureText);
 release();
 await h.flush();
 assert.equal(h.status(),'Reproduces this simulation.');
 assert.ok(!h.result().includes('Sample receipt.'));
 cleanup();
});

test('sample load failures give a useful status and no result',async()=>{
 let mode='404';
 const h=harness({fetchImpl:async()=>{if(mode==='404')return {ok:false,status:404,text:async()=>''};if(mode==='offline')throw new TypeError('Failed to fetch');return {ok:true,status:200,text:async()=>'{"schema":"other"}'};}});
 await import('../powerforge/talos-archive-ui.js?sample-errors');
 h.els.get('talosSampleOpen').handlers.click();await h.flush();
 assert.equal(h.status(),'Sample unavailable: the sample receipt could not be loaded (HTTP 404). You can still choose a receipt file.');
 assert.equal(h.result(),'');
 mode='offline';
 h.els.get('talosSampleOpen').handlers.click();await h.flush();
 assert.match(h.status(),/^Sample unavailable: .*Failed to fetch.*choose a receipt file\.$/);
 mode='wrong';
 h.els.get('talosSampleOpen').handlers.click();await h.flush();
 assert.equal(h.status(),'Sample rejected: Unknown receipt schema. Use a Bell Inquest JSON receipt.');
 assert.equal(h.result(),'');
 assert.deepEqual(h.storeCalls,[]);
 cleanup();
});

test('docs record the sample and deep link',()=>{
 assert.ok(read('README.md').includes('tales.html#talosSample'));
 assert.equal(read('README.md'),read('powerforge/README.md'));
 assert.ok(read('docs/KIRO_USAGE.md').includes('verified sample receipt'));
 assert.ok(read('.kiro/specs/powerforge/talos-sample.md').includes('talosSample'));
});
