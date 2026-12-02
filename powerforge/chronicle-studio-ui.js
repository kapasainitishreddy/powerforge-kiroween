/** Chronicle Studio DOM workflow: load -> verify -> edit -> review -> export.
 * All combat facts come from chronicle-studio.js; this file only renders. */
import {
 STUDIO_SCHEMA,STORAGE_KEY,CURRENT_REPLAY_KEY,MAX_REPLAY_CHARS,STUDIO_LIMITS,
 sampleReplay,parseReplayJson,createStudio,restoreStudio,summarize,eventBlocks,
 addPanelForBlock,updateStudioPanel,setPanelReview,removeStudioPanel,studioAudit,
 evidenceExport,storyEvidenceHtml,buildProvenance,panelActionLabel
} from './chronicle-studio.js';
import {escapeHtml,load,save,download,toast} from '../shared/common.js';
import {undoable} from '../shared/product-ui/interactions.js';

const $=id=>document.getElementById(id);
let studio=null;
let editingId=null;

function setStatus(message){$('sourceStatus').textContent=message;}
function showError(message){const box=$('sourceError');box.textContent=message;box.hidden=false;}
function clearError(){$('sourceError').hidden=true;$('sourceError').textContent='';}
function persist(){
 if(!studio)return;
 if(!save(STORAGE_KEY,{schema:STUDIO_SCHEMA,record:studio.record,project:studio.project}))toast('Storage unavailable. Export the evidence to keep your edits.');
}
function setProject(project){
 studio={...studio,project,provenance:buildProvenance(studio.record,project)};
}
function focusPanel(id,action='edit'){
 const button=$('panelList').querySelector(`[data-panel-id="${id}"][data-panel-action="${action}"]`);
 (button||$('panelList'))?.focus?.();
}
function captionHtml(text){return String(text).split('\n').map(line=>`<p>${escapeHtml(line)||'&nbsp;'}</p>`).join('');}
function list(items){return items.map(item=>`<li>${escapeHtml(item)}</li>`).join('');}

function renderSummary(){
 const summary=summarize(studio);
 $('replaySummary').innerHTML=`<dl class="summary-grid">
  <div><dt>Fusion</dt><dd>${escapeHtml(summary.name)}</dd></div>
  <div><dt>Sources</dt><dd>${escapeHtml(summary.formA)} × ${escapeHtml(summary.formB)}</dd></div>
  <div><dt>Arena / opponent</dt><dd>${escapeHtml(summary.arena)} · ${escapeHtml(summary.foe)}</dd></div>
  <div><dt>Rules</dt><dd>Version ${summary.rules}</dd></div>
  <div><dt>Verified actions</dt><dd>${summary.actions}</dd></div>
  <div><dt>Outcome</dt><dd>${escapeHtml(summary.outcome)} · turn ${summary.finalTurn} · ${summary.hp} / ${summary.maxHp} health · ${escapeHtml(summary.foeShort)} ${summary.enemyHp} / ${summary.enemyMax}</dd></div>
 </dl><p class="muted">Two fresh replay runs agreed. State is rebuilt from the action list, never trusted from saved stats.</p>`;
}

