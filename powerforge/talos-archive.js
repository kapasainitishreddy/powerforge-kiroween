/** Talos Evidence Archive: read-only verification of a Bell Inquest receipt.
 * The archive recomputes the deterministic simulation from the receipt's
 * existing replay inputs and canonical evidence. It never touches live case
 * state, battle state, saves or conclusions. It verifies reproduction of this
 * simulation only, not real-world facts or identity. */
import {INQUEST_SCHEMA,verifyBellInquestReceipt} from './bell-inquest.js';

export const MAX_RECEIPT_BYTES=16384;
const fail=error=>({ok:false,error});

/** Verify a downloaded Bell Inquest receipt from its text. Strict byte bound,
 * canonical replay-input agreement, and a full canonical receipt comparison. */
export function verifyTalosReceipt(text){
 if(typeof text!=='string'||!text.length)return fail('Choose a Bell Inquest receipt JSON file.');
 if(text.length>MAX_RECEIPT_BYTES)return fail('Receipt is larger than the 16 KB limit.');
 let receipt;
 try{receipt=JSON.parse(text);}catch{return fail('Receipt is not valid JSON.');}
 if(!receipt||receipt.schema!==INQUEST_SCHEMA)return fail('Unknown receipt schema. Use a Bell Inquest JSON receipt.');
 try{
  const inputs=receipt.inputs;
  if(!inputs||!inputs.baseline||!inputs.withEvidence||!inputs.withoutEvidence)return fail('Receipt is missing its replay inputs.');
  const baseline=inputs.baseline,withEvidence=inputs.withEvidence,without=inputs.withoutEvidence;
  if(JSON.stringify(baseline)!==JSON.stringify(without))return fail('Receipt baseline and without-evidence replay inputs differ.');
  if(JSON.stringify(baseline.actions)!==JSON.stringify(withEvidence.actions))return fail('Receipt recorded action prefixes differ.');
  if(JSON.stringify(baseline.config)!==JSON.stringify(withEvidence.config)||baseline.rules!==withEvidence.rules)return fail('Receipt encounter inputs differ.');
  const verified=verifyBellInquestReceipt(receipt);
  const fresh=verified.receipt;
  if(JSON.stringify(fresh)!==JSON.stringify(receipt))return fail('Receipt does not match the canonical Bell Inquest computation.');
  return {ok:true,receipt:fresh};
 }catch(error){
  return fail(error.message||'Receipt could not be verified.');
 }
}