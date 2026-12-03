import {EVIDENCE,buildQuery} from './case-model.js';
let db=null;
self.onmessage=async ({data})=>{
 try{
  if(data.type==='init'){
   const {default:initSqlJs}=await import('./sql-wasm.js');
   const SQL=await initSqlJs({locateFile:()=>new URL('./sql-wasm.wasm',import.meta.url).href});
   db=new SQL.Database();db.run('CREATE TABLE evidence (id TEXT PRIMARY KEY,witness TEXT,place TEXT,hour INTEGER,claim TEXT,signed INTEGER)');
   const ins=db.prepare('INSERT INTO evidence VALUES (?,?,?,?,?,?)');for(const e of EVIDENCE)ins.run([e.id,e.witness,e.place,e.hour,e.claim,e.signed]);ins.free();
   self.postMessage({type:'ready'});
  }else if(data.type==='query'){
   if(!db)throw Error('Case file is not loaded');
   const q=buildQuery(data.name,data.value),stmt=db.prepare(q.sql),rows=[];
   try{stmt.bind(q.params);while(stmt.step())rows.push(stmt.getAsObject());}finally{stmt.free();}
   self.postMessage({type:'results',id:data.id,sql:q.sql,params:q.params,rows});
  }else throw Error('Unknown command');
 }catch(e){self.postMessage({type:'error',message:e.message});}
};
