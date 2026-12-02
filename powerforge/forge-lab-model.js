import {forms,foes,getForm,createBattle,act,replayBattle,RULES_VERSION} from './model.js';
export const LAB_VERSION=1;
export const POLICIES=Object.freeze({
 'fuse-strike':'Fuse once, then strike',
 'fuse-guard':'Fuse when affordable, otherwise guard',
 'first-guard':'First ability when affordable, otherwise guard',
 'second-guard':'Second ability when affordable, otherwise guard'
});
export const ARENAS=['graveyard','storm','crypt'];
export const MATRIX_SIZE=forms.length*forms.length*ARENAS.length*Object.keys(foes).length*Object.keys(POLICIES).length;
export function* configurations(){for(const a of forms)for(const b of forms)for(const arena of ARENAS)for(const foe of Object.keys(foes))for(const policy of Object.keys(POLICIES))yield {formA:a.id,formB:b.id,arena,foe,policy};}
export function simulate(config){
 if(!Object.hasOwn(POLICIES,config.policy))throw Error('Unknown policy');
 let state=createBattle(config.formA,config.formB,config.arena,config.foe),fused=false;
 const actions=[],trace=[];
 while(state.status==='fighting'&&actions.length<60){
  let action='guard';
  if(config.policy==='fuse-strike')action=!fused&&!state.sealed&&state.mana>=31?'fuse':'strike';
  if(config.policy==='fuse-guard')action=!state.sealed&&state.mana>=31?'fuse':'guard';
  if(config.policy==='first-guard')action=state.mana>=getForm(state.formA).cost?'a':'guard';
  if(config.policy==='second-guard')action=state.mana>=getForm(state.formB).cost?'b':'guard';
  const next=act(state,action);
  if(next.turn===state.turn&&next.status==='fighting')throw Error('Policy attempted illegal action');
  actions.push(action);fused||=action==='fuse';state=next;
  trace.push({step:actions.length,action,hp:state.hp,energy:state.mana,enemyHp:state.enemyHp});
 }
 const replay={schema:'powerforge-replay-v1',rules:RULES_VERSION,config:{formA:config.formA,formB:config.formB,arena:config.arena,foe:config.foe},actions};
 const row={id:[config.formA,config.formB,config.arena,config.foe,config.policy].join(':'),...config,result:state.status==='fighting'?'timeout':state.status,hp:state.hp,enemyHp:state.enemyHp,energy:state.mana,turns:actions.length,replay,trace};
 verifyExperiment(row);verifyTrace(row);return row;
}
export function verifyExperiment(row){
 const state=replayBattle(row.replay);
 if(row.replay.rules!==RULES_VERSION||row.turns!==row.replay.actions.length||row.turns>60||row.hp!==state.hp||row.enemyHp!==state.enemyHp||row.energy!==state.mana||row.result!==(state.status==='fighting'?'timeout':state.status))throw Error('Experiment failed replay verification');
 for(const k of ['formA','formB','arena','foe'])if(row[k]!==row.replay.config[k])throw Error('Configuration mismatch');
 return state;
}
export function filterQuery(filters={}){
 const clauses=[],params=[];
 for(const [key,allowed] of [['foe',Object.keys(foes)],['arena',ARENAS],['result',['won','lost','timeout']],['policy',Object.keys(POLICIES)]]){
  const value=filters[key];if(value===undefined||value==='')continue;
  if(!allowed.includes(value))throw Error('Invalid '+key+' filter');clauses.push('e.'+key+' = ?');params.push(value);
 }
 const hp=Number(filters.minHp??0);if(!Number.isInteger(hp)||hp<0||hp>108)throw Error('Minimum health must be 0 to 108');
 clauses.push('e.hp >= ?');params.push(hp);
 if(filters.noAction){if(!['strike','guard','a','b','fuse'].includes(filters.noAction))throw Error('Invalid action filter');clauses.push('NOT EXISTS (SELECT 1 FROM actions a WHERE a.experiment_id = e.id AND a.action = ?)');params.push(filters.noAction);}
 return {sql:'SELECT e.id, e.formA, e.formB, e.arena, e.foe, e.policy, e.result, e.hp, e.enemyHp, e.turns FROM experiments e WHERE '+clauses.join(' AND ')+' ORDER BY e.hp DESC, e.turns ASC, e.id ASC',params};
}

