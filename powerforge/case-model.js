/** The Thirteenth Bell: a small evidence case solved with three fixed, parameterized SQL queries. No free-form SQL. */
export const CASE_VERSION='powerforge-case-v2';
const ACCEPTED_VERSIONS=['powerforge-case-v1','powerforge-case-v2'];
export const EVIDENCE=[
 {id:'EV-01',witness:'Bellringer Orsa',place:'North Tower',hour:11,claim:'Rang twelve strokes alone.',signed:1},
 {id:'EV-02',witness:'Warden Pell',place:'Cathedral Gate',hour:12,claim:'Heard a thirteenth stroke after the twelfth.',signed:1},
 {id:'EV-03',witness:'Ledger Clerk Imre',place:'Archive',hour:12,claim:'The tower rope was cut before noon.',signed:0},
 {id:'EV-04',witness:'Bellringer Orsa',place:'South Stair',hour:12,claim:'Was at the foot of the south stair at the thirteenth stroke.',signed:1},
 {id:'EV-05',witness:'Sexton Dova',place:'North Tower',hour:12,claim:'Saw the rope cut and a second figure in the tower.',signed:1},
 {id:'EV-06',witness:'Gatekeeper Brann',place:'Cathedral Gate',hour:12,claim:'Warden Pell left the gate before the twelfth stroke and came back with soot on his hands.',signed:1},
 {id:'EV-07',witness:'Ledger Clerk Imre',place:'Archive',hour:11,claim:'Warden Pell signed out the tower key at eleven.',signed:1}
];
export const QUERIES={
 byPlace:{label:'Who was at a place?',param:'place',sql:'SELECT id,witness,hour,claim FROM evidence WHERE place = ? ORDER BY hour,id'},
 byWitness:{label:'What did a witness say?',param:'witness',sql:'SELECT id,place,hour,claim FROM evidence WHERE witness = ? ORDER BY hour,id'},
 byHour:{label:'What happened at an hour?',param:'hour',sql:'SELECT id,witness,place,claim FROM evidence WHERE hour = ? AND signed = 1 ORDER BY id'}
};
export const ID_PATTERN=/^EV-\d{2}$/;
export function validateEvidenceId(value){const id=String(value??'').trim().toUpperCase();if(!ID_PATTERN.test(id))return {ok:false,error:'Evidence IDs look like EV-01.'};if(!EVIDENCE.some(e=>e.id===id))return {ok:false,error:id+' is not in this case file.'};return {ok:true,id};}
export function buildQuery(name,value){const q=QUERIES[name];if(!q)throw Error('Unknown query');const v=q.param==='hour'?Number(value):String(value??'');if(q.param==='hour'&&!Number.isInteger(v))throw Error('Hour must be a whole number');if(typeof v==='string'&&(v.length<1||v.length>60))throw Error('Value must be 1 to 60 characters');return {sql:q.sql,params:[v]};}
/** Deduction: the rope was cut before the thirteenth stroke, so the ringer alone could not have rung it. */
export const CLUES={ropeCut:'EV-03',secondFigure:'EV-05',ringerElsewhere:'EV-04'};
export const SECOND_CLUES=['EV-05','EV-06','EV-07'];
/** Who was the second figure? Needs the case solved first, then three facts that point at one person. */
export const CULPRIT='Warden Pell';
export function timeline(found){const by=new Map();for(const id of found){const e=EVIDENCE.find(x=>x.id===id);if(!e)continue;if(!by.has(e.hour))by.set(e.hour,[]);by.get(e.hour).push(id);}return [...by.entries()].sort((a,b)=>a[0]-b[0]).map(([hour,ids])=>({hour,ids:ids.sort()}));}
export function emptyLog(){return {schema:CASE_VERSION,found:[],queries:0,solved:false,culprit:false};}
export function recordQueryResult(log,rows){const next=structuredClone(log);next.queries+=1;for(const r of rows)if(r.id&&EVIDENCE.some(e=>e.id===r.id)&&!next.found.includes(r.id))next.found.push(r.id);next.found.sort();return next;}
export function accuse(log,ids,stage=1){const picked=(Array.isArray(ids)?ids:[]).map(validateEvidenceId);if(picked.some(p=>!p.ok)||picked.length!==3)return {log,ok:false,error:'Cite exactly three valid evidence IDs.'};const set=new Set(picked.map(p=>p.id));for(const id of set)if(!log.found.includes(id))return {log,ok:false,error:id+' has not been discovered yet.'};if(set.size!==3)return {log,ok:false,error:'Cite three different IDs.'};
 if(stage===2){if(!log.solved)return {log,ok:false,error:'Solve the first question before naming the second figure.'};const good=SECOND_CLUES.every(id=>set.has(id));return good?{log:{...structuredClone(log),culprit:true},ok:true}:{log,ok:false,error:'Those facts do not point at one person.'};}
 const right=Object.values(CLUES).every(id=>set.has(id));return right?{log:{...structuredClone(log),solved:true},ok:true}:{log,ok:false,error:'Those facts do not prove the rope was cut before the thirteenth stroke.'};}
