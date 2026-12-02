/** Ashbound Road expedition comic, rebuilt only from the strict
 * powerforge-expedition-v1 replay. Every encounter, turn, health total and
 * rest/press choice is derived from replayExpedition; no saved stats are
 * trusted. Offline HTML keeps event-kind art attribution and the replay. */
import {createBattle,act,replayExpedition,carryAfter,fusionName,getFoe,getDifficulty} from './model.js';
import {SCENES,sceneFor} from './comic-art.js';

export const EXPEDITION_COMIC_SCHEMA='powerforge-expedition-comic-v1';
export const EXPEDITION_ATTRIBUTION=Object.freeze({
 art:'Scene illustrations were generated at author time with Adobe Firefly Image 5 (2026-11-30), matched only to the kind of event; they are not depictions of this battle. See ATTRIBUTION.md and MEDIA_REVIEW.json.',
 code:'PowerForge deterministic expedition replay (powerforge-expedition-v1). sql.js 1.16.0 is MIT; SQLite is public domain.',
 source:'https://github.com/kapasainitishreddy/powerforge-kiroween'
});
const clone=value=>structuredClone(value);
const snap=s=>({turn:s.turn,hp:s.hp,maxHp:s.maxHp,mana:s.mana,shield:s.shield,enemyHp:s.enemyHp,enemyMax:s.enemyMax,status:s.status});

function captureLeg(state,actions){
 const turns=[{turn:0,lines:[state.logs[0]],state:snap(state)}];
 for(const action of actions){
  if(!['strike','guard','a','b','fuse'].includes(action)||state.status!=='fighting')throw new Error('Invalid action in expedition replay.');
  const previous=state.logs;
  const next=act(state,action);
  if(next.turn===state.turn&&next.status==='fighting')throw new Error('Expedition replay attempts an unaffordable action.');
  const head=next.logs.indexOf(previous[0]);
  const added=(head<0?next.logs:next.logs.slice(0,head)).reverse();
  turns.push({turn:state.turn,lines:added.length?added:[`T${state.turn}: The turn passes without a recordable event.`],state:snap(next)});
  state=next;
 }
 return {turns,final:state};
}

/** Strict replay -> all planned encounters, per-turn states and choices. */
export function buildExpeditionComic(record){
 const result=replayExpedition(record);
 const legs=[];const markers=[];let i=0;
 for(let leg=0;leg<record.plan.length;leg++){
  const acts=[];
  while(i<record.actions.length&&!String(record.actions[i]).startsWith('@'))acts.push(record.actions[i++]);
  legs.push(acts);
  if(i<record.actions.length&&String(record.actions[i]).startsWith('@'))markers.push(record.actions[i++]);
  if(result.status!=='won'&&result.stage===leg)break;
 }
 const encounters=[];const choices=[];let carry=null;
 for(let leg=0;leg<record.plan.length;leg++){
  const plan=record.plan[leg];
  const played=leg<legs.length&&!!result.battles[leg];
  let turns=[];
  if(played){
   const battle=createBattle(record.config.formA,record.config.formB,plan.arena,plan.foe,record.rules??2,carry,record.config.difficulty);
   if(carry)battle.logs[0]+=` You carry ${battle.hp} health, ${battle.mana} energy${battle.shield?` and ${battle.shield} shield`:''} from the road.`;
   turns=captureLeg(battle,legs[leg]).turns;
  }
  const final=played?result.battles[leg]:null;
  encounters.push({
   leg:leg+1,foe:plan.foe,foeName:getFoe(plan.foe).name,arena:plan.arena,played,
   result:final?final.status:'not-reached',hp:final?final.hp:null,maxHp:final?final.maxHp:null,
   turns
  });
  if(markers[leg]&&final){
   const next=carryAfter(final,markers[leg]);
   choices.push({afterLeg:leg+1,marker:markers[leg],label:markers[leg]==='@rest'?'Bind the ember':'Press on',hp:next.hp,mana:next.mana,shield:next.shield});
   carry=next;
  }
 }
 const frames=[];
 for(const encounter of encounters){
  for(const turn of encounter.turns){
   turn.lines.forEach((text,lineIndex)=>frames.push({
    id:`leg-${encounter.leg}-turn-${turn.turn}${turn.lines.length>1?'-line-'+(lineIndex+1):''}`,
    leg:encounter.leg,turn:turn.turn,line:lineIndex+1,text,scene:sceneFor(text),state:{...turn.state}
   }));
  }
 }
 return {
  schema:EXPEDITION_COMIC_SCHEMA,
  title:`${fusionName(record.config.formA,record.config.formB)} on the Ashbound Road`,
  difficulty:getDifficulty(record.config.difficulty),
  status:result.status,
  stage:result.stage,
  encounters,
  choices,
  frames,
  attribution:{...EXPEDITION_ATTRIBUTION},
  record:clone(record)
 };
}

