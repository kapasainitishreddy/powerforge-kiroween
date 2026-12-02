/** The Thirteenth Bell -> Forge Tales evidence effect.
 * The only effect is derived from the case's real second conclusion: the three
 * discovered statements EV-05/06/07 that identify Warden Pell as the second
 * figure. No free-form clue, absolute modifier, or user-authored evidence text
 * is accepted. The effect is a fixed, validated rule object; combat replays
 * re-validate it instead of trusting saved stats. */
import {EVIDENCE,SECOND_CLUES,loadLog,secondSceneUnlocked} from './case-model.js';

export const CASE_EFFECT_SCHEMA='powerforge-case-effect-v1';
export const CASE_EFFECT_KEY='kiroween.powerforge.caseEffect.v1';
export const CASE_EFFECT_ID='warden-cut-rope-timing';
export const CASE_EFFECT_TITLE='The cut-rope timing';
export const CASE_EFFECT_CONCLUSION='Warden Pell was the second figure beside the cut rope.';
export const CASE_EFFECT_MECHANIC='The first Guard in the warded encounter adds 12 extra shield.';
export const CASE_EFFECT_SHIELD=12;
const FIELDS=['schema','id','title','conclusion','evidenceIds','evidence','shieldBonus','mechanic'];
const expectedEvidence=()=>SECOND_CLUES.map(id=>({...EVIDENCE.find(e=>e.id===id)}));

/** A solved stage-2 case produces the one fixed effect. Anything else is null. */
export function caseConclusion(log){
 const safe=loadLog(log);
 if(!secondSceneUnlocked(safe))return null;
 return {
  schema:CASE_EFFECT_SCHEMA,
  id:CASE_EFFECT_ID,
  title:CASE_EFFECT_TITLE,
  conclusion:CASE_EFFECT_CONCLUSION,
  evidenceIds:[...SECOND_CLUES],
  evidence:expectedEvidence(),
  shieldBonus:CASE_EFFECT_SHIELD,
  mechanic:CASE_EFFECT_MECHANIC
 };
}

/** Strict shape and exact-content validation for replays and imports. Unknown
 * fields (including an attempted absolute modifier) are rejected; the caller
 * uses this normalized copy, never the raw object. */
export function validateEvidenceEffect(effect){
 if(!effect||typeof effect!=='object'||Array.isArray(effect))throw new Error('Invalid case evidence effect.');
 if(Object.keys(effect).some(key=>!FIELDS.includes(key)))throw new Error('Unexpected case evidence field.');
 if(effect.schema!==CASE_EFFECT_SCHEMA||effect.id!==CASE_EFFECT_ID)throw new Error('Unknown case evidence effect.');
 if(effect.title!==CASE_EFFECT_TITLE||effect.conclusion!==CASE_EFFECT_CONCLUSION||effect.mechanic!==CASE_EFFECT_MECHANIC)throw new Error('Case evidence text does not match the case file.');
 if(effect.shieldBonus!==CASE_EFFECT_SHIELD)throw new Error('Case evidence cannot set an absolute combat value.');
 if(JSON.stringify(effect.evidenceIds)!==JSON.stringify(SECOND_CLUES))throw new Error('Case evidence must cite EV-05, EV-06 and EV-07.');
 if(JSON.stringify(effect.evidence)!==JSON.stringify(expectedEvidence()))throw new Error('Case evidence rows do not match the case file.');
 return {schema:CASE_EFFECT_SCHEMA,id:CASE_EFFECT_ID,title:CASE_EFFECT_TITLE,conclusion:CASE_EFFECT_CONCLUSION,evidenceIds:[...SECOND_CLUES],evidence:expectedEvidence(),shieldBonus:CASE_EFFECT_SHIELD,mechanic:CASE_EFFECT_MECHANIC};
}