import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXAMPLE_REPLAY,verifyBattleToStoryboard,verifyStoryCombatBridge,verifyReplayIntegrity} from '../powerforge/stitch-proof.js';

const twine=readFileSync(new URL('../powerforge/tales/bell-crypt.html',import.meta.url),'utf8');

test('Frankenstein: a real Twine 1 passage configures combat and its result returns to story',()=>{
 const proof=verifyStoryCombatBridge(twine);
 assert.equal(proof.title,'The Bell Crypt');
 assert.equal(proof.setup.foe,'warden');
 assert.equal(proof.setup.arena,'crypt');
 assert.ok(proof.setup.grantedSouls.includes('banshee'));
 assert.equal(proof.combatOutcome,'won');
 assert.equal(proof.routedPassage,'Archive');
 assert.equal(proof.replayVerified,true);
 assert.ok(proof.actionCount>3);
});

test('Frankenstein: a deterministic encounter generates exact provenance quotes but never self-approves editorial review',()=>{
 const proof=verifyBattleToStoryboard();
 assert.equal(proof.actionCount,EXAMPLE_REPLAY.actions.length);
 assert.ok(['won','lost','fighting'].includes(proof.outcome));
 assert.ok(proof.verifiedQuoteCount>=2);
 assert.equal(proof.verifiedQuoteCount,proof.provenance.length);
 assert.equal(proof.editorialReviewRequired,true);
 for(const p of proof.provenance)assert.equal(p.reviewed,false);
});

test('Frankenstein: malformed story input and tampered combat record fail closed',()=>{
 assert.throws(()=>verifyStoryCombatBridge('<html>not Twine 1</html>'),/storeArea/);
 assert.throws(()=>verifyBattleToStoryboard({...EXAMPLE_REPLAY,actions:['unearned-power']}),/Invalid action|replay/);
 assert.throws(()=>verifyBattleToStoryboard({...EXAMPLE_REPLAY,actions:Array(501).fill('guard')}),/Invalid|unsupported/);
});

test('Frankenstein: repeated fresh-state replays are deterministic and unsupported actions are rejected',()=>{
 const proof=verifyReplayIntegrity();
 assert.equal(proof.deterministic,true);
 assert.equal(proof.invalidActionRejected,true);
 assert.equal(proof.actionCount,EXAMPLE_REPLAY.actions.length);
});