const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jsonScript=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');

/* Direct row renderers: small functions, explicit escaping, arrays joined into
 * markup. No nested template literals, so the exporter cannot be broken by
 * interpolation nesting or accidental script injection. */
function renderTurnLink(encounter,turn){
 return '<li><a href="#leg-'+encounter.leg+'-turn-'+turn.turn+'">Encounter '+encounter.leg+' · Turn '+turn.turn+'</a> — '+turn.state.hp+' / '+turn.state.maxHp+' health · '+escapeHtml(turn.state.status)+'</li>';
}
function renderFrameLine(text,art){
 const scene=sceneFor(text);
 const image=art?'<img class="art" src="'+art[scene]+'" alt="'+escapeHtml(SCENES[scene])+'" width="720" height="309" loading="lazy">':'';
 return image+'<p>'+escapeHtml(text)+'</p>';
}
function renderTurnFrame(encounter,turn,art){
 return [
  '<article class="frame" id="leg-'+encounter.leg+'-turn-'+turn.turn+'">',
  '<h3>Encounter '+encounter.leg+' · Turn '+turn.turn+'</h3>',
  ...turn.lines.map(text=>renderFrameLine(text,art)),
  '<p class="state">After this turn: '+turn.state.hp+' / '+turn.state.maxHp+' health · '+turn.state.mana+' energy · shield '+turn.state.shield+' · '+escapeHtml(encounter.foeName)+' '+turn.state.enemyHp+' / '+turn.state.enemyMax+' · '+escapeHtml(turn.state.status)+'</p>',
  '</article>'
 ].join('\n');
}
function renderChoice(choice){
 if(!choice)return '';
 return '<p class="choice"><strong>'+escapeHtml(choice.label)+':</strong> after encounter '+choice.afterLeg+', the next road state is '+choice.hp+' health, '+choice.mana+' energy and '+choice.shield+' shield.</p>';
}
function renderEncounter(comic,encounter,art){
 const choice=comic.choices.find(c=>c.afterLeg===encounter.leg);
 return [
  '<section class="encounter" aria-labelledby="encounter-'+encounter.leg+'-heading">',
  '<h2 id="encounter-'+encounter.leg+'-heading">Encounter '+encounter.leg+': '+escapeHtml(encounter.foeName)+'</h2>',
  '<p>'+escapeHtml(encounter.arena)+' · '+(encounter.played?escapeHtml(encounter.result)+' at '+encounter.hp+' / '+encounter.maxHp+' health':'Not reached in this record')+'</p>',
  ...(encounter.turns.length?encounter.turns.map(turn=>renderTurnFrame(encounter,turn,art)) : ['<p>No recorded turns.</p>']),
  renderChoice(choice),
  '</section>'
 ].join('\n');
}
function renderTimeline(comic){
 const links=comic.encounters.flatMap(encounter=>encounter.turns.map(turn=>renderTurnLink(encounter,turn))).join('');
 return '<nav class="timeline" id="timeline" aria-label="Jump to a recorded turn"><h2>Recorded turns</h2><ol>'+links+'</ol></nav>';
}
const CSS=[
 ':root{--bg:#0d0b16;--ink:#f4edf1;--muted:#bda4dd;--line:#7f769a;--panel:#1d1b2b;--accent:#e0c48b}',
 '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:anywhere}',
 'main{max-width:820px;margin:auto;padding:28px 18px 64px}h1,h2,h3{line-height:1.2;text-wrap:balance}h1{font-size:clamp(1.8rem,5vw,2.6rem)}a{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:4px}',
 '.skip-link{position:absolute;left:12px;top:-80px;background:#fff;color:#111;padding:12px;z-index:2}.skip-link:focus{top:12px}.muted,footer{color:var(--muted)}',
 '.timeline{border:1px solid var(--line);border-radius:14px;padding:16px;margin:18px 0}.timeline ol{columns:2;gap:28px;padding-left:22px}.timeline li{break-inside:avoid;margin:4px 0}',
 '.encounter{border-top:1px solid var(--line);margin-top:28px;padding-top:12px}.frame{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:18px;margin:14px 0}.frame h3{font-size:1rem;margin:0 0 10px}.frame p{white-space:pre-wrap}',
 '.art{display:block;width:100%;height:auto;aspect-ratio:720/309;object-fit:cover;border-radius:10px;margin:10px 0}.state,.choice{font-size:.9rem;color:var(--muted)}footer{margin-top:32px;border-top:1px solid var(--line);padding-top:18px;font-size:.9rem}',
 '@media(max-width:600px){main{padding:20px 12px 44px}.timeline ol{columns:1}.frame{padding:14px}}',
 '@media print{body{background:#fff;color:#111}.frame,.timeline{break-inside:avoid;border-color:#999}.skip-link{display:none}}',
 '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important;animation:none!important}}'
].join('\n');

