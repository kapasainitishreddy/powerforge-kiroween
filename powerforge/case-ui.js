import {EVIDENCE,QUERIES,emptyLog,loadLog,recordQueryResult,accuse,suggestQuestion,sceneUnlocked,secondSceneUnlocked,timeline,citeEvidence,crossExamine,serializeCaseBackup,parseCaseBackup,CASE_BACKUP_MAX,reconstructionState,checkReconstruction} from './case-model.js';
import {caseConclusion,CASE_EFFECT_KEY} from './case-effect.js';
import {caseReport,CASE_REPORT_FILENAME} from './case-report.js';
import {escapeHtml,download} from '../shared/common.js';const $=id=>document.getElementById(id),KEY='kiroween.powerforge.case.v1';
let log=(()=>{try{return loadLog(localStorage.getItem(KEY));}catch{return emptyLog();}})(),worker=null,querySeq=0,restoreBoundary=0;
const options={place:[...new Set(EVIDENCE.map(e=>e.place))],witness:[...new Set(EVIDENCE.map(e=>e.witness))],hour:[...new Set(EVIDENCE.map(e=>e.hour))].sort((a,b)=>a-b)};
function storeLog(value){
 const text=JSON.stringify(value);
 let previous=null;
 try{previous=localStorage.getItem(KEY);}catch{return false;}
 try{
  localStorage.setItem(KEY,text);
  if(localStorage.getItem(KEY)===text)return true;
 }catch{}
 // Best-effort rollback so a failed import cannot replace the saved case.
 try{if(previous===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,previous);}catch{}
 return false;
}
function save(){if(!storeLog(log))$('caseStatus').textContent='Could not save the log in this browser.';}
function fillValues(){const q=QUERIES[$('caseQuery').value];$('caseParamLabel').textContent=q.param==='hour'?'Hour':q.param==='place'?'Place':'Witness';$('caseValue').replaceChildren(...options[q.param].map(v=>{const o=document.createElement('option');o.value=v;o.textContent=q.param==='hour'?v+':00':v;return o;}));}
function updateAccusationFeedback(){
 const val1=$('acc1').value.trim().toUpperCase(),val2=$('acc2').value.trim().toUpperCase(),val3=$('acc3').value.trim().toUpperCase();
 const filled=[val1,val2,val3].filter(v=>v.length>0);const unique=new Set(filled).size;
 let feedback='';if(filled.length>0)feedback+=`${filled.length} ID${filled.length!==1?'s':''} entered`;if(unique<filled.length)feedback+=' (duplicates detected)';$('accuseFeedback').textContent=feedback;}
function updateCulpritFeedback(){
 const val1=$('cul1').value.trim().toUpperCase(),val2=$('cul2').value.trim().toUpperCase(),val3=$('cul3').value.trim().toUpperCase();
 const filled=[val1,val2,val3].filter(v=>v.length>0);const unique=new Set(filled).size;
 let feedback='';if(filled.length>0)feedback+=`${filled.length} ID${filled.length!==1?'s':''} entered`;if(unique<filled.length)feedback+=' (duplicates detected)';$('culpritFeedback').textContent=feedback;}
