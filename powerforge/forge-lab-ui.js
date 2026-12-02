import {forms} from './model.js';
import {POLICIES} from './forge-lab-model.js';
import {escapeHtml,download} from '../shared/common.js';
const $=id=>document.getElementById(id),controls=['queryLab','exampleLab','exportLab','runChallenge'];
let worker=null,timer=null,ready=false,resultData=null,resultPage=0,inspectRequest=0;
const name=id=>forms.find(f=>f.id===id)?.name||id;
for(const id of ['chFormA','chFormB'])$(id).innerHTML=forms.map(f=>`<option value="${f.id}">${f.symbol} ${f.name}</option>`).join('');
$('#chFormA').value='created';$('#chFormB').value='revenant';
for(const [id,label] of Object.entries(POLICIES))$('#chPolicy').insertAdjacentHTML('beforeend',`<option value="${id}">${label}</option>`);
function status(text){$('labStatus').textContent=text;}
function enable(value){ready=value;for(const id of controls)$(id).disabled=!value;}
function clearEvidence(){inspectRequest++;$('labEvidence').hidden=true;$('labEvidence').removeAttribute('aria-busy');}
function stop(message){worker?.terminate();worker=null;clearTimeout(timer);resultData=null;resultPage=0;enable(false);$('buildLab').disabled=false;$('cancelLab').disabled=true;$('labResults').replaceChildren();clearEvidence();$('labResultCount').textContent='No complete matrix loaded.';$('labSql').textContent='Build the complete matrix, then apply filters.';$('challengeResult').replaceChildren();$('challengeLimits').textContent='';$('challengeStatus').textContent='Build the complete matrix first. The challenge uses only verified experiments.';status(message);}
function filters(){return {foe:$('labFoe').value,arena:$('labArena').value,result:$('labResult').value,policy:$('labPolicy').value,minHp:Number($('labHp').value),noAction:$('labNoAction').value};}
function query(){if(ready&&$('labFilters').reportValidity()){status('Querying local SQLite...');worker.postMessage({type:'query',filters:filters()});}}
function renderResults(){const data=resultData;
   clearEvidence();
   $('labResultCount').textContent=data.total?data.total+' matching experiments. Showing '+Math.min(10,data.rows.length-resultPage*10)+' on page '+(resultPage+1)+' of '+Math.ceil(data.rows.length/10)+', ordered by highest health, fewest moves, then stable ID.':'No matches in these configurations and fixed policies. Try fewer filters; this does not prove a strategy impossible.';
   $('labResults').innerHTML=data.rows.length?'<div class="lab-table-wrap"><table><thead><tr><th>Ordered souls / policy</th><th>Conditions</th><th>Result</th><th>Verify and use</th></tr></thead><tbody>'+data.rows.slice(resultPage*10,resultPage*10+10).map(r=>'<tr><td>'+escapeHtml(name(r.formA))+' + '+escapeHtml(name(r.formB))+'<small>'+escapeHtml(POLICIES[r.policy])+'</small></td><td>'+escapeHtml(r.foe)+'<small>'+escapeHtml(r.arena)+'</small></td><td>'+escapeHtml(r.result)+'<small>'+r.hp+' HP · '+r.turns+' moves</small></td><td><button class="btn secondary" data-id="'+escapeHtml(r.id)+'" data-intent="download">Download replay</button><button class="btn ghost" data-id="'+escapeHtml(r.id)+'" data-intent="open">Open in encounter</button><button class="btn ghost" data-id="'+escapeHtml(r.id)+'" data-intent="inspect">Inspect replay evidence</button></td></tr>').join('')+'</tbody></table></div>':'';
   if(data.rows.length){$('labResults').insertAdjacentHTML('beforeend','<div class="row" style="margin-top:16px"><button class="btn secondary" data-page="previous" '+(resultPage===0?'disabled':'')+'>Previous 10</button><button class="btn secondary" data-page="next" '+((resultPage+1)*10>=data.rows.length?'disabled':'')+'>Next 10</button></div>');}
}
function showEvidenceLoading(){
 const panel=$('labEvidence');panel.hidden=false;panel.setAttribute('aria-busy','true');
 const status=$('labEvidenceStatus');status.className='evidence-status';status.textContent='Reading the stored summary and ordered actions from SQLite...';
 $('labEvidenceBody').replaceChildren();
 panel.focus({preventScroll:true});panel.scrollIntoView({block:'center',behavior:'instant'});
}
function renderEvidence(data){
 const panel=$('labEvidence');panel.hidden=false;panel.removeAttribute('aria-busy');
 const status=$('labEvidenceStatus');status.className='evidence-status '+(data.verified?'good':'bad');
 status.textContent=data.verified?'Verified: the SQLite summary and ordered trace match the simulator replay.':'Mismatch: '+(data.mismatch||'stored evidence does not match the simulator replay.');
 const show=value=>value===null||value===undefined?'—':value,rows=[['Experiment ID',data.stored?.id,data.reproduced?.id],['Turns',data.stored?.turns,data.reproduced?.turns],['Outcome',data.stored?.result,data.reproduced?.result]],detail=data.traceDetail;
 if(detail)rows.push(['Trace step '+detail.step+' ('+detail.action+')',detail.stored?detail.stored.hp+' HP · '+detail.stored.energy+' energy · enemy '+detail.stored.enemyHp+' HP':'no stored row',detail.reproduced?detail.reproduced.hp+' HP · '+detail.reproduced.energy+' energy · enemy '+detail.reproduced.enemyHp+' HP':'not reproduced']);
 $('labEvidenceBody').innerHTML='<div class="lab-table-wrap"><table><thead><tr><th scope="col">Evidence</th><th scope="col">SQLite stored</th><th scope="col">Simulator reproduced</th></tr></thead><tbody>'+rows.map(([label,stored,reproduced])=>'<tr><th scope="row">'+escapeHtml(label)+'</th><td>'+escapeHtml(show(stored))+'</td><td>'+escapeHtml(show(reproduced))+'</td></tr>').join('')+'</tbody></table></div>';
 if(document.activeElement===panel)panel.scrollIntoView({block:'center',behavior:'instant'});
}
function renderChallenge(data){
 const scenario=data.scenario;
 $('challengeStatus').textContent=data.pass
  ? `Challenge passed: ${data.qualifying.length} qualifying polic${data.qualifying.length===1?'y':'ies'} for ${scenario.formA} × ${scenario.formB} in ${scenario.arena} against ${scenario.foe}.`
  : `Challenge failed: no declared policy meets these limits for ${scenario.formA} × ${scenario.formB} in ${scenario.arena} against ${scenario.foe}.`;
 const rows=data.rows;
 $('challengeResult').innerHTML=rows.length?`<div class="lab-table-wrap"><table><caption>Controlled comparison: ${escapeHtml(scenario.formA)} × ${escapeHtml(scenario.formB)} · ${escapeHtml(scenario.arena)} · ${escapeHtml(scenario.foe)}. Only the declared policy varies.</caption><thead><tr><th scope="col">Policy</th><th scope="col">Result</th><th scope="col">Health</th><th scope="col">Turns</th><th scope="col">Challenge</th><th scope="col">Playable verified replay</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${escapeHtml(r.policyLabel)}</th><td>${escapeHtml(r.result)}</td><td>${r.hp}</td><td>${r.turns}</td><td>${r.pass?'Pass':escapeHtml(r.reasons.join('; ')||'does not qualify')}</td><td>${r.pass?`<button class="btn secondary" data-challenge-open="${escapeHtml(r.id)}">Open verified replay</button><button class="btn ghost" data-challenge-fork="${escapeHtml(r.id)}">Fork this result</button>`:'Not eligible'}</td></tr>`).join('')}</tbody></table></div>`:'<p>No experiments exist for this scenario in the verified matrix.</p>';
 $('challengeLimits').textContent=data.limits.join(' ');
}

$('buildLab').onclick=()=>{
 stop('Loading local SQLite and generating verified experiments...');$('labProgress').value=0;$('buildLab').disabled=true;$('cancelLab').disabled=false;
 try{worker=new Worker(new URL('./forge-lab-worker.js',import.meta.url),{type:'module'});}
 catch{stop('The local worker could not start. Your playable encounter was not changed. Check worker support and try again.');return;}
 timer=setTimeout(()=>stop('Stopped after 30 seconds. No partial matrix is shown. You can start a new build.'),30000);
 worker.onerror=()=>stop('The local worker could not start. Check that local JavaScript and WebAssembly files are available; no partial matrix was kept.');
 worker.onmessage=({data})=>{
  if(data.type==='progress'){$('labProgress').value=data.done;status('Verified '+data.done+' / '+data.total+' experiments...');}
  if(data.type==='ready'){clearTimeout(timer);$('labProgress').value=data.experiments;$('buildLab').disabled=false;$('cancelLab').disabled=true;enable(true);status(data.experiments+' experiments and '+data.actions+' post-action trace rows verified. Matrix complete.');query();}
  if(data.type==='results'){
   status('Complete matrix ready. Filters query local SQLite only.');$('labSql').textContent=data.sql+'\n\nBound parameters: '+JSON.stringify(data.params);
   resultData=data;resultPage=0;renderResults();
  }
  if(data.type==='inspect'&&data.request===inspectRequest)renderEvidence(data);
  if(data.type==='challenge')renderChallenge(data);
  if(data.type==='replay'){
   if(data.intent==='open'||data.intent==='fork'){
    try{localStorage.setItem('kiroween.powerforge.replay.v1',JSON.stringify(data.replay));location.href=data.intent==='fork'?'./#forkBlock':'./';}catch{status('Could not save the encounter. Download the replay instead.');}
   }else download('powerforge-forge-lab-replay.json',data.replay);
  }
  if(data.type==='export'){
   const blob=new Blob([data.bytes],{type:'application/vnd.sqlite3'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='powerforge-forge-lab.sqlite';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Exported the complete local SQLite database with policy and rules metadata.');
  }
  if(data.type==='error')stop('Lab stopped: '+data.message+'. No partial matrix is shown.');
 };
 worker.postMessage({type:'build'});
};
$('cancelLab').onclick=()=>stop('Cancelled. The worker and its partial database were discarded. Your playable encounter was not changed.');
$('labFilters').onsubmit=e=>{e.preventDefault();query();};
$('challengeForm').onsubmit=e=>{
 e.preventDefault();
 if(!ready||!$('challengeForm').reportValidity())return;
 status('Running the controlled challenge over verified SQLite experiments...');
 worker.postMessage({type:'challenge',challenge:{formA:$('chFormA').value,formB:$('chFormB').value,arena:$('chArena').value,foe:$('chFoe').value,policy:$('chPolicy').value,minHp:Number($('chMinHp').value),maxTurns:Number($('chMaxTurns').value),noAction:$('chNoAction').value}});
};
$('challengeResult').addEventListener('click',e=>{
 const open=e.target.closest('button[data-challenge-open]'),fork=e.target.closest('button[data-challenge-fork]');
 if((!open&&!fork)||!ready)return;
 const id=open?open.dataset.challengeOpen:fork.dataset.challengeFork;
 worker.postMessage({type:'replay',id,intent:open?'open':'fork'});
});
$('exampleLab').onclick=()=>{$('labFoe').value='leech';$('labArena').value='';$('labResult').value='won';$('labPolicy').value='';$('labHp').value=70;$('labNoAction').value='fuse';query();};
$('exportLab').onclick=()=>{if(ready)worker.postMessage({type:'export'});};
$('labResults').onclick=e=>{const pg=e.target.closest('button[data-page]');if(pg&&ready&&resultData){const direction=pg.dataset.page;resultPage=Math.max(0,Math.min(Math.ceil(resultData.rows.length/10)-1,resultPage+(direction==='next'?1:-1)));renderResults();const next=$('labResults').querySelector('button[data-page="'+direction+'"]:not(:disabled)')||$('labResults').querySelector('button[data-page]:not(:disabled)');next?.focus({preventScroll:true});$('resultHeading').scrollIntoView({block:'start'});return;}const b=e.target.closest('button[data-id]');if(!b||!ready)return;if(b.dataset.intent==='inspect'){showEvidenceLoading();worker.postMessage({type:'inspect',id:b.dataset.id,request:++inspectRequest});return;}if(b.dataset.intent==='open'&&!confirm('Replace the saved playable encounter with this verified replay?'))return;worker.postMessage({type:'replay',id:b.dataset.id,intent:b.dataset.intent});};
window.addEventListener('pagehide',()=>{clearTimeout(timer);worker?.terminate();});