/** One offline, accessible HTML file. `art` is the optional embedScenes map. */
export function expeditionComicHtml(comic,{art=null}={}){
 const status=comic.status==='won'?'The road is sealed.':comic.status==='lost'?'The road ends in defeat.':'The road is unfinished.';
 const encounters=comic.encounters.map(encounter=>renderEncounter(comic,encounter,art)).join('\n');
 return [
  '<!doctype html>',
  '<html lang="en">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="color-scheme" content="dark">',
  '<title>'+escapeHtml(comic.title)+' — verified expedition comic</title>',
  '<style>'+CSS+'</style>',
  '</head>',
  '<body>',
  '<a class="skip-link" href="#timeline">Skip to recorded turns</a>',
  '<main>',
  '<header>',
  '<p class="muted">POWERFORGE · ASHBOUND ROAD · VERIFIED EXPEDITION COMIC</p>',
  '<h1>'+escapeHtml(comic.title)+'</h1>',
  '<p>'+escapeHtml(comic.difficulty.label)+' · '+status+' Every frame is rebuilt from the strict expedition replay.</p>',
  '</header>',
  renderTimeline(comic),
  encounters,
  '<footer>',
  '<h2>Attribution and limits</h2>',
  '<p>'+escapeHtml(comic.attribution.art)+'</p>',
  '<p>'+escapeHtml(comic.attribution.code)+'</p>',
  '<p>Source: <a href="'+escapeHtml(comic.attribution.source)+'">'+escapeHtml(comic.attribution.source)+'</a></p>',
  '<p>Health and rest/press choices are recomputed from the verified action list. Scene art is event-kind illustration, not evidence of exact positions or outcomes. The embedded expedition JSON is inert data; replay it in PowerForge to verify.</p>',
  '</footer>',
  '</main>',
  '<script type="application/json" id="powerforge-expedition">'+jsonScript(comic.record)+'</script>',
  '</body>',
  '</html>'
 ].join('\n');
}