function renderPanels(){
 const {project,provenance}=studio;
 $('panelList').innerHTML=project.panels.map((panel,index)=>{
  const prov=provenance[panel.id];
  const adapted=panel.captionKind==='adaptation';
  const state=prov.state;
  return `<li class="studio-panel">
   <article aria-labelledby="${panel.id}-title">
    <p class="eyebrow">Panel ${index+1} · ${prov.actionNumber?`Move ${prov.actionNumber} · ${escapeHtml(prov.actionLabel)} · Turn ${prov.turn}`:'Opening'}</p>
    <h3 id="${panel.id}-title">${escapeHtml(panel.title||'Untitled panel')}</h3>
    <p class="badges"><span class="pill">${adapted?'Edited adaptation':'Verbatim quotation'}</span><span class="pill">${panel.reviewed?'Reviewed locally':'Needs review'}</span></p>
    <div class="panel-caption">${captionHtml(panel.caption)}</div>
    ${panel.note?`<p class="panel-note"><strong>Editorial note:</strong> ${escapeHtml(panel.note)}</p>`:''}
    ${adapted?`<blockquote><strong>Original verified quotation</strong>${captionHtml(panel.evidence.quote)}</blockquote>`:''}
    <details>
     <summary>Event provenance and source</summary>
     <dl class="provenance">
      <dt>Replay event</dt><dd>${prov.actionNumber?`Move ${prov.actionNumber} of ${studio.record.actions.length}: ${escapeHtml(prov.actionLabel)} (turn ${prov.turn})`:'Opening state before any action'}</dd>
      <dt>Source block</dt><dd>${escapeHtml(prov.blockId)} · characters ${panel.evidence.start}–${panel.evidence.end}</dd>
      <dt>Quote check</dt><dd>${prov.quoteVerified?'Exact match with the replayed rule-engine log':'Mismatch — do not treat this panel as verified'}</dd>
      <dt>Caption state</dt><dd>${prov.captionIsQuotation?'Caption is the exact quotation':'Caption is an editorial adaptation; the original quotation is shown above'}</dd>
      <dt>State after the event</dt><dd>${state?`${state.hp} / ${state.maxHp} health · ${state.mana} energy · shield ${state.shield} · ${escapeHtml(summarize(studio).foeShort)} ${state.enemyHp} / ${state.enemyMax} · ${escapeHtml(state.status)}`:'Not available'}</dd>
     </dl>
     <h4>Full source block</h4><pre>${escapeHtml(prov.sourceText)}</pre>
    </details>
    <div class="row panel-actions">
     <button class="btn ghost" type="button" data-panel-action="edit" data-panel-id="${panel.id}" aria-label="${escapeHtml(panelActionLabel('Edit',panel,index))}">Edit panel</button>
     <button class="btn ghost" type="button" data-panel-action="review" data-panel-id="${panel.id}" aria-label="${escapeHtml(panelActionLabel(panel.reviewed?'Mark unreviewed':'Approve',panel,index))}">${panel.reviewed?'Mark unreviewed':'Approve panel'}</button>
     <button class="btn ghost" type="button" data-panel-action="remove" data-panel-id="${panel.id}" aria-label="${escapeHtml(panelActionLabel('Remove',panel,index))}" ${project.panels.length<=1?'disabled':''}>Remove panel</button>
    </div>
   </article>
  </li>`;
 }).join('');
}

function renderEventOptions(){
 const events=eventBlocks(studio.project);
 const available=events.filter(event=>!event.used);
 const atLimit=studio.project.panels.length>=24;
 $('eventSelect').innerHTML=available.length?available.map(event=>`<option value="${event.blockId}">${escapeHtml(event.label)}</option>`).join(''):'<option value="">Every replayed event already has a panel</option>';
 $('addEvent').disabled=!available.length||atLimit;
 $('addHint').textContent=atLimit?'The publication model allows at most 24 panels. Remove one before adding another.':available.length?'Adding an event creates a verbatim, unreviewed panel. The source block is never rewritten.':'Every replayed event already has a panel. Edit or remove a panel to change the selection.';
}

function renderAudit(){
 const review=studioAudit(studio.project);
 $('reviewProgress').textContent=`${review.reviewed} of ${studio.project.panels.length} panels reviewed · ${review.covered} of ${review.total} source events used · ${review.omitted} omitted`;
 $('auditBody').innerHTML=`<h3>Blockers</h3>${review.blockers.length?`<ul>${list(review.blockers)}</ul>`:'<p>No publication blockers reported.</p>'}<h3>Warnings</h3><ul>${list(review.warnings)}</ul><p class="muted">This is Panelmancer’s publication audit. Its archive wording is generic; it does not turn a deterministic battle into an archival scan or external fact-check.</p>`;
}

function render(){
 const has=!!studio;
 $('emptyState').hidden=has;
 $('workspace').hidden=!has;
 $('replaySummary').hidden=!has;
 if(!has)return;
 renderSummary();
 renderPanels();
 renderEventOptions();
 renderAudit();
}

function loadRecord(record,label){
 const next=createStudio(record);
 studio=next;
 clearError();
 persist();
 render();
 setStatus(`${label} verified: ${summarize(next).actions} actions · ${summarize(next).outcome}. Edit the panels, then export the evidence.`);
}

function restore(){
 const saved=load(STORAGE_KEY,null);
 if(!saved)return;
 try{
  studio=restoreStudio(saved);
  setStatus('Restored your saved Chronicle Studio. The replay was verified again before the edits were reopened.');
 }catch(error){
  try{localStorage.removeItem(STORAGE_KEY);}catch{}
  studio=null;
  showError('Saved studio was discarded: '+error.message);
 }
}

function openEditor(id){
 const panel=studio.project.panels.find(item=>item.id===id);
 if(!panel)return;
 editingId=id;
 $('editTitle').value=panel.title;
 $('editCaption').value=panel.caption;
 $('editNote').value=panel.note;
 $('editArtCredit').value=panel.artCredit;
 $('editError').hidden=true;
 $('editError').textContent='';
 $('editDialog').showModal();
 requestAnimationFrame(()=>$('editTitle').focus());
}