/** Kiro-assisted step-verifier design, reviewed and corrected before use. */
export function verifyTrace(row){
 if(!row||!Array.isArray(row.trace))throw Error('Invalid trace');
 // Validate rules, shape, action legality and terminal boundaries before replaying steps.
 replayBattle(row.replay);
 if(row.trace.length!==row.replay.actions.length||row.trace.length>60)throw Error('Trace length mismatch');
 const {config,rules,actions}=row.replay;
 let state=createBattle(config.formA,config.formB,config.arena,config.foe||'colossus',rules??1);
 for(let i=0;i<actions.length;i++){
  const t=row.trace[i];
  if(!t||typeof t!=='object'||Array.isArray(t)||!['step','action','hp','energy','enemyHp'].every(k=>Object.hasOwn(t,k)))throw Error('Malformed trace step');
  if(t.step!==i+1||t.action!==actions[i])throw Error('Trace order/action mismatch');
  state=act(state,actions[i]);
  if(t.hp!==state.hp||t.energy!==state.mana||t.enemyHp!==state.enemyHp)throw Error('Trace statistics mismatch');
 }
 return true;
}

/** Compare the stored SQLite summary and ordered trace with the existing simulator. Never trusts stored statistics. */
export function inspectEvidence(stored,trace){
 const storedResult={id:stored.id,turns:stored.turns,result:stored.result};
 let replay;
 try{replay=typeof stored.replay==='string'?JSON.parse(stored.replay):stored.replay;}catch{return {stored:storedResult,reproduced:null,verified:false,mismatch:'Stored replay JSON is unreadable',traceDetail:null};}
 if(!replay||!Array.isArray(replay.actions))return {stored:storedResult,reproduced:null,verified:false,mismatch:'Stored replay is malformed',traceDetail:null};
 const row={...stored,replay,trace};
 let state=null,summaryError='',traceError='';
 try{state=verifyExperiment(row);}catch(e){summaryError=e.message;}
 try{verifyTrace(row);}catch(e){traceError=e.message;}
 if(!state)try{state=replayBattle(replay);}catch{}
 const expectedId=state&&Object.hasOwn(POLICIES,stored.policy)?[replay.config.formA,replay.config.formB,replay.config.arena,replay.config.foe,stored.policy].join(':'):null;
 const reproduced=state?{id:expectedId,turns:replay.actions.length,result:state.status==='fighting'?'timeout':state.status,hp:state.hp,enemyHp:state.enemyHp,energy:state.mana}:null;
 const first=Array.isArray(trace)&&trace.length?trace[0]:null;
 let reproducedStep=null;
 if(first&&replay.actions.length){
  try{let s=createBattle(replay.config.formA,replay.config.formB,replay.config.arena,replay.config.foe||'colossus',replay.rules??1);s=act(s,replay.actions[0]);reproducedStep={step:1,action:replay.actions[0],hp:s.hp,energy:s.mana,enemyHp:s.enemyHp};}catch{}
 }
 const mismatch=summaryError||traceError||(stored.id!==expectedId?'Experiment ID does not match the replay configuration and policy.':null);
 return {stored:storedResult,reproduced,verified:!mismatch,mismatch,traceDetail:first?{step:first.step,action:first.action,stored:{hp:first.hp,energy:first.energy,enemyHp:first.enemyHp},reproduced:reproducedStep}:null};
}
/** Bounded structured balance challenge. The scenario is fixed; only the
 * declared policy varies. The matrix is the controlled simulation, not a
 * search of all possible move sequences. */
