import {createBattle, act, replayBattle} from './model.js';
/** "Fork the fight": from any turn of a recorded battle, try every other action and see where each leads.
 * Everything is computed by replaying the real rule engine. After the changed action, the finish policy is the
 * same one the build comparison uses (fuse when affordable, otherwise guard), so forks are comparable. */
export const ACTIONS = ['strike', 'guard', 'a', 'b', 'fuse'];
export const FINISH_POLICY = 'then fuse when affordable, otherwise guard';
const MAX_TURNS = 60;
const legal = (s, action) => { if (s.status !== 'fighting') return false; const n = act(s, action); return !(n.turn === s.turn && n.status === 'fighting'); };
function stateAfter(record, count) {
  let s = createBattle(record.config.formA, record.config.formB, record.config.arena, record.config.foe || 'colossus', record.rules ?? 1);
  for (const a of record.actions.slice(0, count)) s = act(s, a);
  return s;
}
function finish(s, actions) {
  while (s.status === 'fighting' && actions.length < MAX_TURNS) {
    const a = s.mana >= 31 && legal(s, 'fuse') ? 'fuse' : 'guard';
    actions.push(a); s = act(s, a);
  }
  return s;
}
const summarize = (s, actions) => ({result: s.status === 'fighting' ? 'timeout' : s.status, turns: actions.length, hp: s.hp, enemyHp: s.enemyHp, actions});
const NAMES = {strike: 'Strike', guard: 'Guard', a: 'Source ability A', b: 'Source ability B', fuse: 'Fuse'};
export const actionName = a => NAMES[a] || a;
/** What one action does on its own turn, read straight from the engine's state change and new log lines. */
function oneTurn(base, action) {
  const n = act(base, action), head = n.logs.indexOf(base.logs[0]);
  const lines = (head < 0 ? n.logs : n.logs.slice(0, head)).reverse();
  return {dealt: base.enemyHp - n.enemyHp, taken: base.hp - n.hp, energy: n.mana - base.mana, shield: n.shield - base.shield, lines, state: n};
}
const sign = x => (x > 0 ? '+' : '') + x;
/** Plain-language reason a fork differs from what was recorded. Only states measured differences. */
export function explainFork(row, recordedRow) {
  if (row.original) return 'This is the recorded move.';
  const a = row.step, r = recordedRow.step, parts = [];
  if (a.dealt !== r.dealt) parts.push(`${a.dealt > r.dealt ? 'deals' : 'deals only'} ${a.dealt} damage this turn instead of ${r.dealt}`);
  if (a.energy !== r.energy) parts.push(`energy ${sign(a.energy)} instead of ${sign(r.energy)}`);
  if (a.shield !== r.shield) parts.push(`shield ${sign(a.shield)} instead of ${sign(r.shield)}`);
  if (a.taken !== r.taken) parts.push(`you take ${a.taken} damage this turn instead of ${r.taken}`);
  const turns = row.turns - recordedRow.turns, tail = row.result === 'won' ? `then the fight is won in ${row.turns} actions with ${row.hp} health left` : row.result === 'lost' ? `then the fight is lost after ${row.turns} actions` : `then the fight is unresolved after ${row.turns} actions`;
  const cmp = recordedRow.result === row.result ? (row.result === 'won' ? ` (${turns === 0 ? 'same length' : turns < 0 ? Math.abs(turns) + ' actions shorter' : turns + ' actions longer'} than the recorded line; the continuations differ, so this is not a controlled cause)` : '') : recordedRow.result === 'timeout' ? ` (the recorded fight is still unresolved after ${recordedRow.turns} actions)` : ` (the recorded fight ended in ${recordedRow.result === 'won' ? 'victory' : 'defeat'})`;
  return (parts.length ? 'This move ' + parts.join(', ') + '; ' : 'This move changes nothing on its own turn; ') + tail + cmp + '.';
}
/** Outcomes of every legal action at action index `index` (0 = the very first move). The recorded row keeps the REAL recorded continuation. */
export function forkOutcomes(record, index) {
  replayBattle(record); // refuse invalid or tampered records
  if (!Number.isInteger(index) || index < 0 || index >= record.actions.length) throw new Error('No such turn in this battle.');
  const prefix = record.actions.slice(0, index), base = stateAfter(record, index), original = record.actions[index];
  const rows = ACTIONS.filter(a => legal(base, a)).map(a => {
    const step = oneTurn(base, a), isOriginal = a === original, actions = isOriginal ? [...record.actions] : [...prefix, a];
    const end = isOriginal ? replayBattle(record) : finish(step.state, actions);
    const {state, ...stepOut} = step;
    return {action: a, name: actionName(a), original: isOriginal, step: stepOut, ...summarize(end, actions)};
  });
  const recorded = rows.find(r => r.original);
  rows.forEach(r => { r.why = explainFork(r, recorded); });
  return rows;
}
const rank = r => ({won: 2, timeout: 1, lost: 0}[r] ?? 0);
/** Earliest turn where a different action changes the result for the better, or where the fight is lost/timed out. */
export function turningPoint(record) {
  replayBattle(record);
  const originalResult = (() => { const s = replayBattle(record); return s.status === 'fighting' ? 'timeout' : s.status; })();
  for (let i = 0; i < record.actions.length; i++) {
    const rows = forkOutcomes(record, i), base = rows.find(r => r.original);
    const better = rows.filter(r => !r.original && (rank(r.result) > rank(originalResult) || (r.result === 'won' && originalResult === 'won' && r.turns < record.actions.length)));
    if (better.length) { better.sort((x, y) => rank(y.result) - rank(x.result) || x.turns - y.turns); return {index: i, best: better[0], originalResult}; }
  }
  return null;
}
/** A fork as a replay record, ready to continue by hand. */
export const forkRecord = (record, index, action) => ({...record, actions: [...record.actions.slice(0, index), action]});
