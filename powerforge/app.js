import {undoable,transition} from '../shared/product-ui/interactions.js';
import {forms,getForm,createBattle,enemyIntent,act,fusionName,fusionDescriptions,replayBattle,runExperiment,getFoe,battleTimeline,createExpedition,replayExpedition,getDifficulty} from './model.js';
import {chronicleProject,chronicleExpedition,comicFrames} from './chronicle.js';
import {buildExpeditionComic,expeditionComicHtml} from './expedition-comic.js';
import {forkOutcomes,turningPoint,forkRecord,actionName,FINISH_POLICY} from './fork.js';
import {SCENES,sceneFor,artPath,embedScenes} from './comic-art.js';
import {$,escapeHtml,download,toast,load,save} from '../shared/common.js';
import {registerCues,playCue,installAudioToggle} from '../shared/audio-cues.js';
for (const id of ['formA','formB']) $('#'+id).innerHTML=forms.map(f=>`<option value="${f.id}">${f.symbol} ${f.name}</option>`).join('');
$('#formA').value='created';$('#formB').value='revenant';
const replayKey='kiroween.powerforge.replay.v1';
const expedKey='kiroween.powerforge.expedition.v1';
registerCues({awaken:'assets/audio/awaken.ogg',strike:'assets/audio/strike.ogg',hit:'assets/audio/hit.ogg',guard:'assets/audio/guard.ogg',spell:'assets/audio/spell.ogg',sacrifice:'assets/audio/sacrifice.ogg',victory:'assets/audio/victory.ogg',defeat:'assets/audio/defeat.ogg'});
installAudioToggle();
let cueSeen={key:'',n:0,status:''};
let exped=null,expedState=null,expeditionComicData=null,expedScrub=null;
function startRoad(){
 exped=createExpedition($('#formA').value,$('#formB').value,2,$('#expeditionDifficulty').value);
 expedState=replayExpedition(exped);
 battle=expedState.battles[expedState.battles.length-1];
 scrubIndex=null;expedScrub=null;
 configure();
}
function refreshRoad(){
 if(!exped)return;
 expedState=replayExpedition(exped);
 battle=expedState.battles[expedState.battles.length-1];
}
let record={schema:'powerforge-replay-v1',rules:3,config:{formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus'},actions:[]};
try{const stored=load(replayKey,null);if(stored){replayBattle(stored);record=stored;}}catch{toast('Invalid saved battle discarded.');}
let battle=replayBattle(record);
let scrubIndex=null; // null = live battle; 0..record.actions.length-1 = verified replay step
function renderScrub(){
 const total=record.actions.length,prevBtn=$('#scrubPrev'),nextBtn=$('#scrubNext'),view=$('#scrubView');
 prevBtn.disabled=!total||scrubIndex===0;
 nextBtn.disabled=!total||scrubIndex===null;
 $('#scrubPos').textContent=scrubIndex===null?(total?'LIVE · TURN '+battle.turn:'LIVE'):`REPLAY ${scrubIndex+1} / ${total}`;
 if(scrubIndex===null){view.hidden=true;return;}
 let timeline;
 try{timeline=battleTimeline(record);}catch(error){view.hidden=false;view.textContent='Replay could not be verified: '+error.message;return;}
 const s=timeline[scrubIndex],f=getFoe(s.foe);
 const prev=scrubIndex>0?timeline[scrubIndex-1]:null;
 const head=prev?s.logs.indexOf(prev.logs[0]):-1;
 const added=prev?(head<0?s.logs.slice():s.logs.slice(0,head)).reverse():[s.logs[0]];
 const intent=s.status==='fighting'?`Next: ${enemyIntent(s).label} · ${Math.round(enemyIntent(s).damage*(s.dmgMul||1))} damage`:'Encounter ended: '+(s.status==='won'?'Victory':'Defeat');
 view.hidden=false;
 view.innerHTML=`<strong>Turn ${s.turn} of the verified replay.</strong><p>Your creature ${s.hp} / ${s.maxHp} health · ${s.mana} energy · shield ${s.shield} &nbsp;|&nbsp; ${escapeHtml(f.short)} ${s.enemyHp} / ${s.enemyMax}</p><p class="muted">${escapeHtml(intent)}</p><ol class="battle-log">${added.map(line=>`<li>${escapeHtml(line)}</li>`).join('')}</ol><p class="muted">Rebuilt by replaying the recorded actions through the rules engine, never from saved stats. This view is read-only; acting on the live battle returns you to the present turn.</p>`;
}
$('#scrubPrev').addEventListener('click',()=>{if(!record.actions.length)return;scrubIndex=scrubIndex===null?record.actions.length-1:Math.max(0,scrubIndex-1);renderScrub();});
$('#scrubNext').addEventListener('click',()=>{if(scrubIndex===null)return;scrubIndex=scrubIndex+1>=record.actions.length?null:scrubIndex+1;renderScrub();});
for(const [field,value] of Object.entries(record.config))$('#'+field).value=value;
if(!record.config.foe)$('#foe').value='colossus';
function configure(){$('#foeBrief').textContent=getFoe($('#foe').value).brief;const a=getForm($('#formA').value),b=getForm($('#formB').value);$('#sourceCards').innerHTML=[a,b].map(f=>`<div class="source"><div class="symbol">${escapeHtml(f.symbol)}</div><strong>${escapeHtml(f.name)}</strong><p>${escapeHtml(f.origin)} · ${escapeHtml(f.description)}</p></div>`).join('');const name=fusionName(a.id,b.id);$('#fusionTitle').textContent=name;$('#fusionDesc').textContent=`${a.title} × ${b.title}. ${fusionDescriptions[name]} Repeatable outcomes, not arbitrary AI narration.`;
 const activeName=fusionName(battle.formA,battle.formB);const pending=a.id!==battle.formA||b.id!==battle.formB;const status=pending?`Pending pairing. Applies when you start a new chimera. Active encounter: ${escapeHtml(activeName)}.`:`Active encounter pairing. These mechanics are live in battle now.`;
 $('#stitchMap').innerHTML=`<div class="stitch-status">${status}</div>`+[a,b].map(f=>`<div class="stitch-source"><span class="symbol" aria-hidden="true">${escapeHtml(f.symbol)}</span><div><strong>${escapeHtml(f.title)}</strong><p>${escapeHtml(f.description)}</p><small>${escapeHtml(f.type)} mechanic · costs ${f.cost} energy</small></div></div>`).join('')+`<div class="stitch-result"><span aria-hidden="true">✦</span><div><strong>${escapeHtml(name)}</strong><p>${escapeHtml(fusionDescriptions[name])}</p><small>Every line above is enforced by the deterministic rules engine in battle; this is an inspection of real mechanics, not generated narration.</small></div></div>`;}
function renderExpeditionScrub(){
 const view=$('#expeditionScrub');
 if(!expedScrub||!expeditionComicData){view.hidden=true;return;}
 const encounter=expeditionComicData.encounters.find(e=>e.leg===expedScrub.leg);
 const turn=encounter?.turns.find(t=>t.turn===expedScrub.turn);
 if(!encounter||!turn){view.hidden=true;return;}
 view.hidden=false;
 view.innerHTML=`<strong>Encounter ${encounter.leg} · Turn ${turn.turn} (recorded).</strong><p>${escapeHtml(encounter.foeName)} · ${turn.state.hp} / ${turn.state.maxHp} health · ${turn.state.mana} energy · shield ${turn.state.shield} · ${escapeHtml(encounter.foeName)} ${turn.state.enemyHp} / ${turn.state.enemyMax} · ${escapeHtml(turn.state.status)}</p><ol class="battle-log">${turn.lines.map(line=>`<li>${escapeHtml(line)}</li>`).join('')}</ol><p class="muted">Read-only recorded turn from the strict expedition replay. Use Back to live to return to the current encounter.</p>`;
}
function renderExpeditionComic(){
 const block=$('#expeditionComicBlock');
 block.hidden=!exped;
 if(!exped)return;
 try{
  const comic=buildExpeditionComic(exped);expeditionComicData=comic;
  const select=$('#expeditionJump'),previous=select.value;
  select.innerHTML=comic.encounters.flatMap(e=>e.turns.map(t=>`<option value="${e.leg}:${t.turn}">Encounter ${e.leg} · Turn ${t.turn} — ${escapeHtml(e.foeName)}</option>`)).join('');
  if(previous&&[...select.options].some(o=>o.value===previous))select.value=previous;
  $('#expeditionComic').innerHTML=comic.encounters.map(e=>`<section class="expedition-encounter"><h4>Encounter ${e.leg}: ${escapeHtml(e.foeName)}</h4><p class="muted">${escapeHtml(e.arena)} · ${e.played?`${escapeHtml(e.result)} at ${e.hp} / ${e.maxHp} health`:'Not reached'}</p>${e.turns.map(t=>`<article class="comic-frame"><span>ENCOUNTER ${e.leg} · TURN ${t.turn}</span>${t.lines.map(line=>`<p>${escapeHtml(line)}</p>`).join('')}<small>After this turn: ${t.state.hp} / ${t.state.maxHp} health · ${t.state.mana} energy · shield ${t.state.shield} · ${escapeHtml(e.foeName)} ${t.state.enemyHp} / ${t.state.enemyMax} · ${escapeHtml(t.state.status)}</small></article>`).join('')}${comic.choices.filter(c=>c.afterLeg===e.leg).map(c=>`<p class="callout"><strong>${escapeHtml(c.label)}:</strong> next road state ${c.hp} health, ${c.mana} energy, ${c.shield} shield.</p>`).join('')}</section>`).join('');
  renderExpeditionScrub();
 }catch(error){$('#expeditionComic').textContent='Expedition comic could not be verified: '+error.message;}
}
function render(){const a=getForm(battle.formA),b=getForm(battle.formB);$('#round').textContent='TURN '+String(battle.turn).padStart(2,'0');$('#playerHealth').textContent=`${battle.hp} / ${battle.maxHp}`;$('#enemyHealth').textContent=`${battle.enemyHp} / ${battle.enemyMax}`;$('#mana').textContent=`${battle.mana} / ${battle.maxMana}`;$('#playerHpBar').style.width=100*battle.hp/battle.maxHp+'%';$('#enemyHpBar').style.width=100*battle.enemyHp/battle.enemyMax+'%';$('#manaBar').style.width=battle.mana+'%';$('#shield').textContent=`Shield ${battle.shield}`;$('#intent').textContent=battle.status==='fighting'?`Next: ${enemyIntent(battle).label} · ${Math.round(enemyIntent(battle).damage*(battle.dmgMul||1))} damage${enemyIntent(battle).note?' · '+enemyIntent(battle).note:''}`:'Encounter ended';{const f=getFoe(battle.foe);$('#foeName').textContent=f.name;$('#foeShort').textContent=f.short;$('#arenaLabel').textContent=f.short+' encounter · scene art from the battle chronicle';}
 $('#heroGlyph').textContent=a.symbol;$('#abilityA').textContent=`${a.symbol} ${a.title} · ${a.cost} energy`;$('#abilityB').textContent=`${b.symbol} ${b.title} · ${b.cost} energy`;$('#fusionBtn').textContent=`✦ ${fusionName(a.id,b.id)} · 31 energy`;
 const last=battle.logs[0];$('#outcome').textContent=battle.status==='won'?'Victory. Your creation survives. '+last:battle.status==='lost'?'Defeat. Every creation has a weakness. '+last:last;
 {const card=$('#expeditionCard'),status=$('#expeditionStatus'),inter=$('#intermission');
  if(!exped){status.hidden=true;inter.hidden=true;$('#startExpedition').textContent='Begin the road';}
  else{
   status.hidden=false;
   const sealed=exped.plan.filter((l,i)=>expedState.battles[i]&&expedState.battles[i].status==='won').map(l=>getFoe(l.foe).short);
   $('#startExpedition').textContent='Restart the road';
   $('#expeditionStage').textContent=`${getDifficulty(exped.config.difficulty).label.toUpperCase()} · ENCOUNTER ${Math.min(expedState.stage+1,exped.plan.length)} OF ${exped.plan.length}`;
   $('#expeditionNote').textContent=expedState.status==='won'?'The road is sealed. Your creature survives all three encounters.':expedState.status==='lost'?'The road ends here.':(sealed.length?'Sealed: '+sealed.join(' → '):'No seals yet.');
   if(expedState.status==='intermission'){
    inter.hidden=false;const b=expedState.battles[expedState.stage];
    $('#intermissionTitle').textContent=`${getFoe(exped.plan[expedState.stage].foe).name} sealed. The road continues.`;
    $('#intermissionBody').textContent=`Your creature stands at ${b.hp} / ${b.maxHp} health with ${b.mana} energy. Bind the ember to return to full health and 84 energy, or press on as you are with +20 shield at the next awakening.`;
    $('#outcome').textContent='The encounter is won. Choose how your creature continues.';
   }else inter.hidden=true;
   if(expedState.status==='won')$('#outcome').textContent='The Ashbound Road is sealed — three encounters, one survivor. Export the expedition to keep the verified run.';
   if(expedState.status==='lost')$('#outcome').textContent='Your creature falls on the road. The expedition is recorded; start a new chimera to try again.';
  }}
 {const r=$('#recap');if(battle.status==='fighting'||exped){r.hidden=true;}else{const n=x=>record.actions.filter(v=>v===x).length;const fusion=fusionName(battle.formA,battle.formB);r.hidden=false;r.innerHTML=`<strong>${battle.status==='won'?'Won':'Lost'} against ${escapeHtml(getFoe(battle.foe).name)} in ${record.actions.length} moves.</strong><p>Pairing: ${escapeHtml(fusion)}. You finished at ${battle.hp} / ${battle.maxHp} health with ${battle.mana} energy; the opponent finished at ${battle.enemyHp} / ${battle.enemyMax}. Moves used: ${n('strike')} strike, ${n('guard')} guard, ${n('a')+n('b')} single-source ability, ${n('fuse')} fusion.</p><p class="muted">This lists what happened. Use Fork to test whether a different move would have changed it.</p>`;}}
 $('#log').innerHTML=battle.logs.map(msg=>`<li>${escapeHtml(msg)}</li>`).join('');
 {let fr=[];if(exped)fr=battle.logs.slice(0,6).reverse().map((text,i)=>({n:i+1,text}));else try{fr=comicFrames(record).slice(-6);}catch{fr=battle.logs.slice(0,6).reverse().map((text,i)=>({n:i+1,text}));}$('#battleComic').innerHTML=fr.map(f=>`<article class="comic-frame"><img class="comic-art" src="${artPath(sceneFor(f.text))}" alt="${escapeHtml(SCENES[sceneFor(f.text)])}" width="720" height="309" loading="lazy"><span>FRAME ${String(f.n).padStart(2,'0')} · FIELD REPORT</span><p>${escapeHtml(f.text)}</p></article>`).join('');}
 document.querySelectorAll('[data-action]').forEach(x=>{x.disabled=battle.status!=='fighting'||(x.dataset.action==='a'&&battle.mana<a.cost)||(x.dataset.action==='b'&&battle.mana<b.cost)||(x.dataset.action==='fuse'&&battle.mana<31)});
 {const key=replayKey,logs=battle.logs;if(cueSeen.key!==key||logs.length<cueSeen.n){const fresh=logs.length<=2;cueSeen={key,n:fresh?0:logs.length,status:battle.status};}
  for(let i=cueSeen.n;i<logs.length;i++)playCue(sceneFor(logs[i]));
  if(cueSeen.status==='fighting'&&(battle.status==='won'||battle.status==='lost'))playCue(battle.status==='won'?'victory':'defeat');
  cueSeen.n=logs.length;cueSeen.status=battle.status;}
 populateFork();
 renderScrub();
 $('#forkBlock').hidden=$('#scrubBlock').hidden=$('#exportComic').hidden=!!exped;$('#exportChronicle').hidden=false;$('#exportChronicle').textContent=exped?'Export expedition chronicle':'Export chronicle';
 $('#exportLog').textContent=exped?'Export expedition':'Export battle';
 if(!save(replayKey,record)||(exped&&!save(expedKey,exped)))toast('Storage unavailable. Export the replay to keep it.');
 $('#replayProof').textContent=exped?exped.actions.length+' validated actions across '+expedState.battles.length+' encounter'+(expedState.battles.length>1?'s':'')+' · expedition state rebuilt from rules, never trusted from imported stats':record.actions.length+' validated actions · state rebuilt from rules, never trusted from imported stats';
 renderExpeditionComic();
}
for(const id of ['formA','formB'])$('#'+id).addEventListener('change',configure);
$('#foe').addEventListener('change',configure);$('#arena').addEventListener('change',configure);
$('#start').addEventListener('click',()=>{const previous=structuredClone(record);undoable('New experiment started',()=>{record=previous;battle=replayBattle(record);for(const [field,value] of Object.entries(record.config))$('#'+field).value=value;configure();render();});record={schema:'powerforge-replay-v1',rules:3,config:{formA:$('#formA').value,formB:$('#formB').value,arena:$('#arena').value,foe:$('#foe').value},actions:[]};exped=null;expedState=null;battle=replayBattle(record);scrubIndex=null;configure();render();toast('New chimera created.');});
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',event=>{if(event.detail>1)return;const action=btn.dataset.action;const next=act(battle,action);if(next.turn!==battle.turn||next.status!==battle.status){if(exped){exped.actions.push(action);refreshRoad();}else{record.actions.push(action);battle=next;}}scrubIndex=null;expedScrub=null;render();}));
$('#startExpedition').addEventListener('click',()=>{startRoad();render();toast('The '+getDifficulty(exped.config.difficulty).label+' opens: three encounters, one survivor.');});
$('#expeditionJumpGo').addEventListener('click',()=>{const [leg,turn]=$('#expeditionJump').value.split(':').map(Number);if(!leg||!Number.isInteger(turn))return;expedScrub={leg,turn};renderExpeditionScrub();$('#expeditionScrub').focus();});
$('#expeditionLive').addEventListener('click',()=>{expedScrub=null;renderExpeditionScrub();});
$('#exportExpeditionComic').addEventListener('click',async()=>{
 if(!exped)return;
 try{const comic=expeditionComicData||buildExpeditionComic(exped);const art=await embedScenes();download('powerforge-expedition-comic.html',expeditionComicHtml(comic,{art}),'text/html');toast(art?'Offline expedition comic exported with embedded art and attribution.':'Offline expedition comic exported without art; attribution is still included.');}
 catch(error){toast('Expedition comic export failed: '+error.message);}
});
for(const [id,choice] of [['chooseRest','@rest'],['choosePress','@press']])$('#'+id).addEventListener('click',()=>{if(!exped||expedState.status!=='intermission')return;exped.actions.push(choice);refreshRoad();expedScrub=null;render();toast(choice==='@rest'?'The ember is bound. Your creature recovers fully.':'You press on. +20 shield at the next awakening.');});
$('#exportLog').addEventListener('click',()=>exped?download('powerforge-expedition.json',exped):download('powerforge-battle.json',record));
try{const savedExped=localStorage.getItem(expedKey);if(savedExped){const e=JSON.parse(savedExped);const st=replayExpedition(e);if(e.config.formA===$('#formA').value&&e.config.formB===$('#formB').value){exped=e;expedState=st;battle=st.battles[st.battles.length-1];$('#expeditionDifficulty').value=e.config.difficulty||'ashen';}else localStorage.removeItem(expedKey);}}catch{}
configure();render();

$('#exportChronicle').addEventListener('click',()=>{
 try{
  if(exped){const project=chronicleExpedition(exped);download('powerforge-expedition-chronicle.json',project);toast('Expedition chronicle exported. Open Panelmancer Book Studio, choose Restore, review the panels, then publish the reader.');}
  else{const project=chronicleProject(record);download('powerforge-chronicle.json',project);toast('Chronicle exported. Open Panelmancer Book Studio, choose Restore, review the panels, then publish the reader.');}
 }catch(error){toast('Chronicle export failed: '+error.message);}
});

$('#exportComic').addEventListener('click',async()=>{
 let frames;try{frames=comicFrames(record).map(f=>f.text);}catch{frames=battle.logs.slice().reverse();}
 const art=await embedScenes();
 const styles='body{font-family:system-ui;background:#0d0b16;color:#f4edf1;margin:0}.wrap{max-width:650px;margin:auto;padding:24px}.panel{min-height:185px;border:1px solid #7f769a;margin:10px 0;padding:22px;border-radius:12px;background:radial-gradient(circle at 85% 10%,#7453a044,transparent 55%),#1d1b2b}.panel:nth-child(even){background:#352430}h1{font-size:35px}small{color:#bda4dd}p{font-size:19px;line-height:1.7}';
 const used=[...new Set(frames.map(sceneFor))];const artCss=art?'.art{aspect-ratio:720/309;background-size:cover;background-position:center;border-radius:8px;margin-bottom:12px}'+used.map(s=>'.s-'+s+'{background-image:url('+art[s]+')}').join(''):'';
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My PowerForge Battle Comic</title><style>'+styles+artCss+'</style></head><body><main class="wrap"><small>POWERFORGE / ORIGINAL REPLAY COMIC</small><h1>'+escapeHtml(fusionName(battle.formA,battle.formB))+'</h1>'+frames.map((line,i)=>'<section class="panel">'+(art?'<div class="art s-'+sceneFor(line)+'" role="img" aria-label="'+escapeHtml(SCENES[sceneFor(line)])+'"></div>':'')+'<small>FRAME '+(i+1)+'</small><p>'+escapeHtml(line)+'</p></section>').join('')+'<footer>'+(art?'Scene art is AI-generated and prepared in advance. It is matched to the kind of event, not drawn from this battle. ':'Scene art unavailable in this export. ')+'Exported from a deterministic PowerForge battle · No fictional screenshots presented as simulation results</footer></main></body></html>';
 download('powerforge-battle-comic.html',html,'text/html');toast('Battle exported as a comic strip.');
});

$('#importReplay').addEventListener('change', async e => {
  try {
    const file=e.target.files[0];if(!file)return;if(file.size>100000)throw new Error('Replay is too large.');
    const candidate=JSON.parse(await file.text());
    if(candidate.schema==='powerforge-expedition-v1'){const st=replayExpedition(candidate);exped=candidate;expedState=st;battle=st.battles[st.battles.length-1];scrubIndex=null;expedScrub=null;$('#expeditionDifficulty').value=candidate.config.difficulty||'ashen';configure();render();toast('Expedition verified from its actions.');return;}
    const verified=replayBattle(candidate);
    record=candidate;battle=verified;scrubIndex=null;exped=null;expedState=null;
    for(const [field,value] of Object.entries(record.config))$('#'+field).value=value;
    configure();render();toast('Replay verified from its actions.');
  } catch(error) {toast('Replay rejected: '+error.message);} finally {e.target.value='';}
});
$('#undoTurn').addEventListener('click',()=>{
  if(!(exped?exped.actions.length:record.actions.length))return toast('No action to undo.');
  if(exped){exped.actions.pop();refreshRoad();}else{record.actions.pop();battle=replayBattle(record);}scrubIndex=null;expedScrub=null;render();});
$('#compareBuilds').addEventListener('click',()=>{
  const arena=$('#arena').value;
  const results=forms.map(f=>runExperiment($('#formA').value,f.id,arena,$('#foe').value));
  $('#comparison').innerHTML='<table><caption>Same selected opponent, arena and fixed policy: fuse when affordable, otherwise guard. This is a reproducible rules benchmark, not an AI prediction or player win probability.</caption><thead><tr><th>Second source</th><th>Outcome</th><th>Turns</th><th>HP left</th></tr></thead><tbody>'+results.map(r=>'<tr><td>'+escapeHtml(getForm(r.formB).name)+'</td><td>'+(r.result==='blocked'?'fusion sealed, policy stops':r.result)+'</td><td>'+r.actions.length+'</td><td>'+r.hp+'</td></tr>').join('')+'</tbody></table>';const cmpTable=$('#comparison').querySelector('table');if(cmpTable){cmpTable.tabIndex=-1;cmpTable.focus();}
});


function populateFork(){const sel=$('#forkTurn'),keep=sel.value;sel.innerHTML=record.actions.map((x,i)=>`<option value="${i}">Move ${i+1}: ${escapeHtml(actionName(x))}</option>`).join('')||'<option value="">No moves yet</option>';if(keep&&Number(keep)<record.actions.length)sel.value=keep;$('#forkShow').disabled=$('#forkFind').disabled=!record.actions.length;}
function showFork(index){try{const rows=forkOutcomes(record,index);$('#forkTurn').value=String(index);$('#forkResult').innerHTML=`<p class="muted">Alternatives to move ${index+1}. The recorded move keeps its real continuation; every other move is followed by "${FINISH_POLICY}". This tests moves, not a statistical forecast.</p>`+rows.map(r=>`<article class="fork-row${r.original?' recorded':''}"><div class="between"><strong>${escapeHtml(r.name)}${r.original?' (recorded)':''}</strong><span class="pill">${r.result==='won'?'Victory':r.result==='lost'?'Defeat':'Unresolved'} · ${r.turns} actions</span></div><p>${escapeHtml(r.why)}</p>${r.original?'':`<button class="btn ghost" data-fork="${index}" data-fork-action="${r.action}">Play this fork from move ${index+1}</button>`}</article>`).join('');const forkBtn=$('#forkResult').querySelector('button');if(forkBtn)forkBtn.focus();}catch(e){$('#forkResult').textContent='Cannot fork: '+e.message;}}
$('#forkShow').addEventListener('click',()=>{const i=Number($('#forkTurn').value);if(Number.isInteger(i))showFork(i);});
$('#forkFind').addEventListener('click',()=>{try{const tp=turningPoint(record);if(!tp){$('#forkResult').innerHTML='<p>No single different move at any point, under this finish policy, changes this result or ends it sooner, under the same finish policy.</p>';return;}showFork(tp.index);$('#forkResult').insertAdjacentHTML('afterbegin',`<p><strong>Candidate turning point: move ${tp.index+1}.</strong> Under the stated finish policy, ${escapeHtml(tp.best.name)} here would ${tp.originalResult===tp.best.result?'end the fight sooner':'turn a '+(tp.originalResult==='lost'?'defeat':tp.originalResult)+' into a '+(tp.best.result==='won'?'victory':tp.best.result)}.</p>`);}catch(e){$('#forkResult').textContent='Cannot analyse: '+e.message;}});
$('#forkResult').addEventListener('click',e=>{const b=e.target.closest('[data-fork-action]');if(!b)return;const i=Number(b.dataset.fork),action=b.dataset.forkAction,previous=structuredClone(record);undoable('Forked the fight',()=>{record=previous;battle=replayBattle(record);render();});record=forkRecord(record,i,action);battle=replayBattle(record);render();$('#forkResult').innerHTML='';toast(`Forked at move ${i+1}. Keep playing from here, or undo to return.`);});
populateFork();
