/** Cross-technology proof for Frankenstein: two real integration contracts. */
import {replayBattle} from './model.js';
import {chronicleProject} from './chronicle.js';
import {audit} from '../panelmancer/rebirth/model.js';
import {parseTale,startTale,step,replayTale,TALE_SCHEMA} from './tales.js';

export const EXAMPLE_REPLAY = Object.freeze({
  schema:'powerforge-replay-v1',
  config:Object.freeze({formA:'created',formB:'revenant',arena:'graveyard'}),
  actions:Object.freeze(['guard','fuse','strike','a','guard','fuse','strike','b'])
});

/** The rule engine is the authority; the publication adapter cannot invent turn logs. */
export function verifyBattleToStoryboard(record=EXAMPLE_REPLAY) {
  const battle=replayBattle(record);
  const project=chronicleProject(record);
  const review=audit(project);
  const references=project.panels.map(panel=>{
    const block=project.source.blocks.find(item=>item.id===panel.evidence.blockId);
    const quote=block?.text.slice(panel.evidence.start,panel.evidence.end);
    if(!block||quote!==panel.evidence.quote||quote!==panel.caption)
      throw new Error('Storyboard passage does not match the replayed combat source.');
    return {panel:panel.title,sourceBlock:block.id,exactQuote:quote,reviewed:panel.reviewed};
  });
  if(!references.length)throw new Error('No provenance-linked storyboard panels were generated.');
  return {
    contract:'Deterministic combat -> validated source-cited storyboard',
    actionCount:record.actions.length,
    outcome:battle.status,
    remainingHealth:battle.hp,
    verifiedQuoteCount:references.length,
    editorialReviewRequired:review.blockers.length>0,
    provenance:references
  };
}

/** Re-run a replay on fresh state and prove an unsupported action is rejected. */
export function verifyReplayIntegrity(record=EXAMPLE_REPLAY) {
  const first=replayBattle(record);
  const second=replayBattle(JSON.parse(JSON.stringify(record)));
  const deterministic=JSON.stringify(first)===JSON.stringify(second);
  const tampered={...record,actions:[...record.actions]};
  if(!tampered.actions.length)tampered.actions.push('__tampered_invalid_action__');
  else tampered.actions[0]='__tampered_invalid_action__';
  let invalidActionRejected=false;
  try{replayBattle(tampered);}catch{invalidActionRejected=true;}
  if(!deterministic)throw new Error('Identical replay inputs produced different battle states.');
  if(!invalidActionRejected)throw new Error('The replay engine accepted an unsupported action.');
  return {
    contract:'Deterministic replay and fail-closed invalid-action check',
    actionCount:record.actions.length,
    outcome:first.status,
    finalHealth:first.hp,
    deterministic,
    invalidActionRejected,
    finalTurn:first.turn
  };
}

/** Genuine Twine 1-format passage tags configure fights; results route back to the story. */
export function verifyStoryCombatBridge(twineHtml) {
  const tale=parseTale(twineHtml);
  const actions=[
    {type:'go',to:'Stair'},
    {type:'go',to:'Glass'},
    {type:'pair',a:'wraith',b:'banshee'}
  ];
  let state=startTale(tale);
  for(const input of actions)state=step(tale,state,input);
  if(state.mode!=='fighting'||state.battle.foe!=='warden'||state.battle.arena!=='crypt')
    throw new Error('The source passage did not configure the expected encounter.');
  const setup={grantedSouls:[...state.party],foe:state.battle.foe,arena:state.battle.arena};
  while(state.mode==='fighting'&&actions.length<90){
    const action={type:'act',action:state.battle.mana>=31?'fuse':'guard'};
    state=step(tale,state,action);
    actions.push(action);
  }
  if(state.mode==='fighting')throw new Error('Combat did not terminate within the demonstration guard.');
  const verified=replayTale(tale,{schema:TALE_SCHEMA,steps:actions});
  if(JSON.stringify(verified)!==JSON.stringify(state))
    throw new Error('Story and combat replay disagreed.');
  return {
    contract:'Twine 1 passages -> authorized battle -> result-dependent story passage',
    title:tale.title,
    setup,
    actionCount:actions.length,
    combatOutcome:state.fights.at(-1)?.result,
    routedPassage:state.passage,
    replayVerified:true
  };
}
