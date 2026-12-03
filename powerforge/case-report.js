/** The Thirteenth Bell: a readable, shareable text report built only from the
 * saved case log. No network, no storage writes, no hidden facts and no
 * conclusion that has not been verified by the case model. */
import {EVIDENCE,loadLog,timeline,sceneUnlocked,secondSceneUnlocked} from './case-model.js';
import {caseConclusion} from './case-effect.js';

export const CASE_REPORT_FILENAME='powerforge-case-report.txt';

/** Return {ok:false,message} for an empty log, or {ok:true,text,count,queries}. */
export function caseReport(log){
 const safe=loadLog(log);
 if(!safe.found.length&&safe.queries===0)return {ok:false,message:'No case progress to report yet. Ask a question first.'};
 const byHour=timeline(safe.found);
 const lines=[
  'THE THIRTEENTH BELL — Case report',
  '================================',
  `Discovered facts: ${safe.found.length} of ${EVIDENCE.length} · Questions asked: ${safe.queries}`,
  ''
 ];
 for(const {hour,ids} of byHour){
  lines.push(`${hour}:00`);
  for(const id of ids){
   const e=EVIDENCE.find(item=>item.id===id);
   lines.push(`  ${id} · ${e.witness} · ${e.place} · "${e.claim}" · ${e.signed?'signed':'unsigned'}`);
  }
  lines.push('');
 }
 lines.push('Verified conclusions');
 lines.push('--------------------');
 if(sceneUnlocked(safe)){
  lines.push('Stage 1: the rope was cut before the thirteenth stroke.');
  if(secondSceneUnlocked(safe)){
   const effect=caseConclusion(safe);
   lines.push('Stage 2: Warden Pell was the second figure beside the cut rope.');
   if(effect)lines.push(`Case effect available in Forge Tales: ${effect.title} — ${effect.mechanic}`);
  }
 }else{
  lines.push('No conclusion verified yet.');
 }
 lines.push('');
 lines.push('Generated locally from the saved case log. Only discovered facts are listed.');
 return {ok:true,text:lines.join('\n'),count:safe.found.length,queries:safe.queries};
}