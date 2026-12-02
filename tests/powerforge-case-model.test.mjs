// tests/case-model.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CASE_VERSION,
  EVIDENCE,
  QUERIES,
  validateEvidenceId,
  buildQuery,
  recordQueryResult,
  accuse,
  sceneUnlocked,
  loadLog,
  emptyLog,
  CLUES,
} from '../powerforge/case-model.js';

// ─── validateEvidenceId ───────────────────────────────────────────────────────

describe('validateEvidenceId', () => {
  it('accepts EV-01', () => {
    const r = validateEvidenceId('ev-01');
    assert.equal(r.ok, true);
    assert.equal(r.id, 'EV-01');
  });

  it('accepts " EV-05 " with surrounding whitespace', () => {
    const r = validateEvidenceId(' EV-05 ');
    assert.equal(r.ok, true);
    assert.equal(r.id, 'EV-05');
  });

  it('rejects EV-99 (not in case file)', () => {
    const r = validateEvidenceId('EV-99');
    assert.equal(r.ok, false);
  });

  it('rejects EV-1 (wrong format)', () => {
    const r = validateEvidenceId('EV-1');
    assert.equal(r.ok, false);
  });

  it('rejects SQL injection string', () => {
    const r = validateEvidenceId("EV-01; DROP TABLE evidence");
    assert.equal(r.ok, false);
  });

  it('rejects empty string', () => {
    const r = validateEvidenceId('');
    assert.equal(r.ok, false);
  });

  it('rejects null', () => {
    const r = validateEvidenceId(null);
    assert.equal(r.ok, false);
  });
});

// ─── buildQuery ──────────────────────────────────────────────────────────────

describe('buildQuery', () => {
  it('returns an object with sql and a params array', () => {
    const r = buildQuery('byPlace', 'North Tower');
    assert.ok(Array.isArray(r.params));
    assert.equal(r.params.length, 1);
    assert.ok(typeof r.sql === 'string');
  });

  it('places the value in params, not in sql (SQL injection input)', () => {
    const malicious = "x' OR '1'='1";
    const r = buildQuery('byWitness', malicious);
    assert.ok(!r.sql.includes(malicious),
      'user-supplied text must not appear in the sql string');
    assert.equal(r.params[0], malicious);
  });

  it('rejects an unknown query name', () => {
    assert.throws(() => buildQuery('byMotive', 'anything'), /Unknown query/i);
  });

  it('rejects a non-integer hour (float)', () => {
    assert.throws(() => buildQuery('byHour', 11.5), /whole number/i);
  });

  it('rejects a non-integer hour (string "noon")', () => {
    assert.throws(() => buildQuery('byHour', 'noon'), /whole number/i);
  });

  it('rejects a 61-character string value', () => {
    const longValue = 'A'.repeat(61);
    assert.throws(() => buildQuery('byPlace', longValue), /1 to 60/i);
  });

  it('rejects an empty string value', () => {
    assert.throws(() => buildQuery('byWitness', ''), /1 to 60/i);
  });
});

// ─── QUERIES sql shape ────────────────────────────────────────────────────────

describe('QUERIES sql shape', () => {
  for (const [name, q] of Object.entries(QUERIES)) {
    it(`${name}: sql contains exactly one '?'`, () => {
      const matches = q.sql.match(/\?/g);
      assert.ok(matches && matches.length === 1,
        `expected exactly one ? in ${name} sql, got: ${q.sql}`);
    });

    it(`${name}: sql does not concatenate a value via + or ||`, () => {
      // The sql must only use the ? placeholder; reject any + or || that
      // might indicate string-building of user values directly into sql.
      assert.ok(!q.sql.includes('+'),
        `unexpected + in ${name} sql`);
      assert.ok(!q.sql.includes('||'),
        `unexpected || in ${name} sql`);
    });
  }
});

// ─── recordQueryResult ───────────────────────────────────────────────────────

describe('recordQueryResult', () => {
  it('adds known evidence IDs from rows', () => {
    const log = emptyLog();
    const next = recordQueryResult(log, [{ id: 'EV-01' }]);
    assert.ok(next.found.includes('EV-01'));
  });

  it('ignores unknown IDs', () => {
    const log = emptyLog();
    const next = recordQueryResult(log, [{ id: 'EV-99' }, { id: 'EV-01' }]);
    assert.ok(!next.found.includes('EV-99'));
    assert.ok(next.found.includes('EV-01'));
  });

  it('deduplicates IDs across two calls', () => {
    let log = emptyLog();
    log = recordQueryResult(log, [{ id: 'EV-01' }]);
    log = recordQueryResult(log, [{ id: 'EV-01' }, { id: 'EV-02' }]);
    assert.equal(log.found.filter(id => id === 'EV-01').length, 1);
  });

  it('increments queries on each call', () => {
    let log = emptyLog();
    log = recordQueryResult(log, []);
    log = recordQueryResult(log, []);
    assert.equal(log.queries, 2);
  });

  it('does not mutate the input log', () => {
    const log = emptyLog();
    const before = JSON.stringify(log);
    recordQueryResult(log, [{ id: 'EV-02' }]);
    assert.equal(JSON.stringify(log), before);
  });
});

