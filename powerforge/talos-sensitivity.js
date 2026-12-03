/** Talos three-citation sensitivity check: read-only, derived from a verified
 * Bell Inquest receipt only. For each canonical citation EV-05/06/07, the
 * reduced conclusion (the other two) is passed to the real case evidence gate
 * and to the real paired replay builder. A rejected conclusion grants no ward,
 * so its battle row is the existing without-evidence replay; no partial ward
 * strength is ever invented. An optional hypothetical Strike -> Guard prefix is
 * recomputed with the same builder and reported unavailable if it is refused.
 * Nothing here reads or writes storage, case logs, saves or live battles. */
import {verifyTalosReceipt} from './talos-archive.js';
import {buildBellInquest} from './bell-inquest.js';
import {validateEvidenceEffect} from './case-effect.js';
import {replayBattle} from './model.js';

export const SENSITIVITY_SCHEMA='powerforge-talos-sensitivity-v1';
export const HYPOTHETICAL_PREFIX=['strike','guard'];
export const RULE_LABEL='These are the game\u2019s rule requirements: the ward needs the full required source trail EV-05, EV-06 and EV-07. This is not a claim about real-world causality.';
/** The controlled workbench changes one factor at a time. Defaults make the
 * first Run comparison reveal a real gate rejection without extra setup. */
export const WORKBENCH_DEFAULTS=Object.freeze({timing:'recorded',treatment:'EV-05'});
export const WORKBENCH_TIMINGS=Object.freeze(['recorded','strike-guard']);
export const WORKBENCH_TREATMENTS=Object.freeze(['full','EV-05','EV-06','EV-07']);

const row=o=>({status:o.status,turn:o.turn,shield:o.shield,hp:o.hp,maxHp:o.maxHp,mana:o.mana,enemyHp:o.enemyHp,enemyMax:o.enemyMax,wardUsed:o.wardUsed,lastLog:o.log[0]});
const contrast=(a,b)=>({shield:a.shield-b.shield,hp:a.hp-b.hp,mana:a.mana-b.mana,enemyHp:a.enemyHp-b.enemyHp});

function reduce(effect,omitted){
 const keep=effect.evidenceIds.map((id,i)=>[id,effect.evidence[i]]).filter(([id])=>id!==omitted);
 return {...structuredClone(effect),evidenceIds:keep.map(([id])=>id),evidence:keep.map(([,e])=>structuredClone(e))};
}

/** Run the three gates and their replays for one action prefix. */
export function prefixSensitivity(base,effect,actions,guardIndex){
 if(Number.isInteger(guardIndex)&&guardIndex>0&&guardIndex<actions.length){
  let before;
  try{before=replayBattle({schema:base.schema,rules:base.rules,config:{...base.config},actions:actions.slice(0,guardIndex)});}
  catch(error){return {available:false,reason:'The replay builder refused this prefix: '+error.message};}
  if(before.status!=='fighting')return {available:false,reason:'The encounter ends before the Guard in this prefix, so there is no Guard result to compare.'};
 }
 const full=buildBellInquest({record:{...base,config:{...base.config},actions:[...actions]},effect,guardIndex});
 if(!full.available)return {available:false,reason:full.reason};
 const original={wardGrant:full.wardGrant,...row(full.withEvidence)};
 const withoutConclusion={wardGrant:0,...row(full.withoutEvidence)};
 const omissions=full.evidenceIds.map(omitted=>{
  const reduced=reduce(full.effect,omitted);
  let gate;
  try{validateEvidenceEffect(reduced);gate={accepted:true,reason:null};}
  catch(error){gate={accepted:false,reason:error.message};}
  const replay=buildBellInquest({record:{...base,config:{...base.config},actions:[...actions]},effect:reduced,guardIndex});
  const outcome=replay.available?{wardGrant:replay.wardGrant,...row(replay.withEvidence)}:withoutConclusion;
  return {
   omitted,
   cited:[...reduced.evidenceIds],
   gate,
   replayBuilder:{available:replay.available===true,reason:replay.available?null:replay.reason},
   ward:replay.available?'granted':'disabled',
   outcome:structuredClone(outcome),
   contrastWithOriginal:contrast(original,outcome)
  };
 });
 return {available:true,actions:[...full.actions],guardIndex:full.guardIndex,turn:full.turn,original,withoutConclusion,omissions};
}

