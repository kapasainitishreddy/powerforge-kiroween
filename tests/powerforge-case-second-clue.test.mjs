// tests/case-model-new.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  timeline,
  accuse,
  secondSceneUnlocked,
  loadLog,
  emptyLog,
  recordQueryResult,
  EVIDENCE,
  CLUES,
  SECOND_CLUES,
  CASE_VERSION,
} from '../powerforge/case-model.js';

// ─── helpers ────────────────────────────────────────────────────────────────

/** Build a solved stage-1 log with the three CLUES ids found. */
function solvedLog() {
  let log = emptyLog();
  const clueIds = Object.values(CLUES); // EV-03, EV-05, EV-04
  log = recordQueryResult(log, clueIds.map(id => ({ id })));
  const result = accuse(log, clueIds, 1);
  assert.equal(result.ok, true, 'solvedLog helper: stage-1 accuse must succeed');
  return result.log;
}

/** Build a fully solved log (stage 1 + stage 2) with all SECOND_CLUES found. */
function culpritLog() {
  let log = solvedLog();
  // Discover the second-stage clues (EV-05 may already be found; that's fine).
  log = recordQueryResult(log, SECOND_CLUES.map(id => ({ id })));
  const result = accuse(log, SECOND_CLUES, 2);
  assert.equal(result.ok, true, 'culpritLog helper: stage-2 accuse must succeed');
  return result.log;
}

// ─── (1) timeline ───────────────────────────────────────────────────────────

describe('timeline', () => {
  it('returns [] for an empty found list', () => {
    assert.deepEqual(timeline([]), []);
  });

  it('groups ids by hour sorted ascending', () => {
    // EV-07 is hour 11, EV-01 is hour 11, EV-02 is hour 12
    const result = timeline(['EV-07', 'EV-02', 'EV-01']);
    assert.equal(result.length, 2);
    assert.equal(result[0].hour, 11);
    assert.equal(result[1].hour, 12);
  });

  it('sorts ids within an hour', () => {
    // EV-01 (h11) and EV-07 (h11) — expect EV-01 before EV-07
    const result = timeline(['EV-07', 'EV-01']);
    assert.deepEqual(result[0].ids, ['EV-01', 'EV-07']);
  });

  it('ignores unknown ids silently', () => {
    const result = timeline(['EV-99', 'EV-01', 'FAKE']);
    assert.equal(result.length, 1);
    assert.deepEqual(result[0].ids, ['EV-01']);
  });

  it('places every EVIDENCE id under the correct hour', () => {
    const allIds = EVIDENCE.map(e => e.id);
    const result = timeline(allIds);
    // All hours present in result should match evidence data
    for (const bucket of result) {
      for (const id of bucket.ids) {
        const ev = EVIDENCE.find(e => e.id === id);
        assert.equal(ev.hour, bucket.hour);
      }
    }
  });
});

// ─── (2) accuse ─────────────────────────────────────────────────────────────

describe('accuse', () => {
  it('is refused when log is not solved (stage 2)', () => {
    const log = emptyLog();
    const { ok, error } = accuse(log, SECOND_CLUES, 2);
    assert.equal(ok, false);
    assert.ok(error.length > 0);
  });

  it('is refused for undiscovered ids (stage 1)', () => {
    const log = emptyLog(); // nothing found yet
    const clueIds = Object.values(CLUES);
    const { ok, error } = accuse(log, clueIds, 1);
    assert.equal(ok, false);
    assert.ok(error.length > 0);
  });

  it('is refused for undiscovered ids (stage 2)', () => {
    const log = solvedLog(); // stage 1 done but SECOND_CLUES not in found
    // Remove any second-clues that might have been discovered
    const purged = { ...log, found: log.found.filter(id => !SECOND_CLUES.includes(id)) };
    const { ok, error } = accuse(purged, SECOND_CLUES, 2);
    assert.equal(ok, false);
    assert.ok(error.length > 0);
  });

  it('is refused for wrong set EV-01, EV-02, EV-03 (stage 1)', () => {
    let log = emptyLog();
    log = recordQueryResult(log, [{ id: 'EV-01' }, { id: 'EV-02' }, { id: 'EV-03' }]);
    const { ok } = accuse(log, ['EV-01', 'EV-02', 'EV-03'], 1);
    assert.equal(ok, false);
  });

  it('succeeds with EV-05, EV-06, EV-07 (stage 2) once all are found', () => {
    const log = culpritLog();
    assert.equal(log.culprit, true);
    assert.equal(log.solved, true);
  });

  it('sets culprit true on the returned log (stage 2)', () => {
    const before = solvedLog();
    let log = recordQueryResult(before, SECOND_CLUES.map(id => ({ id })));
    const { ok, log: after } = accuse(log, SECOND_CLUES, 2);
    assert.equal(ok, true);
    assert.equal(after.culprit, true);
  });

  it('does not mutate the input log (stage 2)', () => {
    let log = solvedLog();
    log = recordQueryResult(log, SECOND_CLUES.map(id => ({ id })));
    const snapshot = JSON.stringify(log);
    accuse(log, SECOND_CLUES, 2);
    assert.equal(JSON.stringify(log), snapshot);
  });

  it('stage 1 succeeds and does not set culprit', () => {
    let log = emptyLog();
    const clueIds = Object.values(CLUES);
    log = recordQueryResult(log, clueIds.map(id => ({ id })));
    const { ok, log: after } = accuse(log, clueIds, 1);
    assert.equal(ok, true);
    assert.equal(after.solved, true);
    assert.equal(after.culprit, false);
  });

  it('does not mutate the input log (stage 1)', () => {
    let log = emptyLog();
    const clueIds = Object.values(CLUES);
    log = recordQueryResult(log, clueIds.map(id => ({ id })));
    const snapshot = JSON.stringify(log);
    accuse(log, clueIds, 1);
    assert.equal(JSON.stringify(log), snapshot);
  });
});

