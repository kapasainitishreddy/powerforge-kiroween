import test from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE, accuse, emptyLog, timeline } from '../powerforge/case-model.js';
const all = EVIDENCE.map(e => e.id);
const full = (extra = {}) => ({ ...emptyLog(), found: [...all], ...extra });
test('second accusation is refused until the first question is solved, even with the right facts', () => {
  const r = accuse(full(), ['EV-05', 'EV-06', 'EV-07'], 2);
  assert.equal(r.ok, false); assert.equal(r.log.culprit, false);
});
test('a wrong set of discovered facts does not name the second figure', () => {
  const r = accuse(full({ solved: true }), ['EV-01', 'EV-02', 'EV-04'], 2);
  assert.equal(r.ok, false); assert.equal(r.log.culprit, false);
});
test('the right three name the second figure once solved', () => {
  const r = accuse(full({ solved: true }), ['EV-07', 'EV-05', 'EV-06'], 2);
  assert.equal(r.ok, true); assert.equal(r.log.culprit, true);
});
test('timeline is ordered by hour whatever the discovery order', () => {
  assert.deepEqual(timeline(['EV-02', 'EV-07', 'EV-01']).map(t => t.hour), [11, 12]);
  assert.deepEqual(timeline(['EV-02', 'EV-07', 'EV-01'])[0].ids, ['EV-01', 'EV-07']);
});
test('timeline stays ordered when facts were found in hour order too', () => {
  assert.deepEqual(timeline(['EV-01', 'EV-02']).map(t => t.hour), [11, 12]);
  assert.deepEqual(timeline(['EV-02', 'EV-01']).map(t => t.hour), [11, 12]);
});