// ─── accuse ──────────────────────────────────────────────────────────────────

describe('accuse', () => {
  // Build a log that has found all five evidence items.
  function foundAllLog() {
    let log = emptyLog();
    log = recordQueryResult(log, EVIDENCE.map(e => ({ id: e.id })));
    return log;
  }

  it('rejects undiscovered IDs', () => {
    const log = emptyLog(); // nothing found yet
    const r = accuse(log, ['EV-03', 'EV-04', 'EV-05']);
    assert.equal(r.ok, false);
  });

  it('rejects the wrong set of IDs (all discovered but wrong answer)', () => {
    const log = foundAllLog();
    const r = accuse(log, ['EV-01', 'EV-02', 'EV-03']);
    assert.equal(r.ok, false);
  });

  it('rejects duplicates (set.size < 3)', () => {
    const log = foundAllLog();
    const r = accuse(log, ['EV-03', 'EV-03', 'EV-04']);
    assert.equal(r.ok, false);
  });

  it('rejects wrong count (fewer than three)', () => {
    const log = foundAllLog();
    const r = accuse(log, ['EV-03', 'EV-04']);
    assert.equal(r.ok, false);
  });

  it('rejects wrong count (more than three)', () => {
    const log = foundAllLog();
    const r = accuse(log, ['EV-03', 'EV-04', 'EV-05', 'EV-01']);
    assert.equal(r.ok, false);
  });

  it('succeeds with EV-03, EV-04, EV-05 once all three are found', () => {
    const log = foundAllLog();
    const r = accuse(log, [
      CLUES.ropeCut,         // EV-03
      CLUES.ringerElsewhere, // EV-04
      CLUES.secondFigure,    // EV-05
    ]);
    assert.equal(r.ok, true);
    assert.equal(r.log.solved, true);
  });
});

// ─── sceneUnlocked ───────────────────────────────────────────────────────────

describe('sceneUnlocked', () => {
  it('returns false on a fresh log', () => {
    assert.equal(sceneUnlocked(emptyLog()), false);
  });

  it('returns false after finding all clues but not accusing', () => {
    let log = emptyLog();
    log = recordQueryResult(log, EVIDENCE.map(e => ({ id: e.id })));
    assert.equal(sceneUnlocked(log), false);
  });

  it('returns true after a successful accusation', () => {
    let log = emptyLog();
    log = recordQueryResult(log, EVIDENCE.map(e => ({ id: e.id })));
    const { log: solved } = accuse(log, ['EV-03', 'EV-04', 'EV-05']);
    assert.equal(sceneUnlocked(solved), true);
  });
});

// ─── loadLog ─────────────────────────────────────────────────────────────────

describe('loadLog', () => {
  it('rejects wrong schema, returns empty log', () => {
    const r = loadLog({ schema: 'wrong-schema', found: [], queries: 0, solved: false });
    assert.equal(r.schema, CASE_VERSION);
    assert.deepEqual(r.found, []);
  });

  it('strips unknown evidence IDs', () => {
    const r = loadLog({
      schema: CASE_VERSION,
      found: ['EV-99', 'EV-01'],
      queries: 1,
      solved: false,
    });
    assert.ok(!r.found.includes('EV-99'));
    assert.ok(r.found.includes('EV-01'));
  });

  it('refuses solved:true without the three clue IDs', () => {
    const r = loadLog({
      schema: CASE_VERSION,
      found: ['EV-01', 'EV-02'],
      queries: 2,
      solved: true,
    });
    assert.equal(r.solved, false);
  });

  it('clamps queries to [0, 1000]', () => {
    const high = loadLog({
      schema: CASE_VERSION,
      found: [],
      queries: 9999,
      solved: false,
    });
    assert.equal(high.queries, 1000);

    const neg = loadLog({
      schema: CASE_VERSION,
      found: [],
      queries: -5,
      solved: false,
    });
    assert.equal(neg.queries, 0);
  });

  it('round-trips a solved log through JSON.stringify then loadLog', () => {
    let log = emptyLog();
    log = recordQueryResult(log, EVIDENCE.map(e => ({ id: e.id })));
    const { log: solved } = accuse(log, ['EV-03', 'EV-04', 'EV-05']);

    const restored = loadLog(JSON.stringify(solved));

    assert.equal(restored.schema, CASE_VERSION);
    assert.equal(restored.solved, true);
    assert.ok(restored.found.includes('EV-03'));
    assert.ok(restored.found.includes('EV-04'));
    assert.ok(restored.found.includes('EV-05'));
    assert.equal(restored.queries, solved.queries);
  });
});
