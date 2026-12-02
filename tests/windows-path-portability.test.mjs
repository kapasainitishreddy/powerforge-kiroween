import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

test('fileURLToPath converts file URLs to native paths on all platforms',()=>{
 const url=new URL('../powerforge/sql-wasm.wasm',import.meta.url);
 const filepath=fileURLToPath(url);
 assert(typeof filepath==='string','filepath is a string');
 assert(filepath.length>0,'filepath is not empty');
 assert(!filepath.includes('C:\\C:\\'),'Windows double-drive-letter bug is not present');
 assert(!filepath.startsWith('C:/C:/'),'.url.pathname bug pattern is not present');
});

test('fileURLToPath produces valid paths on the current platform',()=>{
 const testPath=new URL('.',import.meta.url);
 const result=fileURLToPath(testPath);
 assert(typeof result==='string');
 assert(result.length>0);
 const pathSep=path.sep;
 assert(result.includes(pathSep)||result.includes('/'),'path contains a separator');
});

test('fileURLToPath with __dirname replacement works like pathname did before',()=>{
 const url=new URL('../powerforge/',import.meta.url);
 const result=fileURLToPath(url);
 assert(typeof result==='string');
 assert(result.endsWith(path.sep)||result.endsWith('/'),'path ends with a separator');
});

test('url.pathname and fileURLToPath differ on Windows (regression guard)',()=>{
 const url=new URL('../powerforge/sql-wasm.wasm',import.meta.url);
 const pathname=url.pathname;
 const filepath=fileURLToPath(url);
 if(process.platform==='win32'){
  assert(pathname.startsWith('/'),'pathname starts with / on Windows');
  assert(!filepath.startsWith('/'),'fileURLToPath result does not start with / on Windows');
  assert(filepath.length<pathname.length,'fileURLToPath is shorter (no leading /)');
 }else{
  assert.deepEqual(pathname,filepath,'both are equal on non-Windows platforms');
 }
});