/** Accepts receipt text or a parsed receipt; re-verifies before computing. */
export function citationSensitivity(input){
 const text=typeof input==='string'?input:JSON.stringify(input);
 const verified=verifyTalosReceipt(text);
 if(!verified.ok)return {ok:false,error:verified.error};
 const receipt=verified.receipt;
 const base=receipt.inputs.baseline;
 const effect=receipt.inputs.withEvidence.evidence;
 const recorded=prefixSensitivity(base,effect,base.actions,receipt.evidence.actionIndex);
 if(!recorded.available)return {ok:false,error:recorded.reason};
 const same=JSON.stringify(base.actions)===JSON.stringify(HYPOTHETICAL_PREFIX);
 const hypo=prefixSensitivity(base,effect,HYPOTHETICAL_PREFIX,1);
 const hypothetical=hypo.available
  ? {hypothetical:true,sameAsRecorded:same,...hypo,timing:{recorded:contrast(recorded.original,recorded.withoutConclusion),preset:contrast(hypo.original,hypo.withoutConclusion)}}
  : {hypothetical:true,sameAsRecorded:same,available:false,actions:[...HYPOTHETICAL_PREFIX],reason:hypo.reason};
 return {
  ok:true,
  report:{
   schema:SENSITIVITY_SCHEMA,
   source:{schema:receipt.schema,rules:base.rules,config:{...base.config},actions:[...base.actions],effectId:receipt.evidence.effectId,evidenceIds:[...receipt.evidence.evidenceIds],guardTurn:receipt.evidence.turn},
   ruleLabel:RULE_LABEL,
   recorded,
   hypothetical,
   limits:[
    'Derived only from a receipt that reproduced the canonical Bell Inquest computation.',
    'Each check removes one citation and passes the other two to the real case evidence gate and paired replay builder.',
    'A rejected conclusion grants no ward; its row is the existing without-evidence replay, not an estimated partial ward.',
    'The Strike then Guard prefix is hypothetical: it was not played and is recomputed by the same deterministic rules.',
    'Game rule requirements only; not evidence of real-world causality, facts or identity.'
   ]
  }
 };
}
/** Select one controlled comparison from an already computed sensitivity
 * report. This is a selector, not a second simulation: every number comes from
 * the real evidence gate and paired replay rows above. The only treatment is
 * the full canonical conclusion or exactly one omitted citation. */
export function workbenchComparison(report,{timing='recorded',treatment='full'}={}){
 if(!report||report.schema!==SENSITIVITY_SCHEMA)return {ok:false,error:'Open a verified receipt before running the controlled comparison.'};
 if(!WORKBENCH_TIMINGS.includes(timing))return {ok:false,error:'Choose recorded Guard or hypothetical Strike then Guard.'};
 if(!WORKBENCH_TREATMENTS.includes(treatment))return {ok:false,error:'Choose all three citations or exactly one omission.'};
 const block=timing==='recorded'?report.recorded:report.hypothetical;
 if(!block)return {ok:false,error:'The selected timing is not available for this receipt.'};
 if(!block.available)return {ok:false,error:block.reason,timing,unavailable:true};
 const control=block.original;
 let chosen,cited,gate,ward,omitted=null;
 if(treatment==='full'){
  chosen=control;cited=[...report.source.evidenceIds];gate={accepted:true,reason:null};ward=control.wardGrant>0?'granted':'none';
 }else{
  const row=block.omissions.find(o=>o.omitted===treatment);
  if(!row)return {ok:false,error:'The selected citation is not part of this verified receipt.'};
  chosen=row.outcome;cited=[...row.cited];gate={...row.gate};ward=row.ward;omitted=row.omitted;
 }
 return {
  ok:true,
  timing,
  timingLabel:timing==='recorded'?'Recorded Guard':'Hypothetical Strike, then Guard',
  sameAsRecorded:timing==='strike-guard'&&block.sameAsRecorded===true,
  actions:[...block.actions],
  turn:block.turn,
  guardIndex:block.guardIndex,
  fixed:{
   rules:report.source.rules,
   config:{...report.source.config},
   randomSeed:null,
   note:'Deterministic game simulation: no random seed; the same initial state, loadout, arena, foe, rules and actions are used in both runs.'
  },
  control:{...control},
  controlCited:[...report.source.evidenceIds],
  treatment:{id:treatment,omitted,cited,gate,ward,outcome:{...chosen}},
  delta:{shield:chosen.shield-control.shield,hp:chosen.hp-control.hp,mana:chosen.mana-control.mana,enemyHp:chosen.enemyHp-control.enemyHp}
 };
}
