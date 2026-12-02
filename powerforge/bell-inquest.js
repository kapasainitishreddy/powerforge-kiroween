/** Paired Bell Inquest: the same recorded Mirror Warden encounter, loadout and
 * actions through the first Guard, replayed twice — once with the validated
 * Thirteenth Bell conclusion and once without it. Both rows come from the
 * existing deterministic combat APIs; nothing is hard-coded and neither the
 * live tale state nor the recorded replay is mutated. */
import {createBattle,act,replayBattle,RULES_VERSION} from './model.js';
import {validateEvidenceEffect} from './case-effect.js';
import {replayTale,startTale,step} from './tales.js';

export const INQUEST_SCHEMA='powerforge-bell-inquest-v1';
const ACTIONS=['strike','guard','a','b','fuse'];
const unavailable=reason=>({available:false,reason});
const clone=value=>structuredClone(value);

function replayWithEvidence(record,effect){
 let state=createBattle(record.config.formA,record.config.formB,record.config.arena,record.config.foe||'colossus',record.rules??1,null,'ashen',effect);
 for(const action of record.actions){
  if(!ACTIONS.includes(action)||state.status!=='fighting')throw new Error('Invalid action in replay.');
  const next=act(state,action);
  if(next.turn===state.turn&&next.status==='fighting')throw new Error('Replay attempts an unaffordable action.');
  state=next;
 }
 return state;
}
/** Compare combat state without the fields the evidence effect owns. */
function fingerprint(state){
 const {logs,evidence,evidenceWard,evidenceWardUsed,...rest}=state;
 return JSON.stringify(rest);
}
function outcome(state){
 return {
  status:state.status,
  turn:state.turn,
  hp:state.hp,
  maxHp:state.maxHp,
  mana:state.mana,
  shield:state.shield,
  enemyHp:state.enemyHp,
  enemyMax:state.enemyMax,
  wardUsed:state.evidenceWardUsed===true,
  log:state.logs.slice(0,8)
 };
}

/** Build the paired comparison from a baseline replay and the validated effect.
 * guardIndex must be the first Guard; both runs use exactly the same prefix. */
export function buildBellInquest({record,effect,guardIndex}={}){
 try{
  if(!record||record.schema!=='powerforge-replay-v1'||!record.config||!Array.isArray(record.actions))return unavailable('The encounter record is missing or malformed.');
  const validEffect=validateEvidenceEffect(effect);
  if(record.config.foe!=='warden'||record.config.arena!=='crypt')return unavailable('The paired inquest is only for the Mirror Warden in the crypt.');
  if(!Number.isInteger(guardIndex)||guardIndex<0||guardIndex>=record.actions.length)return unavailable('The first Guard is not in this record.');
  if(record.actions[guardIndex]!=='guard'||record.actions.slice(0,guardIndex).includes('guard'))return unavailable('The comparison must end at the first Guard.');
  const actions=record.actions.slice(0,guardIndex+1);
  const baselineRecord={schema:'powerforge-replay-v1',rules:record.rules,config:{...record.config},actions:[...actions]};
  const baseline=replayBattle(baselineRecord);
  const withState=replayWithEvidence(baselineRecord,validEffect);
  if(!withState.evidenceWardUsed)return unavailable('The validated ward did not trigger on the first Guard.');
  const prefix=actions.slice(0,-1);
  const preBaseline=replayBattle({...baselineRecord,actions:prefix});
  const preWith=replayWithEvidence({...baselineRecord,actions:prefix},validEffect);
  if(fingerprint(preBaseline)!==fingerprint(preWith))return unavailable('The two replays diverge before the first Guard.');
  const turn=preWith.turn;
  const withOutcome=outcome(withState),withoutOutcome=outcome(baseline);
  return {
   available:true,
   schema:INQUEST_SCHEMA,
   rules:record.rules??1,
   config:{...record.config},
   actions:[...actions],
   guardIndex,
   turn,
   effect:clone(validEffect),
   evidenceIds:[...validEffect.evidenceIds],
   wardGrant:validEffect.shieldBonus,
   preGuardVerified:true,
   withEvidence:withOutcome,
   withoutEvidence:withoutOutcome,
   delta:{shield:withOutcome.shield-withoutOutcome.shield,hp:withOutcome.hp-withoutOutcome.hp,mana:withOutcome.mana-withoutOutcome.mana,enemyHp:withOutcome.enemyHp-withoutOutcome.enemyHp}
  };
 }catch(error){
  return unavailable(error.message||'The paired replay could not be verified.');
 }
}

