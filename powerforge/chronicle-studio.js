/** Chronicle Studio: a verified PowerForge battle becomes accessible, editable
 * panel-by-panel story evidence. Combat truth comes only from replayBattle;
 * editorial state uses Panelmancer's own validated project model. No narration,
 * outcome, or event provenance is invented. DOM wiring lives in
 * chronicle-studio-ui.js; this module is pure and testable. */
import {replayBattle,battleTimeline,getForm,getFoe,fusionName,runExperiment,RULES_VERSION} from './model.js';
import {chronicleProject,chronicleTurns,excerpt,panelTitle} from './chronicle.js';
import {actionName} from './fork.js';
import {validateProject,updatePanel,approvePanel,removePanel,audit} from '../panelmancer/rebirth/model.js';
import {escapeHtml} from '../shared/common.js';

export const STUDIO_SCHEMA='powerforge-chronicle-studio-v1';
export const STORAGE_KEY='kiroween.powerforge.chronicleStudio.v1';
export const CURRENT_REPLAY_KEY='kiroween.powerforge.replay.v1';
export const MAX_REPLAY_CHARS=100000;

/** Honest limits travel with the studio, the evidence JSON and the HTML reader. */
export const STUDIO_LIMITS=Object.freeze([
 'A verified replay proves that these actions reproduce this outcome under the named rules. It does not prove who played, when they played, or that a record was not replaced by a different valid record.',
 'Panels are a selected account of the battle, not the battle itself. Every replayed turn remains in the source blocks; turns without a panel are reported as omitted.',
 'A caption edited away from its quotation is marked as an adaptation. The original engine-log quotation stays attached with exact character offsets.',
 'Review marks are local editorial state. They are not external fact-checking, rights clearance, publication approval, or evidence that anyone else reviewed the panel.',
 'This studio accepts single-battle powerforge-replay-v1 records only. Expedition records keep their own chronicle export on the battle screen.',
 'No scene art is embedded in the evidence reader, so no illustration is presented as a factual picture of this battle. The battle screen’s comic export remains the art-bearing format.',
 'No AI narration is generated. Titles, captions, notes and review marks are the editor’s words; provenance always points back to the deterministic engine log.'
]);

const clone=value=>structuredClone(value);
const shorten=(text,max=88)=>text.length<=max?text:text.slice(0,text.lastIndexOf(' ',max)>40?text.lastIndexOf(' ',max):max)+'…';

