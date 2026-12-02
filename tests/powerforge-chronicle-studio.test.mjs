import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {
 STUDIO_SCHEMA,STUDIO_LIMITS,MAX_REPLAY_CHARS,
 sampleReplay,verifyStudioReplay,parseReplayJson,createStudio,restoreStudio,summarize,eventBlocks,
 addPanelForBlock,updateStudioPanel,setPanelReview,removeStudioPanel,studioAudit,buildProvenance,
 evidenceExport,storyEvidenceHtml,panelActionLabel
} from '../powerforge/chronicle-studio.js';
import {replayBattle} from '../powerforge/model.js';
import {chronicleProject} from '../powerforge/chronicle.js';

const clone=value=>structuredClone(value);

test('Chronicle Studio verifies a deterministic sample and links every panel to a real replay event',()=>{
 const record=sampleReplay();
 const verified=verifyStudioReplay(record);
 assert.equal(verified.deterministic,true);
 assert.equal(verified.final.status,'won');
 const studio=createStudio(record);
 const summary=summarize(studio);
 assert.equal(summary.name,'GRAVE DYNAMO');
 assert.equal(summary.actions,record.actions.length);
 assert.equal(summary.outcome,'Victory');
 assert.equal(studio.project.source.blocks.length,record.actions.length+1,'one opening block plus one block per action');
 assert.ok(studio.project.panels.length>=2);
 for(const panel of studio.project.panels){
  const prov=studio.provenance[panel.id];
  assert.equal(prov.quoteVerified,true,panel.id+' quote matches its source block');
  assert.equal(prov.captionIsQuotation,true);
  const block=studio.project.source.blocks.find(b=>b.id===panel.evidence.blockId);
  assert.equal(block.text.slice(panel.evidence.start,panel.evidence.end),panel.evidence.quote);
  assert.equal(panel.caption,panel.evidence.quote);
 }
});

test('event provenance names the exact action and post-action state',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const first=studio.project.source.blocks[1];
 const panel=studio.project.panels.find(p=>p.evidence.blockId===first.id);
 const prov=studio.provenance[panel.id];
 assert.equal(prov.blockIndex,1);
 assert.equal(prov.actionIndex,0);
 assert.equal(prov.actionNumber,1);
 assert.equal(prov.action,record.actions[0]);
 assert.equal(prov.actionLabel,'Fuse');
 assert.equal(prov.turn,1);
 const afterFirst=replayBattle({...record,actions:record.actions.slice(0,1)});
 assert.deepEqual(prov.state,{turn:afterFirst.turn,hp:afterFirst.hp,maxHp:afterFirst.maxHp,mana:afterFirst.mana,shield:afterFirst.shield,enemyHp:afterFirst.enemyHp,enemyMax:afterFirst.enemyMax,status:afterFirst.status});
 const opening=studio.project.panels.find(p=>p.evidence.blockId==='b1');
 assert.equal(studio.provenance[opening.id].actionNumber,null);
 assert.equal(studio.provenance[opening.id].actionLabel,'Opening');
});

test('repeated panel action controls have distinct accessible names',()=>{
 assert.equal(panelActionLabel('Edit',{title:'the awakening'},0),'Edit panel 1: the awakening');
 assert.equal(panelActionLabel('Approve',{title:'Turn 2: the fusion'},1),'Approve panel 2: Turn 2: the fusion');
 assert.notEqual(panelActionLabel('Edit',{title:'the awakening'},0),panelActionLabel('Edit',{title:'the awakening'},1),'position distinguishes identical titles');
 assert.equal(panelActionLabel('Remove',{title:'   '},2),'Remove panel 3: Untitled panel');
 assert.equal(panelActionLabel('Mark unreviewed',{},0),'Mark unreviewed panel 1: Untitled panel');
});

test('editing a caption makes an attributed adaptation and resets review without touching evidence',()=>{
 const record=sampleReplay();
 let studio=createStudio(record);
 const id=studio.project.panels[1].id;
 const original=studio.project.panels[1];
 let project=setPanelReview(studio.project,id,true);
 assert.equal(project.panels.find(p=>p.id===id).reviewed,true);
 project=updateStudioPanel(project,id,{caption:'The dynamo turns, but these are now the editor\'s words.'});
 const edited=project.panels.find(p=>p.id===id);
 assert.equal(edited.captionKind,'adaptation');
 assert.equal(edited.reviewed,false,'editing resets review');
 assert.deepEqual(edited.evidence,original.evidence,'source evidence is immutable');
 const provenance=buildProvenance(record,project);
 assert.equal(provenance[id].captionIsQuotation,false);
 assert.equal(provenance[id].quoteVerified,true,'the original quote still verifies');
 assert.ok(studioAudit(project).warnings.some(w=>/adaptations are not verbatim/.test(w)));
});