// ─── (3) secondSceneUnlocked ────────────────────────────────────────────────

describe('secondSceneUnlocked', () => {
  it('is false for an empty log', () => {
    assert.equal(secondSceneUnlocked(emptyLog()), false);
  });

  it('is false when only solved is true (culprit still false)', () => {
    const log = solvedLog();
    assert.equal(log.solved, true);
    assert.equal(log.culprit, false);
    assert.equal(secondSceneUnlocked(log), false);
  });

  it('is false when only culprit is true (solved false) — guard against bad state', () => {
    const fake = { ...emptyLog(), culprit: true };
    assert.equal(secondSceneUnlocked(fake), false);
  });

  it('is true only when both solved and culprit are true', () => {
    const log = culpritLog();
    assert.equal(log.solved, true);
    assert.equal(log.culprit, true);
    assert.equal(secondSceneUnlocked(log), true);
  });
});

// ─── (4) loadLog ────────────────────────────────────────────────────────────

describe('loadLog', () => {
  it('upgrades a powerforge-case-v1 log to v2 schema with culprit false', () => {
    const v1 = {
      schema: 'powerforge-case-v1',
      found: ['EV-01', 'EV-02'],
      queries: 3,
      solved: false,
    };
    const result = loadLog(v1);
    assert.equal(result.schema, CASE_VERSION); // 'powerforge-case-v2'
    assert.equal(result.culprit, false);
    assert.deepEqual(result.found, ['EV-01', 'EV-02']);
    assert.equal(result.queries, 3);
  });

  it('refuses culprit:true when solved is false', () => {
    const bad = {
      schema: CASE_VERSION,
      found: SECOND_CLUES,
      queries: 5,
      solved: false,
      culprit: true,
    };
    const result = loadLog(bad);
    assert.equal(result.culprit, false);
  });

  it('refuses culprit:true when EV-06 is not in found', () => {
    // Build a found list that includes all SECOND_CLUES except EV-06
    const withoutEV06 = [
      ...Object.values(CLUES),
      ...SECOND_CLUES.filter(id => id !== 'EV-06'),
    ];
    const bad = {
      schema: CASE_VERSION,
      found: withoutEV06,
      queries: 7,
      solved: true,
      culprit: true,
    };
    const result = loadLog(bad);
    assert.equal(result.culprit, false);
  });

  it('round-trips a fully solved v2 log stably', () => {
    const original = culpritLog();
    const serialised = JSON.stringify(original);
    const reloaded = loadLog(JSON.parse(serialised));
    assert.equal(reloaded.schema, original.schema);
    assert.equal(reloaded.solved, original.solved);
    assert.equal(reloaded.culprit, original.culprit);
    assert.deepEqual(reloaded.found, original.found);
    assert.equal(reloaded.queries, original.queries);
    // Second round-trip is identical
    assert.deepEqual(reloaded, loadLog(JSON.parse(JSON.stringify(reloaded))));
  });

  it('accepts a JSON string input', () => {
    const log = culpritLog();
    const result = loadLog(JSON.stringify(log));
    assert.equal(result.culprit, true);
    assert.equal(result.solved, true);
  });

  it('returns an empty log for unknown schema versions', () => {
    const result = loadLog({ schema: 'powerforge-case-v0', found: [], queries: 0, solved: false });
    assert.deepEqual(result, emptyLog());
  });
});
