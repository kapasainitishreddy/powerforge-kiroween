import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTale, startTale, step, replayTale, applyLabReplay, TALE_SCHEMA} from '../powerforge/tales.js';
import {RULES_VERSION, createBattle, act, replayBattle} from '../powerforge/model.js';

const tale = parseTale(readFileSync(new URL('../powerforge/tales/bell-crypt.html', import.meta.url), 'utf8'));
const atGlass = () => ['Stair', 'Glass'].reduce((s, to) => step(tale, s, {type: 'go', to}), startTale(tale));
// A "lab line": the same finish policy the Forge Lab matrix uses (fuse when affordable, else guard),
// recorded as a powerforge-replay-v1 for the foe and arena of the Glass fight.
function labReplay(a, b) {
  let st = createBattle(a, b, 'crypt', 'warden', RULES_VERSION); const actions = [];
  while (st.status === 'fighting' && actions.length < 90) { const x = st.mana >= 31 ? 'fuse' : 'guard'; st = act(st, x); actions.push(x); }
  return {schema: 'powerforge-replay-v1', rules: RULES_VERSION, config: {formA: a, formB: b, arena: 'crypt', foe: 'warden'}, actions};
}

test('a lab replay is applied through the story rules and routes the story', () => {
  const rep = labReplay('wraith', 'banshee');
  replayBattle(rep);
  const out = applyLabReplay(tale, atGlass(), rep);
  assert.ok(['Archive', 'Retreat'].includes(out.state.passage), 'fight ended and routed the tale');
  assert.equal(out.state.fights.length, 1);
  // the produced steps are ordinary tale steps: the standard replay reproduces the same state
  const again = replayTale(tale, {schema: TALE_SCHEMA, steps: [{type: 'go', to: 'Stair'}, {type: 'go', to: 'Glass'}, ...out.steps]});
  assert.deepEqual(again, out.state);
});

test('a replay for another foe or arena is rejected, not bent to fit', () => {
  const rep = labReplay('wraith', 'banshee');
  rep.config.foe = 'colossus'; rep.config.arena = 'graveyard';
  assert.throws(() => applyLabReplay(tale, atGlass(), rep), /another fight/);
});

test('invalid or other-rules replays and wrong moments are rejected', () => {
  const rep = labReplay('wraith', 'banshee');
  assert.throws(() => applyLabReplay(tale, atGlass(), {...rep, actions: ['dance']}), /Invalid/);
  assert.throws(() => applyLabReplay(tale, atGlass(), {...rep, rules: RULES_VERSION + 1}), /./);
  assert.throws(() => applyLabReplay(tale, startTale(tale), rep), /no fight waiting/);
});

test('a soul outside the party is refused by the story, not by the lab', () => {
  const rep = labReplay('wraith', 'banshee');
  rep.config.formA = 'revenant';
  assert.throws(() => applyLabReplay(tale, atGlass(), rep));
});