test('review can be granted and revoked, and title edits also reset review',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const id=studio.project.panels[0].id;
 let project=setPanelReview(studio.project,id,true);
 assert.equal(project.panels.find(p=>p.id===id).reviewed,true);
 project=updateStudioPanel(project,id,{title:'A new title'});
 assert.equal(project.panels.find(p=>p.id===id).reviewed,false);
 project=setPanelReview(project,id,true);
 project=setPanelReview(project,id,false);
 assert.equal(project.panels.find(p=>p.id===id).reviewed,false);
});

test('an omitted replay event can be added as a verbatim unreviewed panel',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const omitted=eventBlocks(studio.project).find(event=>!event.used);
 assert.ok(omitted,'the sample leaves at least one event without a panel');
 const project=addPanelForBlock(record,studio.project,omitted.blockId);
 assert.equal(project.panels.length,studio.project.panels.length+1);
 const added=project.panels.at(-1);
 const block=project.source.blocks.find(b=>b.id===omitted.blockId);
 assert.equal(added.caption,added.evidence.quote);
 assert.equal(added.captionKind,'quotation');
 assert.equal(added.reviewed,false);
 assert.equal(block.text.slice(added.evidence.start,added.evidence.end),added.caption);
 assert.ok(added.title.length>0);
 assert.throws(()=>addPanelForBlock(record,project,omitted.blockId),/already has a panel/);
 assert.throws(()=>addPanelForBlock(record,project,'b999'),/not part of this replay/);
});

test('removing a panel keeps the source event and discloses the omission',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const before=studioAudit(studio.project);
 const removed=studio.project.panels[1];
 const project=removeStudioPanel(studio.project,removed.id);
 assert.equal(project.source.blocks.length,studio.project.source.blocks.length,'source blocks are never deleted');
 assert.equal(project.panels.length,studio.project.panels.length-1);
 const after=studioAudit(project);
 assert.equal(after.omitted,before.omitted+1);
 assert.ok(after.warnings.some(w=>/selected storyboard/.test(w)));
 for(const panel of project.panels)assert.equal(buildProvenance(record,project)[panel.id].quoteVerified,true);
});

test('the publication model cap is enforced when adding many events',()=>{
 const record={schema:'powerforge-replay-v1',rules:3,config:{formA:'created',formB:'revenant',arena:'graveyard',foe:'colossus'},actions:Array(40).fill('guard')};
 const studio=createStudio(record);
 let project=studio.project;
 for(let i=0;i<30&&project.panels.length<24;i++){
  const event=eventBlocks(project).find(item=>!item.used);
  if(!event)break;
  project=addPanelForBlock(record,project,event.blockId);
 }
 assert.equal(project.panels.length,24);
 const extra=eventBlocks(project).find(item=>!item.used);
 assert.ok(extra);
 assert.throws(()=>addPanelForBlock(record,project,extra.blockId),/1–24/);
});

test('malformed, tampered, unaffordable and expedition records fail closed before editing',()=>{
 assert.throws(()=>createStudio({schema:'wrong',config:{},actions:[]}),/powerforge-replay-v1/);
 assert.throws(()=>createStudio({...sampleReplay(),actions:['dance']}),/Invalid action|replay/);
 assert.throws(()=>createStudio({...sampleReplay(),actions:Array(501).fill('guard')}),/Invalid|unsupported/);
 assert.throws(()=>createStudio({...sampleReplay(),actions:['fuse','fuse','fuse','fuse']}),/unaffordable|Invalid/);
 assert.throws(()=>createStudio({schema:'powerforge-expedition-v1',config:{formA:'created',formB:'revenant'},plan:[],actions:[]}),/expedition chronicle/);
 assert.throws(()=>parseReplayJson('{not json'),/not valid JSON/);
 assert.throws(()=>parseReplayJson('x'.repeat(MAX_REPLAY_CHARS+1)),/100 KB/);
 assert.deepEqual(parseReplayJson(JSON.stringify(sampleReplay())),sampleReplay());
});

test('restore keeps valid edits but rejects a project from another replay',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const id=studio.project.panels[0].id;
 const edited=updateStudioPanel(studio.project,id,{title:'Edited locally',caption:'A careful adaptation.'});
 const restored=restoreStudio(JSON.parse(JSON.stringify({schema:STUDIO_SCHEMA,record,project:edited})));
 assert.equal(restored.project.panels.find(p=>p.id===id).title,'Edited locally');
 assert.equal(restored.project.panels.find(p=>p.id===id).captionKind,'adaptation');
 assert.equal(restored.provenance[id].quoteVerified,true);
 const other=createStudio({...record,actions:['guard','guard','guard']});
 assert.throws(()=>restoreStudio({schema:STUDIO_SCHEMA,record,project:other.project}),/do not belong/);
 assert.throws(()=>restoreStudio({schema:'other',record,project:edited}),/Unsupported/);
});

