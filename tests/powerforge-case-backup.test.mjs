import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CASE_VERSION,CASE_BACKUP_SCHEMA,CASE_BACKUP_MAX,emptyLog,createCaseBackup,serializeCaseBackup,parseCaseBackup} from '../powerforge/case-model.js';

const validLog=()=>({schema:CASE_VERSION,found:['EV-03','EV-04','EV-05'],queries:3,solved:true,culprit:false});
const encode=log=>JSON.stringify({schema:CASE_BACKUP_SCHEMA,version:1,log});

test('a valid case log round-trips through the versioned backup',()=>{
 const log=validLog();
 const text=serializeCaseBackup(log);
 assert.ok(text.length<=CASE_BACKUP_MAX);
 const restored=parseCaseBackup(text);
 assert.deepEqual(restored,log);
 const stageTwo={schema:CASE_VERSION,found:['EV-03','EV-04','EV-05','EV-06','EV-07'],queries:4,solved:true,culprit:true};
 assert.deepEqual(parseCaseBackup(serializeCaseBackup(stageTwo)),stageTwo);
});

test('the backup contains only the case log, not the Forge Tales effect',()=>{
 const text=serializeCaseBackup(validLog());
 assert.ok(!text.includes('caseEffect'));
 assert.ok(!text.includes('warden-cut-rope'));
 assert.deepEqual(Object.keys(JSON.parse(text)).sort(),['log','schema','version']);
});

test('malformed, unknown, oversized and impossible backups are rejected',()=>{
 const bad=[
  '', '{not json', 'x'.repeat(CASE_BACKUP_MAX+1),
  JSON.stringify({schema:'other',version:1,log:validLog()}),
  JSON.stringify({schema:CASE_BACKUP_SCHEMA,version:2,log:validLog()}),
  JSON.stringify({schema:CASE_BACKUP_SCHEMA,version:1,log:validLog(),extra:true}),
  JSON.stringify({schema:CASE_BACKUP_SCHEMA,version:1,log:{...validLog(),schema:'powerforge-case-v1'}}),
  JSON.stringify({schema:CASE_BACKUP_SCHEMA,version:1,log:{...validLog(),extra:true}}),
  encode({...validLog(),found:'EV-03'}),
  encode({...validLog(),found:['EV-03','EV-99']}),
  encode({...validLog(),found:['EV-03','EV-03']}),
  encode({...validLog(),queries:-1}),
  encode({...validLog(),queries:1.5}),
  encode({...validLog(),queries:1001}),
  encode({...validLog(),solved:'yes'}),
  encode({...validLog(),culprit:1}),
  encode({schema:CASE_VERSION,found:['EV-01'],queries:1,solved:true,culprit:false}),
  encode({schema:CASE_VERSION,found:['EV-03','EV-04','EV-05','EV-06','EV-07'],queries:4,solved:false,culprit:true}),
  encode({schema:CASE_VERSION,found:['EV-03','EV-04','EV-05','EV-06'],queries:4,solved:true,culprit:true})
 ];
 for(const text of bad)assert.throws(()=>parseCaseBackup(text));
});

test('a valid discovered-but-not-accused log is not silently upgraded',()=>{
 const log={schema:CASE_VERSION,found:['EV-03','EV-04','EV-05'],queries:2,solved:false,culprit:false};
 const restored=parseCaseBackup(serializeCaseBackup(log));
 assert.equal(restored.solved,false);
 assert.equal(restored.culprit,false);
});

test('the case page exposes accessible export/import controls and a live status',()=>{
 const html=readFileSync(new URL('../powerforge/case.html',import.meta.url),'utf8');
 for(const id of ['caseExport','caseImport','backupStatus'])assert.ok(html.includes(`id="${id}"`),id);
 assert.ok(html.includes('for="caseImport"'));
 const js=readFileSync(new URL('../powerforge/case-ui.js',import.meta.url),'utf8');
 for(const token of ['serializeCaseBackup(','parseCaseBackup(','CASE_BACKUP_MAX','confirm('])assert.ok(js.includes(token),token);
 const importHandler=js.slice(js.indexOf("$('caseImport')"));
 assert.ok(importHandler.includes('log=imported;save();renderLog();')===false,'import persists before assigning the in-memory log');
 assert.ok(importHandler.includes('if(!storeLog(imported))'));
 assert.ok(importHandler.indexOf('storeLog(imported)')<importHandler.indexOf('log=imported'));
 assert.ok(js.includes('function storeLog(value)'));
 assert.ok(js.includes('localStorage.getItem(KEY)===text'));
 assert.ok(js.includes('let log=(()=>{try{return loadLog(localStorage.getItem(KEY));}catch{return emptyLog();}})(),worker=null,querySeq=0,restoreBoundary=0;'));
 assert.ok(js.includes('data.id<=restoreBoundary'));
 assert.ok(js.includes('restoreBoundary=querySeq'));
 const worker=readFileSync(new URL('../powerforge/case-worker.js',import.meta.url),'utf8');
 assert.ok(worker.includes('id:data.id'));
 assert.ok(!importHandler.includes('CASE_EFFECT_KEY'),'import never sets the Forge Tales effect');
 const resetHandler=js.slice(js.indexOf("$('logReset')"));
 assert.ok(resetHandler.includes('confirm('),'clear asks for confirmation when progress exists');
 assert.ok(resetHandler.includes('storeLog(fresh)'),'clear persists the empty log first');
 assert.ok(resetHandler.indexOf('storeLog(fresh)')<resetHandler.indexOf('log=fresh'),'clear persists before changing UI');
 assert.ok(resetHandler.includes('restoreBoundary=querySeq'),'clear invalidates pending queries');
});