$('editForm').addEventListener('submit',event=>{
 event.preventDefault();
 if(!editingId||!studio)return;
 const id=editingId;
 const patch={title:$('editTitle').value,caption:$('editCaption').value,note:$('editNote').value,artCredit:$('editArtCredit').value};
 let next;
 try{next=updateStudioPanel(studio.project,id,patch);}catch(error){$('editError').textContent=error.message;$('editError').hidden=false;return;}
 const previous=studio;
 undoable('Panel edited',()=>{studio=previous;persist();render();focusPanel(id);});
 setProject(next);
 persist();
 $('editDialog').close();
 render();
 focusPanel(id);
});
$('editCancel').addEventListener('click',()=>$('editDialog').close());
$('editDialog').addEventListener('close',()=>{editingId=null;$('editError').hidden=true;});

$('panelList').addEventListener('click',event=>{
 const button=event.target.closest('button[data-panel-action]');
 if(!button||!studio)return;
 const id=button.dataset.panelId;
 const action=button.dataset.panelAction;
 const panel=studio.project.panels.find(item=>item.id===id);
 if(!panel)return;
 if(action==='edit'){openEditor(id);return;}
 if(action==='review'){
  const previous=studio;
  let next;
  try{next=setPanelReview(studio.project,id,!panel.reviewed);}catch(error){toast(error.message);return;}
  undoable(panel.reviewed?'Panel marked unreviewed':'Panel approved',()=>{studio=previous;persist();render();focusPanel(id,'review');});
  setProject(next);persist();render();focusPanel(id,'review');
  return;
 }
 if(action==='remove'){
  const previous=studio;
  let next;
  try{next=removeStudioPanel(studio.project,id);}catch(error){toast(error.message);return;}
  undoable('Panel removed',()=>{studio=previous;persist();render();focusPanel(id);});
  setProject(next);persist();render();
  const first=studio.project.panels[0];
  if(first)focusPanel(first.id);
 }
});

$('addEvent').addEventListener('click',()=>{
 const blockId=$('eventSelect').value;
 if(!blockId||!studio)return;
 let next;
 try{next=addPanelForBlock(studio.record,studio.project,blockId);}catch(error){toast(error.message);return;}
 const previous=studio;
 const newId=next.panels[next.panels.length-1].id;
 undoable('Panel added from replay event',()=>{studio=previous;persist();render();focusPanel(newId);});
 setProject(next);persist();render();focusPanel(newId);
});

$('resetStudio').addEventListener('click',()=>{
 if(!studio)return;
 const previous=studio;
 undoable('Studio reset from the verified replay',()=>{studio=previous;persist();render();});
 studio=createStudio(previous.record);
 persist();render();setStatus('Rebuilt every panel from the verified replay. Your previous version is available through Undo latest change.');
});

$('loadCurrent').addEventListener('click',()=>{
 const current=load(CURRENT_REPLAY_KEY,null);
 if(!current){showError('No saved battle replay was found in this browser. Play an encounter first, or use the sample replay.');return;}
 try{loadRecord(current,'Current battle replay');}catch(error){showError('Replay rejected: '+error.message);}
});
$('loadSample').addEventListener('click',()=>{
 try{loadRecord(sampleReplay(),'Sample replay');}catch(error){showError('Sample replay failed: '+error.message);}
});
$('emptySample').addEventListener('click',()=>{
 try{loadRecord(sampleReplay(),'Sample replay');}catch(error){showError('Sample replay failed: '+error.message);}
});
$('importReplay').addEventListener('change',async event=>{
 const file=event.target.files[0];
 if(!file)return;
 try{
  if(file.size>MAX_REPLAY_CHARS)throw new Error('Replay is larger than the 100 KB import limit.');
  const record=parseReplayJson(await file.text());
  loadRecord(record,file.name);
 }catch(error){showError('Replay rejected: '+error.message);}finally{event.target.value='';}
});

$('exportEvidenceHtml').addEventListener('click',()=>{
 if(!studio)return;
 try{download('powerforge-chronicle-evidence.html',storyEvidenceHtml(studio),'text/html');toast('Accessible story evidence exported as one offline HTML file.');}catch(error){toast('Evidence export failed: '+error.message);}
});
$('exportProject').addEventListener('click',()=>{
 if(!studio)return;
 try{download('powerforge-chronicle-project.json',studio.project);toast('Panelmancer project exported. Restore it in Book Studio, review, then publish.');}catch(error){toast('Project export failed: '+error.message);}
});
$('exportEvidenceJson').addEventListener('click',()=>{
 if(!studio)return;
 try{download('powerforge-chronicle-evidence.json',evidenceExport(studio));toast('Evidence JSON exported with replay, provenance, audit and limits.');}catch(error){toast('Evidence export failed: '+error.message);}
});

restore();
render();
if(studio)setStatus('Restored your saved Chronicle Studio. The replay was verified again before the edits were reopened.');
else setStatus('Choose a replay to begin. Nothing is uploaded; verification and editing run in this browser.');
$('limitsList').innerHTML=list(STUDIO_LIMITS);