test('evidence JSON carries replay, provenance, audit and honest limits',()=>{
 const record=sampleReplay();
 const studio=createStudio(record);
 const evidence=evidenceExport(studio);
 assert.equal(evidence.schema,'powerforge-chronicle-evidence-v1');
 assert.deepEqual(evidence.replay,record);
 assert.equal(evidence.verification.deterministic,true);
 assert.equal(evidence.verification.actionCount,record.actions.length);
 assert.equal(evidence.provenance.length,studio.project.panels.length);
 assert.ok(evidence.provenance.every(p=>p.quoteVerified));
 assert.equal(evidence.audit.total,record.actions.length+1);
 assert.deepEqual(evidence.limits,[...STUDIO_LIMITS]);
});

test('the exported reader is accessible, offline, escaped and carries inert replay data',()=>{
 const record=sampleReplay();
 let studio=createStudio(record);
 const id=studio.project.panels[0].id;
 const project=updateStudioPanel(studio.project,id,{title:'<script>alert("title")</script>',caption:'<img src=x onerror=alert("caption")>'});
 studio={...studio,project,provenance:buildProvenance(record,project)};
 const html=storyEvidenceHtml(studio);
 assert.match(html,/^<!doctype html>\s*<html lang="en">/);
 assert.match(html,/<meta name="viewport" content="width=device-width,initial-scale=1">/);
 assert.ok(html.includes('<ol id="panels">'));
 assert.ok(html.includes('Event provenance and source'));
 assert.ok(html.includes('Verification and evidence boundary'));
 assert.ok(html.includes('id="powerforge-replay"'));
 assert.ok(html.includes('id="powerforge-chronicle-project"'));
 assert.ok(!/<script[^>]+src=/.test(html),'no external script');
 assert.ok(!/<link[^>]+href="https?:/.test(html),'no external stylesheet');
 assert.ok(!html.includes('<script>alert("title")</script>'),'user title is escaped');
 assert.ok(!html.includes('<img src=x onerror=alert("caption")>'),'user caption is escaped');
 assert.ok(html.includes('&lt;script&gt;'));
 assert.ok(html.includes('&lt;img src=x'));
 assert.ok(html.includes('Original verified quotation'));
 assert.ok(html.includes('Not reviewed'));
});

test('Chronicle Studio page wires every workflow control exactly once',()=>{
 const html=readFileSync(new URL('../powerforge/chronicle-studio.html',import.meta.url),'utf8');
 const ids=['chronicleStudio','sourceStatus','sourceError','loadCurrent','loadSample','emptySample','importReplay','replaySummary','emptyState','workspace','eventSelect','addEvent','addHint','resetStudio','exportEvidenceHtml','exportEvidenceJson','exportProject','panelList','reviewProgress','auditBody','limitsList','editDialog','editForm','editTitle','editCaption','editNote','editArtCredit','editError','editCancel'];
 for(const id of ids){
  assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1,`#${id} appears exactly once`);
 }
 assert.ok(html.includes('aria-current="page"'));
 assert.ok(html.includes('href="chronicle-studio.html"'));
 const js=readFileSync(new URL('../powerforge/chronicle-studio-ui.js',import.meta.url),'utf8');
 for(const fn of ['createStudio(','restoreStudio(','addPanelForBlock(','updateStudioPanel(','setPanelReview(','removeStudioPanel(','storyEvidenceHtml(','evidenceExport(','buildProvenance('])assert.ok(js.includes(fn),fn+' is wired');
 const refs=[...js.matchAll(/\$\('([^']+)'\)/g)].map(match=>match[1]);
 for(const id of new Set(refs))assert.ok(ids.includes(id),`UI reference #${id} exists in the page`);
 const actionButtons=[...js.matchAll(/<button[^>]*data-panel-action[^>]*>/g)].map(match=>match[0]);
 assert.equal(actionButtons.length,3,'the panel list renders three repeated action controls');
 for(const button of actionButtons)assert.ok(button.includes('aria-label="${escapeHtml(panelActionLabel('),'each panel action has a context-rich accessible name');
});

test('the offline cache lists the studio files and every cached path exists',()=>{
 const sw=readFileSync(new URL('../service-worker.js',import.meta.url),'utf8');
 const files=JSON.parse(sw.match(/const FILES=(\[[\s\S]*?\]);/)[1]);
 for(const name of ['powerforge/chronicle-studio.html','powerforge/chronicle-studio.js','powerforge/chronicle-studio-ui.js','powerforge/chronicle-studio.css'])assert.ok(files.includes(name),name+' is cached');
 for(const name of files)assert.ok(existsSync(new URL('../'+name,import.meta.url)),name+' exists');
});

test('Chronicle Studio adds no runtime dependency and keeps the existing chronicle export valid',()=>{
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
 assert.equal(pkg.dependencies,undefined);
 assert.equal(pkg.devDependencies,undefined);
 const project=chronicleProject(sampleReplay());
 assert.equal(project.schema,'panelmancer-rebirth-v1');
 assert.ok(project.panels.every(panel=>panel.reviewed===false));
 assert.ok(clone(project));
});