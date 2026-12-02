import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, act, replayBattle, RULES_VERSION } from '../powerforge/model.js';

// Build a real winning action list against the colossus by running act() forward.
// Uses the same fuse-when-affordable-else-guard policy that the existing tests rely on.
function buildWinningReplay(formA, formB) {
  let state = createBattle(formA, formB, 'graveyard', 'colossus', RULES_VERSION);
  const actions = [];
  while (state.status === 'fighting' && actions.length < 500) {
    const action = state.mana >= 31 ? 'fuse' : 'guard';
    const next = act(state, action);
    // act() returns the same turn when the action was unaffordable; skip to guard
    if (next.turn === state.turn && next.status === 'fighting') {
      const safe = act(state, 'guard');
      actions.push('guard');
      state = safe;
    } else {
      actions.push(action);
      state = next;
    }
  }
  if (state.status !== 'won') throw new Error(`buildWinningReplay: battle did not resolve as won (${state.status}) after ${actions.length} actions`);
  return {
    schema: 'powerforge-replay-v1',
    rules: RULES_VERSION,
    config: { formA, formB, arena: 'graveyard', foe: 'colossus' },
    actions,
  };
}

// ── rejection tests ──────────────────────────────────────────────────────────

test('replayBattle rejects a record with a wrong schema', () => {
  const replay = buildWinningReplay('created', 'revenant');
  assert.throws(
    () => replayBattle({ ...replay, schema: 'powerforge-replay-v2' }),
    /Invalid or unsupported battle replay/,
  );
});

test('replayBattle rejects an unknown rules value', () => {
  const replay = buildWinningReplay('created', 'revenant');
  assert.throws(
    () => replayBattle({ ...replay, rules: 99 }),
    /Invalid or unsupported battle replay/,
  );
});

test('replayBattle rejects more than 500 actions', () => {
  const replay = buildWinningReplay('created', 'revenant');
  const bloated = { ...replay, actions: new Array(501).fill('guard') };
  assert.throws(
    () => replayBattle(bloated),
    /Invalid or unsupported battle replay/,
  );
});

test('replayBattle rejects an unknown action name', () => {
  const replay = buildWinningReplay('created', 'revenant');
  // Splice an unknown action somewhere in the middle
  const poisoned = {
    ...replay,
    actions: ['guard', 'dance', ...replay.actions.slice(1)],
  };
  assert.throws(
    () => replayBattle(poisoned),
    /Invalid action in replay/,
  );
});

test('replayBattle rejects an action after the battle is over', () => {
  const replay = buildWinningReplay('created', 'revenant');
  // Append one more action after the winning move
  const extra = { ...replay, actions: [...replay.actions, 'guard'] };
  assert.throws(
    () => replayBattle(extra),
    /Invalid action in replay/,
  );
});

test('replayBattle rejects an unaffordable action', () => {
  // Drain mana below the fuse cost (31) with the shield move 'b' (cost 14, no damage),
  // so the foe survives, then append 'fuse'.
  let state = createBattle('created', 'revenant', 'graveyard', 'colossus', RULES_VERSION);
  const drainActions = [];
  // Drain mana below 31 without defeating the foe using 'b' (revenant, cost=14).
  // Each turn: mana -= 14, then +11 recovery = net -3 per turn.
  // 84 → 81 → 78 → ... need 54 turns to reach ~0, foe dies much earlier.
  // Colossus HP 132. Revenant does NO damage (it's a shield), so enemy survives.
  // T1: mana=84-14=70+11=81. Net -3/turn. Reaches <31 after (84-31)/3 ≈ 18 turns. Good.
  while (state.status === 'fighting' && state.mana >= 31) {
    const next = act(state, 'b'); // revenant: costs 14, adds shield, no enemy damage
    if (next.turn !== state.turn) {
      drainActions.push('b');
      state = next;
    } else {
      // mana < 14 somehow; fall back to guard so we don't infinite-loop
      drainActions.push('guard');
      state = act(state, 'guard');
    }
  }
  // Confirm the battle is still going and mana < 31
  assert.equal(state.status, 'fighting', 'battle should still be in progress');
  assert.ok(state.mana < 31, `mana should be below 31 for fuse to be unaffordable, got ${state.mana}`);

  const unaffordableReplay = {
    schema: 'powerforge-replay-v1',
    rules: RULES_VERSION,
    config: { formA: 'created', formB: 'revenant', arena: 'graveyard', foe: 'colossus' },
    actions: [...drainActions, 'fuse'],
  };

  assert.throws(
    () => replayBattle(unaffordableReplay),
    /Replay attempts an unaffordable action/,
  );
});

// ── acceptance tests ─────────────────────────────────────────────────────────

test('replayBattle accepts a valid replay with the rules field present', () => {
  const replay = buildWinningReplay('created', 'revenant');
  assert.ok(Object.prototype.hasOwnProperty.call(replay, 'rules'), 'rules field present');
  const result = replayBattle(replay);
  assert.equal(result.status, 'won');
  assert.equal(result.enemyHp, 0);
});

test('replayBattle accepts a valid replay without the rules field', () => {
  const replay = buildWinningReplay('wraith', 'banshee');
  const { rules: _dropped, ...replayWithoutRules } = replay;
  assert.ok(!Object.prototype.hasOwnProperty.call(replayWithoutRules, 'rules'), 'rules field absent');
  const result = replayBattle(replayWithoutRules);
  assert.equal(result.status, 'won');
  assert.equal(result.enemyHp, 0);
});
