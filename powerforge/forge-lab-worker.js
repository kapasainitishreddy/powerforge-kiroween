import {createLabDatabase,populateLab,queryLab,selectReplay,readStoredEvidence,challengeRows} from './forge-lab-db.js';
import {inspectEvidence,evaluateChallenge} from './forge-lab-model.js';
let db=null;
self.onmessage=async ({data})=>{
 try{
  if(data.type==='build'){
   if(db)db.close();db=null;
   // The pinned, locally hosted distribution and WASM never contact a CDN.
   const {default:initSqlJs}=await import('./sql-wasm.js');
   const SQL=await initSqlJs({locateFile:()=>new URL('./sql-wasm.wasm',import.meta.url).href});
   const candidate=createLabDatabase(SQL);
   try{const summary=populateLab(candidate,{progress:(done,total)=>self.postMessage({type:'progress',done,total})});db=candidate;self.postMessage({type:'ready',...summary});}
   catch(e){candidate.close();throw e;}
  }else{
   if(!db)throw Error('Build the complete experiment matrix first');
   if(data.type==='query')self.postMessage({type:'results',...queryLab(db,data.filters)});
   else if(data.type==='replay')self.postMessage({type:'replay',replay:selectReplay(db,data.id),intent:data.intent});
   else if(data.type==='inspect'){const {summary,trace}=readStoredEvidence(db,data.id);self.postMessage({type:'inspect',request:data.request,...inspectEvidence(summary,trace)});}
   else if(data.type==='challenge')self.postMessage({type:'challenge',...evaluateChallenge(data.challenge,challengeRows(db,data.challenge))});
   else if(data.type==='export'){const bytes=db.export();self.postMessage({type:'export',bytes},[bytes.buffer]);}
   else throw Error('Unknown command');
  }
 }catch(e){self.postMessage({type:'error',message:e.message});}
};
