import {LAB_VERSION,POLICIES,MATRIX_SIZE,configurations,simulate,verifyExperiment,filterQuery,challengeQuery} from './forge-lab-model.js';
import {RULES_VERSION} from './model.js';
export function createLabDatabase(SQL){
 const db=new SQL.Database();
 db.run('CREATE TABLE metadata (key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE experiments (id TEXT PRIMARY KEY,formA TEXT NOT NULL,formB TEXT NOT NULL,arena TEXT NOT NULL,foe TEXT NOT NULL,policy TEXT NOT NULL,result TEXT NOT NULL,hp INTEGER NOT NULL,enemyHp INTEGER NOT NULL,energy INTEGER NOT NULL,turns INTEGER NOT NULL,replay TEXT NOT NULL); CREATE TABLE actions (experiment_id TEXT NOT NULL,step INTEGER NOT NULL,action TEXT NOT NULL,hp INTEGER NOT NULL,energy INTEGER NOT NULL,enemyHp INTEGER NOT NULL,PRIMARY KEY(experiment_id,step)); CREATE INDEX action_lookup ON actions(experiment_id,action);');
 const meta=db.prepare('INSERT INTO metadata VALUES (?,?)');
 for(const [k,v] of Object.entries({schema:'powerforge-forge-lab',version:LAB_VERSION,rules:RULES_VERSION,complete:false,matrix:MATRIX_SIZE,maxActions:60,policies:POLICIES}))meta.run([k,JSON.stringify(v)]);meta.free();return db;
}
export function populateLab(db,{progress=()=>{}}={}){
 const insert=db.prepare('INSERT INTO experiments VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'),step=db.prepare('INSERT INTO actions VALUES (?,?,?,?,?,?)');let count=0,actions=0;
 try{db.run('BEGIN');for(const config of configurations()){
  const r=simulate(config);insert.run([r.id,r.formA,r.formB,r.arena,r.foe,r.policy,r.result,r.hp,r.enemyHp,r.energy,r.turns,JSON.stringify(r.replay)]);
  for(const a of r.trace){step.run([r.id,a.step,a.action,a.hp,a.energy,a.enemyHp]);actions++;}
  count++;if(count%96===0)progress(count,MATRIX_SIZE);
 }db.run('UPDATE metadata SET value = ? WHERE key = ?', ['true','complete']);db.run('COMMIT');return {experiments:count,actions};}
 catch(e){db.run('ROLLBACK');throw e;}finally{insert.free();step.free();}
}
export function queryLab(db,filters){const q=filterQuery(filters),stmt=db.prepare(q.sql),rows=[];try{stmt.bind(q.params);while(stmt.step())rows.push(stmt.getAsObject());}finally{stmt.free();}return {...q,total:rows.length,rows};}
/** Exact-scenario rows for a controlled challenge. The replay JSON is used only
 * for the no-action check; opening a result re-verifies it through selectReplay. */
export function challengeRows(db,raw){
 const q=challengeQuery(raw),stmt=db.prepare(q.sql),rows=[];
 try{stmt.bind(q.params);while(stmt.step())rows.push(stmt.getAsObject());}finally{stmt.free();}
 return rows;
}
export function selectReplay(db,id){
 if(typeof id!=='string'||id.length>150)throw Error('Invalid experiment id');
 const stmt=db.prepare('SELECT * FROM experiments WHERE id = ?');let r;
 try{stmt.bind([id]);if(!stmt.step())throw Error('Experiment not found');r=stmt.getAsObject();}finally{stmt.free();}
 r.replay=JSON.parse(r.replay);verifyExperiment(r);return r.replay;
}
/** Read the actual stored summary and ordered action trace with bound parameters. */
export function readStoredEvidence(db,id){
 if(typeof id!=='string'||id.length>150)throw Error('Invalid experiment id');
 const stmt=db.prepare('SELECT id,formA,formB,arena,foe,policy,result,hp,enemyHp,energy,turns,replay FROM experiments WHERE id = ?');
 let summary;
 try{stmt.bind([id]);if(!stmt.step())throw Error('Experiment not found');summary=stmt.getAsObject();}finally{stmt.free();}
 const steps=db.prepare('SELECT step,action,hp,energy,enemyHp FROM actions WHERE experiment_id = ? ORDER BY step ASC');
 const trace=[];
 try{steps.bind([id]);while(steps.step())trace.push(steps.getAsObject());}finally{steps.free();}
 return {summary,trace};
}
