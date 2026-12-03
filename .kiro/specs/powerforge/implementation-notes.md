# PowerForge implementation notes (post-baseline)

This file records actual implementation decisions for the three features added on `feature/chronicle-studio`. It is not a spec-to-code generation claim and does not rewrite the author-prepared requirements, design or handoff tasks.

## Evidence changes the fight
- `powerforge/case-effect.js` derives one fixed effect from the real stage-2 case (`EV-05/06/07`) via `loadLog`, and rejects unknown fields, edited evidence text and absolute values. No user-authored evidence or effect editor exists.
- `powerforge/model.js` applies the validated 12-shield bonus to the first Guard only, with `evidenceWardUsed` in deterministic state.
- `powerforge/tales.js` allows the effect only on the Mirror Warden/crypt fight, embeds it in the `pair` step, and re-validates it on replay.
- `powerforge/chronicle.js` adds `chronicleTale`, which replays the story and fights and cites exact evidence rows and the ward turn.
- UI: `case.html`/`case-ui.js` expose the conclusion; `tales.html`/`tales-ui.js` offer the validated checkbox and export the chronicle.

## Playable balance experiments
- `powerforge/forge-lab-model.js` adds `validateChallenge`, `challengeQuery` and `evaluateChallenge`: bounded structured inputs, four bound scenario parameters, controlled policy comparison, explicit pass/fail/reasons/limits.
- `powerforge/forge-lab-db.js` adds `challengeRows`; `forge-lab-worker.js` runs it against the existing SQLite matrix. Opening uses `selectReplay` and strict verification; the Fork action opens the same replay at `#forkBlock`.
- UI: `forge-lab.html`/`forge-lab-ui.js` add the challenge form, table, failure states and open/fork actions.

## Expedition comics
- `powerforge/expedition-comic.js` calls `replayExpedition` first, captures all planned encounters and per-turn states, records rest/press choices with `carryAfter`, and marks unreached legs.
- The HTML exporter uses direct row renderers and array joins, with explicit escaping, after nested template literals caused parser failures. It embeds the inert expedition JSON and retains art/source attribution offline.
- UI: `index.html`/`app.js` add the expedition comic, recorded-turn jump and offline export.

## Verification and limits
- Focused tests: `tests/powerforge-case-effect.test.mjs`, `tests/powerforge-challenge.test.mjs`, `tests/powerforge-expedition-comic.test.mjs`; full fixture `tests/fixtures/expedition-full.json`.
- Selector guard: `tests/powerforge-selector-wiring.test.mjs` audits every UI module's static ID references against its HTML and catches the Forge Lab `getElementById('#...')` initialization bug.
- Bell Inquest: `powerforge/bell-inquest.js` replays the same first-Guard prefix through `replayBattle` and `createBattle`/`act`, separates the +12 grant from post-strike shield/health, and exports a verified `powerforge-bell-inquest-v1` receipt. Tests: `tests/powerforge-bell-inquest.test.mjs`; browser acceptance: `tests/bell-inquest.browser.cjs`.
- Case citation: `citeEvidence` in `case-model.js` fills the first empty active-stage slot only from the validated log, rejects duplicates/full stages and never submits. `case-ui.js` adds native per-row Cite buttons that preserve focus. Tests: `tests/powerforge-case-cite.test.mjs`; browser acceptance: `tests/case-cite.browser.cjs`.
- Case backup: `powerforge-case-backup-v1` is a 4 KB-capped log-only export. `parseCaseBackup` strictly validates schema, evidence IDs, question count and conclusion prerequisites before storage/UI changes, and the import handler confirms replacement when progress exists. It never sets `CASE_EFFECT_KEY`. Tests: `tests/powerforge-case-backup.test.mjs`; two-context browser acceptance: `tests/case-backup.browser.cjs`.
- Case report: `case-report.js` builds a plain-text report from the saved log only, using the existing timeline and verified stage rules; partial reports never reveal undiscovered facts or the hidden resolution. Tests: `tests/powerforge-case-report.test.mjs`; real-download browser acceptance: `tests/case-report.browser.cjs`.
- Cross-examination: `crossExamine` in `case-model.js` compares two discovered statements with exact rows and authored relationships for three real pairs, plus a neutral reminder for others. It is read-only and never reveals undiscovered evidence. Tests: `tests/powerforge-cross-examine.test.mjs`; browser acceptance: `tests/case-cross-examine.browser.cjs`.
- Browser acceptance: `tests/powerforge-acceptance.browser.cjs` (Playwright; env/base URL documented in `docs/FEATURE_WALKTHROUGHS.md`). The Kiro sandbox Chromium launch crashed (crashpad/SIGTRAP), so no real-browser pass is claimed here; Codex will run it locally.
- `npm test` 214 passing; `npm run build` passes; 75 cached assets serve with 0 failures; `node --check` passes on all new modules and the browser script.
- Research: MDA and PROV-DM informed design concepts only; no code or prose reused. Direct full-text fetches returned 403. sql.js remains MIT and SQLite public domain; no new dependency.