export const sceneUnlocked=log=>log.solved===true;
export const secondSceneUnlocked=log=>log.solved===true&&log.culprit===true;
export function loadLog(raw){try{const o=typeof raw==='string'?JSON.parse(raw):raw;if(!o||!ACCEPTED_VERSIONS.includes(o.schema)||!Array.isArray(o.found))return emptyLog();const found=[...new Set(o.found.filter(id=>typeof id==='string'&&EVIDENCE.some(e=>e.id===id)))].sort();const solved=o.solved===true&&Object.values(CLUES).every(id=>found.includes(id));const culprit=solved&&o.culprit===true&&SECOND_CLUES.every(id=>found.includes(id));return {schema:CASE_VERSION,found,queries:Math.max(0,Math.min(1000,Math.floor(Number(o.queries))||0)),solved,culprit};}catch{return emptyLog();}}
/** Suggest the next question: the (question, value) pair that would turn up the most facts not yet in the log. Uses the same matching rules as the SQL in QUERIES. Never returns the facts themselves. */
export function suggestQuestion(log){
 const found=new Set(Array.isArray(log?.found)?log.found:[]),missing=EVIDENCE.filter(e=>!found.has(e.id));
 if(!missing.length)return null;
 const options=[];
 for(const place of [...new Set(EVIDENCE.map(e=>e.place))])options.push({name:'byPlace',value:place,match:e=>e.place===place});
 for(const witness of [...new Set(EVIDENCE.map(e=>e.witness))])options.push({name:'byWitness',value:witness,match:e=>e.witness===witness});
 for(const hour of [...new Set(EVIDENCE.map(e=>e.hour))].sort((a,b)=>a-b))options.push({name:'byHour',value:hour,match:e=>e.hour===hour&&e.signed===1});
 let best=null;
 for(const o of options){const gain=missing.filter(o.match).length;if(gain>0&&(!best||gain>best.gain))best={name:o.name,value:o.value,gain};}
 return best&&{name:best.name,label:QUERIES[best.name].label,value:best.value,gain:best.gain};
}
/** Cite one discovered fact into the first empty slot of the active stage.
 * Pure and non-submitting: the caller decides which stage is active, and the
 * existing accuse() validation still decides whether the set proves anything.
 * Never mutates the log or slots, never overwrites, never repeats an ID. */
