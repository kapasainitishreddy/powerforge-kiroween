import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { EVIDENCE, QUERIES, buildQuery } from '../powerforge/case-model.js';
function db() {
  const d = new DatabaseSync(':memory:');
  d.exec('CREATE TABLE evidence (id TEXT PRIMARY KEY, witness TEXT, place TEXT, hour INTEGER, claim TEXT, signed INTEGER)');
  const ins = d.prepare('INSERT INTO evidence VALUES (?,?,?,?,?,?)');
  for (const e of EVIDENCE) ins.run(e.id, e.witness, e.place, e.hour, e.claim, e.signed);
  return d;
}
const run = (d, name, v) => { const q = buildQuery(name, v); return d.prepare(q.sql).all(...q.params); };
test('place query returns exactly the rows at that place', () => {
  assert.deepEqual(run(db(), 'byPlace', 'North Tower').map(r => r.id), ['EV-01', 'EV-05']);
});
test('witness query is exact-match, not a pattern', () => {
  assert.deepEqual(run(db(), 'byWitness', 'Bellringer Orsa').map(r => r.id), ['EV-01', 'EV-04']);
  assert.deepEqual(run(db(), 'byWitness', 'Bellringer%'), []);
});
test('hour query returns only signed statements', () => {
  assert.deepEqual(run(db(), 'byHour', 12).map(r => r.id), ['EV-02', 'EV-04', 'EV-05', 'EV-06']);
});
test('injection text is treated as a plain value and matches nothing', () => {
  const d = db();
  assert.deepEqual(run(d, 'byPlace', "x' OR '1'='1"), []);
  assert.equal(d.prepare('SELECT count(*) AS n FROM evidence').get().n, 7);
});
test('every query is a SELECT with one placeholder', () => {
  for (const q of Object.values(QUERIES)) { assert.match(q.sql, /^SELECT /); assert.equal((q.sql.match(/\?/g) || []).length, 1); }
});