function renderTimeline(){
 const svg=$('timeline'),data=timeline(log.found),NS='http://www.w3.org/2000/svg';svg.replaceChildren();$('timelineFig').hidden=!data.length;
 const hours=[11,12],mk=(t,a,txt)=>{const n=document.createElementNS(NS,t);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(txt!==undefined)n.textContent=txt;return n;};
 svg.append(mk('line',{x1:40,y1:200,x2:580,y2:200,stroke:'#8fa0a8','stroke-width':1}));
 hours.forEach((h,i)=>{const x=80+i*260,ids=(data.find(d=>d.hour===h)||{ids:[]}).ids;svg.append(mk('text',{x:x+80,y:222,'text-anchor':'middle',fill:'#c8d3d8','font-size':13},h+':00'));
  ids.forEach((id,j)=>{const y=170-j*26;svg.append(mk('rect',{x,y,width:160,height:22,rx:4,fill:'#2a4a52',stroke:'#adcfc2'}));svg.append(mk('text',{x:x+80,y:y+15,'text-anchor':'middle',fill:'#f6f1ed','font-size':12},id));});});
}
function citeRow(id){
 const stage=sceneUnlocked(log)?2:1;
 const fields=stage===2?['cul1','cul2','cul3']:['acc1','acc2','acc3'];
 const result=citeEvidence(log,id,fields.map(field=>$(field).value));
 if(result.ok){$(fields[result.index]).value=result.slots[result.index];if(stage===2)updateCulpritFeedback();else updateAccusationFeedback();}
 $('citeStatus').textContent=result.message;
}
function renderCrossOptions(){
 const a=$('crossA'),b=$('crossB'),previousA=a.value,previousB=b.value;
 const placeholder=log.found.length?'<option value="">Choose…</option>':'<option value="">No discovered statements</option>';
 const options=log.found.map(id=>`<option value="${id}">${id}</option>`).join('');
 a.innerHTML=placeholder+options;b.innerHTML=placeholder+options;
 if(log.found.includes(previousA))a.value=previousA;
 if(log.found.includes(previousB))b.value=previousB;
 $('crossCompare').disabled=log.found.length<2;
}
function renderCross(){
 const result=crossExamine(log,$('crossA').value,$('crossB').value);
 if(!result.ok){$('crossStatus').textContent=result.error;$('crossResult').replaceChildren();return;}
 $('crossStatus').textContent='Comparison ready.';
 const card=(label,e)=>`<article class="cross-card"><h4>${label} · ${e.id}</h4><p><strong>${escapeHtml(e.witness)}</strong> · ${escapeHtml(e.place)} · ${e.hour}:00</p><blockquote>“${escapeHtml(e.claim)}”</blockquote><p>${e.signed?'Signed':'Unsigned'} statement</p></article>`;
 $('crossResult').innerHTML=`<div class="cross-grid">${card('First',result.first)}${card('Second',result.second)}</div><p class="cross-relationship">${escapeHtml(result.relationship)}</p>`;
}
function renderReconstructions(){
 const states=reconstructionState(log);
 $('reconstructList').innerHTML=states.map((s,index)=>{
  if(!s.unlocked)return `<article class="recon-card locked"><h4>Reconstruction ${index+1}</h4><p>${escapeHtml(s.message)}</p></article>`;
  const row=(label,e)=>`<p><strong>${label}: ${escapeHtml(e.witness)} (${e.id})</strong> · ${e.hour}:00 · ${e.signed?'signed':'unsigned'}<br>“${escapeHtml(e.claim)}”</p>`;
  return `<article class="recon-card"><h4>Reconstruction ${index+1}</h4>${row('First',s.first)}${row('Second',s.second)}<fieldset><legend>${escapeHtml(s.question)}</legend><label><input type="radio" name="recon-${s.id}" value="first"> ${s.first.id} was earlier</label><label><input type="radio" name="recon-${s.id}" value="second"> ${s.second.id} was earlier</label><label><input type="radio" name="recon-${s.id}" value="undetermined"> The order cannot be established</label></fieldset><button class="btn secondary" type="button" data-recon="${s.id}">Check answer</button><p class="form-feedback" id="recon-status-${s.id}" role="status" aria-live="polite"></p></article>`;
 }).join('');
}
function renderLog(){
 const stage1done=sceneUnlocked(log),stage2done=secondSceneUnlocked(log);
 $('crossResult').replaceChildren();$('crossStatus').textContent='';
 $('logSummary').textContent=log.found.length+' of '+EVIDENCE.length+' facts found in '+log.queries+' questions.'+(log.solved?' Case solved.':'');
 $('logList').replaceChildren(...log.found.map(id=>{
  const e=EVIDENCE.find(x=>x.id===id),li=document.createElement('li'),text=document.createElement('span'),button=document.createElement('button');
  li.className='cite-row';
  li.setAttribute('aria-label',`Evidence ${id}: ${e.witness} at ${e.place}, ${e.hour}:00`);
  text.textContent=id+' · '+e.witness+' at '+e.place+', '+e.hour+':00: '+e.claim+(e.signed?'':' (unsigned)');
  button.type='button';button.className='btn ghost cite-btn';button.dataset.cite=id;button.textContent='Cite';
  button.setAttribute('aria-label',`Cite ${id} in stage ${stage1done?2:1}`);
  button.addEventListener('click',()=>citeRow(id));
  li.append(text,button);return li;
 }));
 const stageOne=$('stageOneStatus');stageOne.textContent=stage1done?'✓ Stage 1 solved. See your discovery below.':'Stage 1: Find three facts that solve the case.';stageOne.className='stage-status '+(stage1done?'complete':'pending');
 const stageTwo=$('stageTwoStatus');stageTwo.textContent=stage2done?'✓ Stage 2 solved. The case is complete.':'Cite three discovered facts that point at one person, then name them.';stageTwo.className='stage-status '+(stage2done?'complete':'pending');
 $('caseScene').hidden=!stage1done;$('stage2').hidden=!stage1done;$('caseScene2').hidden=!stage2done;
 $('citeStatus').textContent='';
 const effect=caseConclusion(log);$('caseConclusionCard').hidden=!effect;
 if(effect)$('caseConclusionText').textContent=effect.conclusion+' '+effect.evidenceIds.join(', ')+' · '+effect.mechanic;
 renderTimeline();
 renderCrossOptions();
 renderReconstructions();
}
for(const [k,q] of Object.entries(QUERIES)){const o=document.createElement('option');o.value=k;o.textContent=q.label;$('caseQuery').append(o);}
$('caseQuery').onchange=fillValues;fillValues();renderLog();
try{worker=new Worker(new URL('./case-worker.js',import.meta.url),{type:'module'});}catch{$('caseStatus').textContent='The local worker could not start.';}
if(worker){
 worker.onerror=()=>{$('caseStatus').textContent='The local worker could not start. Check that local WebAssembly files are available.';};
 worker.onmessage=({data})=>{
  if(data.type==='ready'){$('caseAsk').disabled=false;$('caseStatus').textContent='Case file loaded locally.';}
  if(data.type==='results'){
   if(Number.isInteger(data.id)&&data.id<=restoreBoundary)return;
   log=recordQueryResult(log,data.rows);save();renderLog();
   $('caseResults').innerHTML=data.rows.length?'<table><thead><tr>'+Object.keys(data.rows[0]).map(k=>'<th>'+escapeHtml(k)+'</th>').join('')+'</tr></thead><tbody>'+data.rows.map(r=>'<tr>'+Object.values(r).map(v=>'<td>'+escapeHtml(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>No matching statements.</p>';
   $('caseSql').textContent=data.sql+'\n\nBound parameters: '+JSON.stringify(data.params);$('caseShow').hidden=false;
   $('caseStatus').textContent=data.rows.length+' statement(s) found.';
  }
  if(data.type==='error')$('caseStatus').textContent='Error: '+data.message;
 };
 worker.postMessage({type:'init'});
}
$('caseSuggest').onclick=()=>{const s=suggestQuestion(log);if(!s){$('caseStatus').textContent='Every fact is already in your log.';return;}$('caseQuery').value=s.name;fillValues();$('caseValue').value=String(s.value);$('caseStatus').textContent='Try "'+s.label+'" with '+(s.name==='byHour'?s.value+':00':s.value)+'. It should turn up '+s.gain+' new fact'+(s.gain===1?'':'s')+'. Press Ask.';};
$('caseForm').onsubmit=e=>{e.preventDefault();const id=++querySeq;worker?.postMessage({type:'query',id,name:$('caseQuery').value,value:$('caseValue').value});};
$('accuseForm').onsubmit=e=>{e.preventDefault();const r=accuse(log,[$('acc1').value,$('acc2').value,$('acc3').value]);if(r.ok){log=r.log;save();renderLog();$('accuseStatus').textContent='The case holds. ✓';}else $('accuseStatus').textContent=r.error;};
$('culpritForm').onsubmit=e=>{e.preventDefault();const r=accuse(log,[$('cul1').value,$('cul2').value,$('cul3').value],2);if(r.ok){log=r.log;save();renderLog();$('culpritStatus').textContent='Warden Pell. The case holds. ✓';}else $('culpritStatus').textContent=r.error;};
$('logReset').onclick=()=>{
 const hasProgress=log.found.length>0||log.queries>0||log.solved||log.culprit;
 if(hasProgress&&!confirm('Clear this case log? Export a backup first if you want to keep it.'))return;
 const fresh=emptyLog();
 if(!storeLog(fresh)){
  $('backupStatus').textContent='Clear failed: this browser could not save the empty case. Your case is unchanged.';
  return;
 }
 restoreBoundary=querySeq;
 log=fresh;renderLog();
 $('accuseStatus').textContent='';$('culpritStatus').textContent='';$('caseResults').replaceChildren();$('caseShow').hidden=true;$('caseConclusionStatus').textContent='';
 $('backupStatus').textContent='Case log cleared.';
};
$('acc1').oninput=updateAccusationFeedback;$('acc2').oninput=updateAccusationFeedback;$('acc3').oninput=updateAccusationFeedback;
$('cul1').oninput=updateCulpritFeedback;$('cul2').oninput=updateCulpritFeedback;$('cul3').oninput=updateCulpritFeedback;
$('caseUseConclusion').onclick=()=>{
 const effect=caseConclusion(log);
 if(!effect){$('caseConclusionStatus').textContent='Solve both case questions before carrying the conclusion into a fight.';return;}
 try{localStorage.setItem(CASE_EFFECT_KEY,JSON.stringify(effect));$('caseConclusionStatus').textContent='Conclusion saved. In Forge Tales, the Mirror Warden setup will offer the validated first-Guard ward.';}
 catch{$('caseConclusionStatus').textContent='Could not save the conclusion in this browser.';}
};
$('caseExport').onclick=()=>{
 try{download('powerforge-case-backup.json',serializeCaseBackup(log));$('backupStatus').textContent='Case log exported. It contains only this case log, not the Forge Tales conclusion.';}
 catch(error){$('backupStatus').textContent='Export failed: '+error.message;}
};
$('caseReport').onclick=()=>{
 const report=caseReport(log);
 if(!report.ok){$('backupStatus').textContent=report.message;return;}
 download(CASE_REPORT_FILENAME,report.text,'text/plain');
 $('backupStatus').textContent=`Case report downloaded: ${report.count} discovered fact(s), ${report.queries} question(s).`;
};
$('caseImport').addEventListener('change',async event=>{
 const file=event.target.files[0];
 if(!file)return;
 try{
  if(file.size>CASE_BACKUP_MAX)throw new Error('Case backup is larger than 4 KB.');
  const imported=parseCaseBackup(await file.text());
  const hasProgress=log.found.length>0||log.queries>0||log.solved||log.culprit;
  if(hasProgress&&!confirm('Replace the current case log in this browser? Export a backup first if you want to keep it.')){
   $('backupStatus').textContent='Import cancelled. Your current case log is unchanged.';
   return;
  }
  if(!storeLog(imported)){
   $('backupStatus').textContent='Import failed: this browser could not save the restored case. Your current case log is unchanged.';
   return;
  }
  restoreBoundary=querySeq;
  log=imported;renderLog();
  $('caseResults').replaceChildren();$('caseShow').hidden=true;$('accuseStatus').textContent='';$('culpritStatus').textContent='';
  $('backupStatus').textContent=`Case log restored: ${log.found.length} fact(s), ${log.queries} question(s).`;
 }catch(error){
  $('backupStatus').textContent='Import rejected: '+error.message+' Your current case log is unchanged.';
 }finally{
  event.target.value='';
 }
});
$('crossCompare').onclick=renderCross;
$('reconstructList').addEventListener('click',event=>{
 const button=event.target.closest('button[data-recon]');
 if(!button)return;
 const id=button.dataset.recon;
 const choice=document.querySelector(`input[name="recon-${id}"]:checked`)?.value;
 const result=checkReconstruction(log,id,choice);
 const status=$(`recon-status-${id}`);
 if(status)status.textContent=result.ok?result.message:result.error;
});