export function citeEvidence(log,id,slots){
 const safe=loadLog(log);
 const valid=validateEvidenceId(id);
 if(!valid.ok)return {ok:false,reason:'invalid',message:valid.error};
 const evidenceId=valid.id;
 if(!safe.found.includes(evidenceId))return {ok:false,reason:'not-found',message:evidenceId+' is not in your validated log.'};
 const values=[0,1,2].map(i=>String(slots?.[i]??''));
 if(values.some(value=>value.trim().toUpperCase()===evidenceId))return {ok:false,reason:'duplicate',message:evidenceId+' is already cited in this stage.'};
 const index=values.findIndex(value=>value.trim()==='');
 if(index<0)return {ok:false,reason:'full',message:'All three slots are full. Clear a field to cite another fact.'};
 const next=[...values];next[index]=evidenceId;
 return {ok:true,slots:next,index,message:evidenceId+' cited in slot '+(index+1)+'.'};
}
/** Portable case-log backup. The backup contains only the log, never the
 * Forge Tales effect. Imports are strict: malformed entries, unknown evidence,
 * bad versions and impossible solved/culprit claims are rejected rather than
 * silently dropped or repaired. */
export const CASE_BACKUP_SCHEMA='powerforge-case-backup-v1';
export const CASE_BACKUP_MAX=4096;
const backupKeys=['log','schema','version'];
const logKeys=['culprit','found','queries','schema','solved'];
const sameKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...keys].sort().join(',');

export function createCaseBackup(log){
 const safe=loadLog(log);
 const candidate={schema:CASE_BACKUP_SCHEMA,version:1,log:{schema:CASE_VERSION,found:[...safe.found],queries:safe.queries,solved:safe.solved,culprit:safe.culprit}};
 // Validate the canonical form too, so an export can never encode a bad claim.
 parseCaseBackup(JSON.stringify(candidate));
 return candidate;
}
export function serializeCaseBackup(log){
 const text=JSON.stringify(createCaseBackup(log),null,2);
 if(text.length>CASE_BACKUP_MAX)throw new Error('Case backup is unexpectedly large.');
 return text;
}
export function parseCaseBackup(text){
 if(typeof text!=='string'||!text.length||text.length>CASE_BACKUP_MAX)throw new Error('Case backup is empty or larger than 4 KB.');
 let data;
 try{data=JSON.parse(text);}catch{throw new Error('Case backup is not valid JSON.');}
 if(!sameKeys(data,backupKeys)||data.schema!==CASE_BACKUP_SCHEMA||data.version!==1)throw new Error('Unknown or unsupported case backup format.');
 const raw=data.log;
 if(!sameKeys(raw,logKeys)||raw.schema!==CASE_VERSION)throw new Error('Unknown or unsupported case log version.');
 if(!Array.isArray(raw.found))throw new Error('Case backup evidence must be a list.');
 const seen=new Set();
 for(const id of raw.found){
  if(typeof id!=='string'||!ID_PATTERN.test(id)||!EVIDENCE.some(e=>e.id===id))throw new Error('Case backup contains an unknown evidence ID.');
  if(seen.has(id))throw new Error('Case backup contains duplicate evidence IDs.');
  seen.add(id);
 }
 if(!Number.isInteger(raw.queries)||raw.queries<0||raw.queries>1000)throw new Error('Case backup question count is invalid.');
 if(typeof raw.solved!=='boolean'||typeof raw.culprit!=='boolean')throw new Error('Case backup conclusion flags must be true or false.');
 const found=[...raw.found].sort();
 if(raw.solved&&!Object.values(CLUES).every(id=>found.includes(id)))throw new Error('Case backup claims the case is solved without the required evidence.');
 if(raw.culprit&&(!raw.solved||!SECOND_CLUES.every(id=>found.includes(id))))throw new Error('Case backup claims the second conclusion without its prerequisites.');
 return {schema:CASE_VERSION,found,queries:raw.queries,solved:raw.solved,culprit:raw.culprit};
}
/** Cross-examine two discovered statements. Read-only: it never changes the
 * log, never accuses anyone and never reveals an undiscovered row. Authored
 * relationships exist only for a few real pairs; every other pair gets a
 * neutral instruction to compare times and sources. */