export const CHALLENGE_LIMITS=Object.freeze({minHp:{min:0,max:108},maxTurns:{min:1,max:60}});
export function validateChallenge(raw={}){
 const formA=String(raw.formA??''),formB=String(raw.formB??'');
 if(!forms.some(f=>f.id===formA)||!forms.some(f=>f.id===formB))throw Error('Choose two valid souls for the challenge.');
 if(!ARENAS.includes(raw.arena))throw Error('Choose a valid arena.');
 if(!Object.hasOwn(foes,raw.foe))throw Error('Choose a valid opponent.');
 const policy=raw.policy??'any';
 if(policy!=='any'&&!Object.hasOwn(POLICIES,policy))throw Error('Choose a declared policy.');
 const minHp=Number(raw.minHp??0),maxTurns=Number(raw.maxTurns??60);
 if(!Number.isInteger(minHp)||minHp<CHALLENGE_LIMITS.minHp.min||minHp>CHALLENGE_LIMITS.minHp.max)throw Error('Minimum health must be 0 to 108.');
 if(!Number.isInteger(maxTurns)||maxTurns<CHALLENGE_LIMITS.maxTurns.min||maxTurns>CHALLENGE_LIMITS.maxTurns.max)throw Error('Maximum turns must be 1 to 60.');
 const noAction=String(raw.noAction??'');
 if(noAction&&!['strike','guard','a','b','fuse'].includes(noAction))throw Error('Invalid forbidden action.');
 return {formA,formB,arena:raw.arena,foe:raw.foe,policy,minHp,maxTurns,noAction,result:'won'};
}
/** Parameterized SQL for the exact scenario. All four policies are returned so
 * the comparison is controlled; the selected policy is evaluated in JS. */
export function challengeQuery(raw){
 const challenge=validateChallenge(raw);
 return {challenge,sql:'SELECT e.id, e.formA, e.formB, e.arena, e.foe, e.policy, e.result, e.hp, e.enemyHp, e.energy, e.turns, e.replay FROM experiments e WHERE e.formA = ? AND e.formB = ? AND e.arena = ? AND e.foe = ? ORDER BY e.policy ASC',params:[challenge.formA,challenge.formB,challenge.arena,challenge.foe]};
}
export function evaluateChallenge(raw,rows){
 const challenge=validateChallenge(raw);
 const evaluated=(Array.isArray(rows)?rows:[]).map(row=>{
  let actions=[];
  try{actions=JSON.parse(row.replay).actions;}catch{}
  const checks={
   policy:challenge.policy==='any'||row.policy===challenge.policy,
   won:row.result==='won',
   hp:row.hp>=challenge.minHp,
   turns:row.turns<=challenge.maxTurns,
   noAction:!challenge.noAction||!actions.includes(challenge.noAction)
  };
  const reasons=[];
  if(!checks.policy)reasons.push('not the selected policy');
  if(!checks.won)reasons.push('did not win');
  if(!checks.hp)reasons.push(`below ${challenge.minHp} HP`);
  if(!checks.turns)reasons.push(`over ${challenge.maxTurns} turns`);
  if(!checks.noAction)reasons.push(`used ${challenge.noAction}`);
  return {id:row.id,policy:row.policy,policyLabel:POLICIES[row.policy],result:row.result,hp:row.hp,turns:row.turns,pass:Object.values(checks).every(Boolean),reasons};
 });
 const qualifying=evaluated.filter(row=>row.pass).sort((a,b)=>b.hp-a.hp||a.turns-b.turns||a.id.localeCompare(b.id));
 return {
  challenge,
  scenario:{formA:challenge.formA,formB:challenge.formB,arena:challenge.arena,foe:challenge.foe},
  pass:qualifying.length>0,
  qualifying:qualifying.map(row=>row.id),
  rows:evaluated,
  limits:[
   `Scenario fixed: ${challenge.formA} × ${challenge.formB}, ${challenge.arena}, ${challenge.foe}.`,
   `Policy: ${challenge.policy==='any'?'any of the four declared policies':POLICIES[challenge.policy]}.`,
   `Goal: win with at least ${challenge.minHp} health in at most ${challenge.maxTurns} turns${challenge.noAction?`, never using ${challenge.noAction}`:''}.`,
   'The four policies are fixed. This is not a search of every move sequence, proof of optimal play, or a player win-probability estimate.'
  ]
 };
}