/** Find the latest evidence-bearing Mirror Warden pair in a valid tale record
 * and build the comparison only once its first Guard exists. Pure: replayTale
 * validates the whole record, and no state is changed. */
export function inquestFromTaleRecord(tale,record){
 try{
  replayTale(tale,record);
  let state=startTale(tale),candidate=null;
  for(const input of record.steps){
   const passage=tale.passages[state.passage];
   if(input.type==='pair'){
    const effect=input.evidence==null?null:validateEvidenceEffect(input.evidence);
    candidate=effect&&passage?.battle?.foe==='warden'&&passage?.battle?.arena==='crypt'
     ? {config:{formA:input.a,formB:input.b,arena:passage.battle.arena,foe:passage.battle.foe},effect,actions:[],guardIndex:-1}
     : null;
   }else if(input.type==='act'&&candidate){
    candidate.actions.push(input.action);
    if(input.action==='guard'&&candidate.guardIndex<0)candidate.guardIndex=candidate.actions.length-1;
   }
   state=step(tale,state,input);
  }
  if(!candidate)return {available:false,hidden:true,reason:'No validated Thirteenth Bell conclusion is attached to a Mirror Warden encounter.'};
  if(candidate.guardIndex<0)return {available:false,hidden:false,reason:'The bellkeeper waits for the first Guard in the warded encounter.'};
  const actions=candidate.actions.slice(0,candidate.guardIndex+1);
  return buildBellInquest({
   record:{schema:'powerforge-replay-v1',rules:RULES_VERSION,config:candidate.config,actions},
   effect:candidate.effect,
   guardIndex:candidate.guardIndex
  });
 }catch(error){
  return {available:false,hidden:false,reason:error.message||'The recorded tale could not be verified.'};
 }
}

/** Small reproducible JSON receipt with both replay inputs and outcomes. */
export function bellInquestReceipt(inquest){
 if(!inquest?.available)throw new Error('No verified Bell Inquest is available.');
 return {
  schema:INQUEST_SCHEMA,
  title:'The Thirteenth Stroke, heard twice',
  framing:'The bellkeeper hears the same thirteenth stroke twice, once for each version of testimony.',
  inputs:{
   baseline:{schema:'powerforge-replay-v1',rules:inquest.rules,config:{...inquest.config},actions:[...inquest.actions]},
   withEvidence:{schema:'powerforge-replay-v1',rules:inquest.rules,config:{...inquest.config},actions:[...inquest.actions],evidence:clone(inquest.effect)},
   withoutEvidence:{schema:'powerforge-replay-v1',rules:inquest.rules,config:{...inquest.config},actions:[...inquest.actions]}
  },
  evidence:{effectId:inquest.effect.id,evidenceIds:[...inquest.evidenceIds],turn:inquest.turn,actionIndex:inquest.guardIndex,wardGrant:inquest.wardGrant},
  outcomes:{withEvidence:clone(inquest.withEvidence),withoutEvidence:clone(inquest.withoutEvidence),postStrikeDelta:{...inquest.delta}},
  provenance:{
   entity:'The Thirteenth Bell conclusion EV-05/06/07 and the recorded encounter',
   activity:'Two deterministic replays of the same loadout and action prefix through the first Guard',
   agent:'PowerForge rules engine; player-selected loadout and actions'
  },
  limits:[
   'Paired deterministic game simulation, not an empirical causal estimate.',
   'Only the first Guard and its immediate post-strike state are compared; later turns are not simulated.',
   'The +12 ward grant is a rule input; post-strike shield and health are outcomes after the same enemy response.',
   'The comparison is unavailable if the evidence, replay, loadout or action prefix is invalid or incomplete.'
  ]
 };
}

/** Recompute a receipt and prove its outcomes still match. */
export function verifyBellInquestReceipt(receipt){
 if(!receipt||receipt.schema!==INQUEST_SCHEMA||!receipt.inputs?.baseline||!receipt.inputs?.withEvidence)throw new Error('Unsupported Bell Inquest receipt.');
 const fresh=bellInquestReceipt(buildBellInquest({
  record:receipt.inputs.baseline,
  effect:receipt.inputs.withEvidence.evidence,
  guardIndex:receipt.evidence?.actionIndex
 }));
 if(JSON.stringify(fresh.outcomes)!==JSON.stringify(receipt.outcomes))throw new Error('Receipt outcomes do not match the paired replay.');
 if(JSON.stringify(fresh.evidence)!==JSON.stringify(receipt.evidence))throw new Error('Receipt evidence does not match the paired replay.');
 return {verified:true,receipt:fresh};
}