const RELATIONSHIPS={
 'EV-03|EV-05':'The unsigned clerk and the signed sexton both describe the cut rope. This corroborates the cut, but it does not establish who made it.',
 'EV-04|EV-05':'Orsa places the ringer on the south stair while Dova reports another figure in the tower. Compare the timing and locations; this is not a verdict.',
 'EV-06|EV-07':'Brann’s account of the sooty return follows Imre’s key record. It is a lead for an accusation, not a verdict.'
};
const pairKey=(a,b)=>[a,b].sort().join('|');
export function crossExamine(log,firstId,secondId){
 const safe=loadLog(log);
 const first=validateEvidenceId(firstId),second=validateEvidenceId(secondId);
 if(!first.ok||!second.ok)return {ok:false,error:'Choose two discovered statements.'};
 if(first.id===second.id)return {ok:false,error:'Choose two different statements.'};
 if(!safe.found.includes(first.id)||!safe.found.includes(second.id))return {ok:false,error:'Both statements must be discovered in your log.'};
 const a=EVIDENCE.find(e=>e.id===first.id),b=EVIDENCE.find(e=>e.id===second.id);
 const relationship=RELATIONSHIPS[pairKey(first.id,second.id)]||'No authored relationship for this pair. Compare the times and sources; a shared hour is not proof.';
 return {ok:true,first:{...a},second:{...b},relationship,authored:!!RELATIONSHIPS[pairKey(first.id,second.id)]};
}
/** Optional three-question reconstruction workbench. Read-only: answers test
 * what the reports support, never objective truth or who is guilty. Locked
 * states expose only the required IDs, never witness names or claims. */
export const RECONSTRUCTIONS=[
 {
  id:'cut-before-stair',first:'EV-03',second:'EV-04',answer:'first',
  question:'Which statement describes the earlier event?',
  explanation:'EV-03 reports the rope cut before noon; EV-04 places Orsa on the south stair at the thirteenth stroke, after twelve. The reports support that order; they do not identify who cut the rope.'
 },
 {
  id:'key-before-stroke',first:'EV-07',second:'EV-02',answer:'first',
  question:'Which statement describes the earlier event?',
  explanation:'EV-07 records Pell signing out the key at eleven; EV-02 places the thirteenth stroke after twelve. The key came first in the record, not proof of who rang the bell.'
 },
 {
  id:'same-hour-order',first:'EV-01',second:'EV-07',answer:'undetermined',
  question:'Which statement describes the earlier event?',
  explanation:'Both statements are recorded at eleven. The log gives no finer order, so assuming one would go beyond the reports.'
 }
];

export function reconstructionState(log){
 const safe=loadLog(log);
 return RECONSTRUCTIONS.map(r=>{
  const missing=[r.first,r.second].filter(id=>!safe.found.includes(id));
  if(missing.length)return {id:r.id,unlocked:false,missing,message:missing.length===2?`Locked: discover ${r.first} and ${r.second} in the case log.`:`Locked: ${missing[0]} has not been discovered yet.`};
  const first=EVIDENCE.find(e=>e.id===r.first),second=EVIDENCE.find(e=>e.id===r.second);
  return {id:r.id,unlocked:true,first:{...first},second:{...second},question:r.question};
 });
}

export function checkReconstruction(log,id,choice){
 const state=reconstructionState(log).find(item=>item.id===id);
 if(!state)return {ok:false,error:'Unknown reconstruction.'};
 if(!state.unlocked)return {ok:false,unlocked:false,error:state.message};
 if(!['first','second','undetermined'].includes(choice))return {ok:false,error:'Choose an answer first.'};
 const rule=RECONSTRUCTIONS.find(item=>item.id===id);
 const correct=choice===rule.answer;
 return {ok:true,unlocked:true,correct,answer:rule.answer,message:(correct?'Supported: ':'Not supported: ')+rule.explanation};
}