/** A decisive, deterministic sample: fixed fuse-when-affordable policy, no player input. */
export function sampleReplay(){
 const result=runExperiment('created','revenant','graveyard','colossus');
 return {schema:'powerforge-replay-v1',rules:RULES_VERSION,config:{formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus'},actions:[...result.actions]};
}

/** Fail closed before any editor state exists. Two fresh runs must also agree. */
export function verifyStudioReplay(record){
 if(!record||record.schema!=='powerforge-replay-v1'){
  if(record?.schema==='powerforge-expedition-v1')throw new Error('Chronicle Studio edits one battle at a time. Use "Export expedition chronicle" on the battle screen for an expedition.');
  throw new Error('Choose a powerforge-replay-v1 battle record.');
 }
 const first=replayBattle(record);
 const second=replayBattle(clone(record));
 if(JSON.stringify(first)!==JSON.stringify(second))throw new Error('The replay did not reproduce the same battle state.');
 return {final:first,deterministic:true};
}

/** Parse an imported replay file without trusting any saved combat stats. */
export function parseReplayJson(text){
 if(typeof text!=='string'||text.length>MAX_REPLAY_CHARS)throw new Error('Replay is empty or larger than the 100 KB import limit.');
 let raw;
 try{raw=JSON.parse(text);}catch{throw new Error('Replay is not valid JSON.');}
 verifyStudioReplay(raw);
 return raw;
}

/** Per-panel event provenance, derived from the replay and the source blocks.
 * Block bN is the opening (N=1) or the Nth verified action's engine log. */
export function buildProvenance(record,project,timeline=battleTimeline(record)){
 const {turns}=chronicleTurns(record);
 const provenance={};
 for(const panel of project.panels){
  const blockIndex=project.source.blocks.findIndex(block=>block.id===panel.evidence.blockId);
  const block=project.source.blocks[blockIndex];
  const actionIndex=blockIndex>0?blockIndex-1:null;
  const state=blockIndex>=0?timeline[blockIndex]:null;
  provenance[panel.id]={
   panelId:panel.id,
   blockId:panel.evidence.blockId,
   blockIndex,
   turn:turns[blockIndex]?.turn??blockIndex,
   actionIndex,
   actionNumber:actionIndex===null?null:actionIndex+1,
   action:actionIndex===null?null:record.actions[actionIndex],
   actionLabel:actionIndex===null?'Opening':actionName(record.actions[actionIndex]),
   state:state?{turn:state.turn,hp:state.hp,maxHp:state.maxHp,mana:state.mana,shield:state.shield,enemyHp:state.enemyHp,enemyMax:state.enemyMax,status:state.status}:null,
   quote:panel.evidence.quote,
   quoteVerified:!!block&&block.text.slice(panel.evidence.start,panel.evidence.end)===panel.evidence.quote,
   captionIsQuotation:panel.caption===panel.evidence.quote,
   captionKind:panel.captionKind,
   sourceText:block?.text??''
  };
 }
 return provenance;
}

/** Build a fresh studio from a replay. chronicleProject supplies the validated
 * opening/key-beat panels; every replayed turn is already a source block. */
export function createStudio(record){
 const verified=verifyStudioReplay(record);
 const timeline=battleTimeline(record);
 const project=chronicleProject(record);
 return {schema:STUDIO_SCHEMA,record:clone(record),project,provenance:buildProvenance(record,project,timeline),final:verified.final,deterministic:verified.deterministic};
}

/** Restore local edits only when their source blocks still belong to the replay. */
export function restoreStudio(raw){
 if(!raw||raw.schema!==STUDIO_SCHEMA||!raw.record)throw new Error('Unsupported Chronicle Studio save.');
 const verified=verifyStudioReplay(raw.record);
 const project=validateProject(raw.project);
 const fresh=chronicleProject(raw.record);
 if(JSON.stringify(fresh.source.blocks)!==JSON.stringify(project.source.blocks))throw new Error('Saved panels do not belong to this replay.');
 return {schema:STUDIO_SCHEMA,record:clone(raw.record),project,provenance:buildProvenance(raw.record,project),final:verified.final,deterministic:verified.deterministic};
}

export function summarize(studio){
 const {record,final}=studio;
 const foe=getFoe(record.config.foe||'colossus');
 return {
  name:fusionName(record.config.formA,record.config.formB),
  formA:getForm(record.config.formA).name,
  formB:getForm(record.config.formB).name,
  arena:record.config.arena,
  foe:foe.name,
  foeShort:foe.short,
  rules:record.rules??1,
  actions:record.actions.length,
  outcome:final.status==='won'?'Victory':final.status==='lost'?'Defeat':'Unresolved',
  finalTurn:final.turn,
  hp:final.hp,
  maxHp:final.maxHp,
  enemyHp:final.enemyHp,
  enemyMax:final.enemyMax
 };
}

/** Accessible name for a repeated panel action. Visible labels stay short; the
 * accessible name adds panel position and title so control-list navigation can
 * distinguish one panel's Edit/Approve/Remove buttons from another's. */
export function panelActionLabel(action,panel,index){
 const title=String(panel?.title??'').trim()||'Untitled panel';
 return `${action} panel ${index+1}: ${title}`;
}

/** Every source event and whether it already has a panel. */
export function eventBlocks(project){
 const used=new Set(project.panels.map(panel=>panel.evidence.blockId));
 return project.source.blocks.map((block,index)=>({
  blockId:block.id,
  index,
  turn:index,
  used:used.has(block.id),
  label:`${index===0?'Opening':`Move ${index} · turn ${index}`} — ${shorten(block.text.split('\n')[0])}`
 }));
}

/** Add a previously omitted event as a verbatim, unreviewed panel. */
export function addPanelForBlock(record,project,blockId){
 if(project.panels.some(panel=>panel.evidence.blockId===blockId))throw new Error('That event already has a panel. Edit the existing panel instead.');
 const block=project.source.blocks.find(item=>item.id===blockId);
 if(!block)throw new Error('That source event is not part of this replay.');
 const index=project.source.blocks.indexOf(block);
 const {turns}=chronicleTurns(record);
 const foeShort=getFoe(record.config.foe||'colossus').short;
 const quote=excerpt(block.text);
 const nextId='p'+(Math.max(0,...project.panels.map(panel=>Number(panel.id.slice(1))))+1);
 const panel={
  id:nextId,
  title:panelTitle(turns[index]||{turn:index,lines:block.text.split('\n')},foeShort),
  caption:quote,
  captionKind:'quotation',
  note:'Added from a verified replay event. The caption quotes the rule-engine log; any edit becomes an attributed adaptation.',
  image:'',
  artCredit:'Original schematic template, not a factual reconstruction',
  reviewed:false,
  evidence:{blockId,start:0,end:quote.length,quote}
 };
 return validateProject({...project,panels:[...project.panels,panel]});
}

export function updateStudioPanel(project,id,patch){return updatePanel(project,id,patch);}
export function setPanelReview(project,id,reviewed){return reviewed?approvePanel(project,id):updatePanel(project,id,{});}
export function removeStudioPanel(project,id){return removePanel(project,id);}
export function studioAudit(project){return audit(project);}

/** Machine-readable story evidence: replay, project, provenance and limits. */
export function evidenceExport(studio){
 return {
  schema:'powerforge-chronicle-evidence-v1',
  generatedBy:'PowerForge Chronicle Studio',
  replay:clone(studio.record),
  verification:{
   method:'Two fresh replayBattle runs over the recorded action list',
   deterministic:studio.deterministic,
   outcome:studio.final.status,
   finalTurn:studio.final.turn,
   finalHealth:studio.final.hp,
   actionCount:studio.record.actions.length
  },
  project:clone(studio.project),
  provenance:studio.project.panels.map(panel=>studio.provenance[panel.id]),
  audit:studioAudit(studio.project),
  limits:[...STUDIO_LIMITS]
 };
}

const jsonScript=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const paragraphs=text=>String(text).split('\n').map(line=>`<p>${escapeHtml(line)||'&nbsp;'}</p>`).join('');

/** One offline, accessible HTML evidence reader. No network, script execution
 * beyond inert JSON blocks, generated narration, or imagery-as-evidence. */
export function storyEvidenceHtml(studio){
 const summary=summarize(studio);
 const review=studioAudit(studio.project);
 const title=`${summary.name} vs ${summary.foe} — Chronicle evidence`;
 const panelHtml=studio.project.panels.map((panel,index)=>{
  const prov=studio.provenance[panel.id];
  const adapted=panel.captionKind==='adaptation';
  const state=prov.state;
  return `<li class="panel">
   <article aria-labelledby="panel-${panel.id}-title">
    <p class="eyebrow">Panel ${index+1} · ${prov.actionNumber?`Move ${prov.actionNumber} · ${escapeHtml(prov.actionLabel)} · Turn ${prov.turn}`:'Opening'}</p>
    <h2 id="panel-${panel.id}-title">${escapeHtml(panel.title||'Untitled panel')}</h2>
    <p class="badges"><span>${adapted?'Edited adaptation':'Verbatim quotation'}</span> <span>${panel.reviewed?'Reviewed locally':'Not reviewed'}</span></p>
    <div class="caption">${paragraphs(panel.caption)}</div>
    ${adapted?`<h3>Original verified quotation</h3><blockquote>${paragraphs(panel.evidence.quote)}</blockquote>`:''}
    <details>
     <summary>Event provenance and source</summary>
     <dl>
      <dt>Replay event</dt><dd>${prov.actionNumber?`Move ${prov.actionNumber} of ${studio.record.actions.length}: ${escapeHtml(prov.actionLabel)} (turn ${prov.turn})`:'Opening state before any action'}</dd>
      <dt>Source block</dt><dd>${escapeHtml(prov.blockId)} · characters ${panel.evidence.start}–${panel.evidence.end}</dd>
      <dt>Quote check</dt><dd>${prov.quoteVerified?'Exact match with the replayed rule-engine log':'Mismatch — do not treat this panel as verified'}</dd>
      <dt>State after the event</dt><dd>${state?`${state.hp} / ${state.maxHp} health · ${state.mana} energy · shield ${state.shield} · ${escapeHtml(summary.foeShort)} ${state.enemyHp} / ${state.enemyMax} · ${escapeHtml(state.status)}`:'Not available'}</dd>
      <dt>Editorial note</dt><dd>${escapeHtml(panel.note||'None')}</dd>
     </dl>
     <h3>Full source block</h3><pre>${escapeHtml(prov.sourceText)}</pre>
    </details>
   </article>
  </li>`;
 }).join('');
 const actionItems=studio.record.actions.map(action=>`<li>${escapeHtml(actionName(action))} <code>${escapeHtml(action)}</code></li>`).join('');
 const list=items=>items.map(item=>`<li>${escapeHtml(item)}</li>`).join('');
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<style>
:root{--ink:#251f19;--paper:#f5f0e6;--muted:#5c5448;--line:#c8bca8;--accent:#75391b;--panel:#fffdf8}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:anywhere}
main{max-width:840px;margin:0 auto;padding:32px 20px 64px}h1,h2,h3{line-height:1.2;text-wrap:balance}h1{font-size:clamp(1.8rem,5vw,2.6rem);margin-bottom:.4em}h2{font-size:1.35rem}h3{font-size:1rem;margin-top:1.4em}
a{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:4px}.skip-link{position:absolute;left:12px;top:-80px;background:#fff;color:#111;padding:12px;z-index:2}.skip-link:focus{top:12px}
.eyebrow{font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);font-weight:700}.muted,footer{color:var(--muted)}.badges{display:flex;gap:8px;flex-wrap:wrap;padding:0;list-style:none}.badges span{border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:.78rem;font-weight:700;background:#fff}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:22px;margin:18px 0}.panel h2{margin:.2em 0}.caption{font-size:1.08rem}.caption p{margin:.4em 0}blockquote{margin:12px 0;padding:8px 18px;border-left:4px solid var(--accent);background:#f0e8d8}blockquote p{margin:.4em 0}
details{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}summary{cursor:pointer;min-height:44px;font-weight:700;display:flex;align-items:center}dl{display:grid;grid-template-columns:minmax(140px,max-content) 1fr;gap:6px 18px}dt{font-weight:700}dd{margin:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#eee6d6;padding:14px;border-radius:10px;font: .9rem/1.55 ui-monospace,SFMono-Regular,Consolas,monospace}
.limits,.audit{border:1px solid var(--line);border-radius:14px;padding:18px;margin:18px 0;background:#fffaf0}.actions{columns:2;column-gap:36px}.actions li{break-inside:avoid}code{font-size:.9em}footer{margin-top:32px;font-size:.9rem;border-top:1px solid var(--line);padding-top:18px}
@media(max-width:600px){main{padding:22px 14px 44px}dl{grid-template-columns:1fr}.actions{columns:1}.panel{padding:16px}}
@media print{body{background:#fff}.panel,.limits,.audit{break-inside:avoid;border-color:#999}details>*{display:block}.skip-link{display:none}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
</style>
</head>
<body>
<a class="skip-link" href="#panels">Skip to story panels</a>
<main>
<header>
 <p class="eyebrow">PowerForge · Chronicle Studio evidence</p>
 <h1>${escapeHtml(title)}</h1>
 <p>${escapeHtml(summary.formA)} × ${escapeHtml(summary.formB)} · ${escapeHtml(summary.arena)} · ${escapeHtml(summary.foe)}. ${summary.outcome} in ${summary.actions} verified ${summary.actions===1?'action':'actions'}.</p>
 <p class="muted">Every panel below is tied to a replayed rule-engine event. ${review.reviewed} of ${studio.project.panels.length} panels marked reviewed locally.</p>
</header>
<section class="audit" aria-labelledby="verification-heading">
 <h2 id="verification-heading">Verification and evidence boundary</h2>
 <p>The recorded action list was replayed twice from fresh state with identical results (${studio.deterministic?'confirmed':'not confirmed'}). This checks deterministic reproduction, not authorship or real-world truth.</p>
 <ul>${list(STUDIO_LIMITS)}</ul>
</section>
<section aria-labelledby="panels-heading">
 <h2 id="panels-heading">Story panels</h2>
 <ol id="panels">${panelHtml}</ol>
</section>
<section class="audit" aria-labelledby="audit-heading">
 <h2 id="audit-heading">Editorial audit</h2>
 <p>${review.reviewed} reviewed · ${review.covered} of ${review.total} source blocks used · ${review.omitted} omitted · ${review.broken} broken references.</p>
 <h3>Blockers</h3>${review.blockers.length?`<ul>${list(review.blockers)}</ul>`:'<p>No blockers reported.</p>'}
 <h3>Warnings</h3><ul>${list(review.warnings)}</ul>
</section>
<details>
 <summary>Verified action list (${studio.record.actions.length})</summary>
 <ol class="actions">${actionItems}</ol>
 <p class="muted">Replay tokens are the portable input. Import the embedded powerforge-replay JSON into PowerForge to reproduce this battle; this document does not execute the simulation.</p>
</details>
<footer>
 <p>Generated locally by PowerForge Chronicle Studio. No AI narration. No scene art is embedded, so no illustration is presented as simulation evidence. Review marks are local editorial state.</p>
 <p>The machine-readable replay and Panelmancer project are embedded below as inert JSON. They contain no executable script.</p>
</footer>
</main>
<script type="application/json" id="powerforge-replay">${jsonScript(studio.record)}</script>
<script type="application/json" id="powerforge-chronicle-project">${jsonScript(studio.project)}</script>
</body>
</html>`;
}