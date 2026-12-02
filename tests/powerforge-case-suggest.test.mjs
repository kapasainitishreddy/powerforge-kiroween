import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EVIDENCE, QUERIES, emptyLog, recordQueryResult, suggestQuestion } from '../powerforge/case-model.js';
// Assistant-written tests for the "Suggest a question" nudge.
const rowsFor = s => EVIDENCE.filter(e => s.name === 'byPlace' ? e.place === s.value : s.name === 'byWitness' ? e.witness === s.value : e.hour === s.value && e.signed === 1).map(e => ({ id: e.id }));
test('the first suggestion is a real question with a positive gain and no evidence text', () => {
  const s = suggestQuestion(emptyLog());
  assert.ok(QUERIES[s.name]); assert.ok(s.gain > 0);
  assert.deepEqual(Object.keys(s).sort(), ['gain', 'label', 'name', 'value']);
});
test('its promised gain equals what the real matching rule turns up', () => {
  const s = suggestQuestion(emptyLog());
  assert.equal(rowsFor(s).length, s.gain);
});
test('following the suggestion each time finds every fact, never repeating a no-gain question', () => {
  let log = emptyLog(), steps = 0;
  for (let s = suggestQuestion(log); s; s = suggestQuestion(log)) {
    const before = log.found.length;
    log = recordQueryResult(log, rowsFor(s));
    assert.equal(log.found.length - before, s.gain, 'gain was honest');
    assert.ok(++steps <= EVIDENCE.length);
  }
  assert.equal(log.found.length, EVIDENCE.length);
});
test('it picks a question with the maximum available gain', () => {
  const log = recordQueryResult(emptyLog(), [{ id: 'EV-02' }]);
  const s = suggestQuestion(log);
  const missing = EVIDENCE.filter(e => !log.found.includes(e.id));
  const gains = [];
  for (const e of EVIDENCE) { gains.push(missing.filter(m => m.place === e.place).length, missing.filter(m => m.witness === e.witness).length, missing.filter(m => m.hour === e.hour && m.signed === 1).length); }
  assert.equal(s.gain, Math.max(...gains));
});
test('it returns null once everything is found, and tolerates a damaged log', () => {
  const full = recordQueryResult(emptyLog(), EVIDENCE.map(e => ({ id: e.id })));
  assert.equal(suggestQuestion(full), null);
  for (const bad of [null, undefined, {}, { found: 'x' }]) assert.ok(suggestQuestion(bad));
});
test('unsigned evidence is not promised by an hour question', () => {
  const unsigned = EVIDENCE.find(e => !e.signed);
  const log = recordQueryResult(emptyLog(), EVIDENCE.filter(e => e.id !== unsigned.id).map(e => ({ id: e.id })));
  const s = suggestQuestion(log);
  assert.equal(s.gain, 1); assert.notEqual(s.name, 'byHour');
});
test('the page wires the button to the suggestion with plain text output', () => {
  const ui = readFileSync(new URL('../powerforge/case-ui.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../powerforge/case.html', import.meta.url), 'utf8');
  assert.match(html, /id="caseSuggest"/); assert.match(ui, /suggestQuestion\(log\)/);
  const line = ui.split('\n').find(l => l.includes("$('caseSuggest').onclick"));
  assert.ok(line.includes('textContent') && !line.includes('innerHTML'));
});
