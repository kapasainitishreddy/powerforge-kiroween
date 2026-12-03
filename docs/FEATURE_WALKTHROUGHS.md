# PowerForge feature walkthroughs and design record

These notes cover the three features added on `feature/chronicle-studio` after the Chronicle Studio baseline. They are implementation records, not claims that the original spec generated the code. All combat, case and experiment facts come from the existing deterministic engines and local SQLite data.

## 1. The Thirteenth Bell conclusion changes a Forge Tales fight

### Reproducible walkthrough
1. Open `powerforge/case.html`. Use **Suggest a question** and **Ask** three times; the fixed parameterized queries discover all seven facts. (The suggestion order is deterministic; you can also ask the queries directly.) Each discovered row has a native **Cite** button that fills the first empty field of the active stage without submitting.
2. Present `EV-03`, `EV-04`, `EV-05` to solve the rope question.
3. In stage 2, cite `EV-05`, `EV-06`, `EV-07` to name Warden Pell.
4. In **Carry the conclusion into Forge Tales**, choose **Use this conclusion in Forge Tales**.
5. Open `powerforge/tales.html`, take the glass road to the Mirror Warden/crypt setup, and begin the fight with the case-evidence checkbox enabled.
6. Use **Guard** first. The log shows the cut-rope timing, and the shield is 11 after the 20-damage Glass lash: 19 Guard + 12 evidence - 20.
7. Choose **Export verified chronicle**. The JSON contains the exact EV-05/06/07 rows and a panel titled for encounter 1, turn 1, the cut-rope guard.

### Actual design decisions
- The only effect is derived from `SECOND_CLUES` (`EV-05`, `EV-06`, `EV-07`) through `loadLog`, which recomputes `solved` and `culprit` from discovered IDs. A stored `culprit: true` without the rows is not enough.
- `validateEvidenceEffect` accepts only the fixed schema, exact rows, exact conclusion text and the 12-shield mechanic. Unknown fields such as an attempted `absolute` modifier, edited claims, or other values throw. There is no user-facing effect editor.
- The effect is legal only on the Mirror Warden/crypt encounter, and it travels inside the `pair` step. `replayTale` re-validates it, so imported or edited records cannot change the mechanic.
- `model.js` adds `evidenceWard`/`evidenceWardUsed`. The first Guard gains 12 shield; later Guards do not. The state is part of deterministic replay.
- `chronicleTale` replays the story and every fight, writes an evidence block with the exact case rows, and adds a panel for the exact ward turn. Every panel remains a quotation with character offsets into a source block.

### Focused tests
`tests/powerforge-case-effect.test.mjs` (6 tests) uses `node:sqlite` with the same parameterized SQL as the case worker, proves the shield difference against a control, rejects tampered/absolute effects, checks deterministic replay, and verifies the chronicle citations and UI wiring.

## 2. Bounded balance challenges on the Forge Lab SQLite worker

### Reproducible walkthrough
1. Open `powerforge/forge-lab.html` and build the 2,304-experiment matrix.
2. In **Set a balance challenge**, choose two souls, arena, opponent, a declared policy (or any), minimum final health, maximum turns and an optional forbidden action.
3. Run the challenge. The table compares all four declared policies for that exact scenario, with pass/fail reasons and explicit limits.
4. For a qualifying row, choose **Open verified replay** to play it, or **Fork this result** to open it at the fork controls.
5. Try an impossible bound such as 108 health in one turn: the result is a useful failure state, not an empty screen.

### Actual design decisions
- `validateChallenge` bounds the inputs: two valid souls, one arena, one opponent, one declared policy or `any`, 0–108 health, 1–60 turns and a whitelisted optional forbidden action. There is no free-form SQL.
- `challengeQuery` binds the four scenario values. All four policies are returned so the comparison is controlled; the selected policy is evaluated separately.
- `evaluateChallenge` reports per-policy pass/fail and reasons, qualifying IDs, scenario, policy and limits. It does not claim optimality, exhaustive search or player win probability.
- Opening a result goes through the existing `selectReplay`, which re-verifies the stored summary and trace before the battle screen accepts it. The Fork action opens the same verified replay at `#forkBlock`.
- The worker owns the query; the UI only renders verified results. Empty/failure states explain that no declared policy met the bounds.

### Focused tests
`tests/powerforge-challenge.test.mjs` (6 tests) builds the real matrix, checks the four bound parameters, compares every policy against an independent `simulate` oracle, exercises strict and selected-policy challenges, confirms a tampered stored statistic is rejected on open, and checks the UI wiring.

## 3. Ashbound Road expedition comic

### Reproducible walkthrough
1. Open `powerforge/` and use **Import and verify replay** with `tests/fixtures/expedition-full.json` (or export your own completed road).
2. The expedition comic appears with all three encounters, per-turn health and both **Bind the ember** choices.
3. Use **Jump to recorded turn** (for example `1:1`) to inspect that exact read-only state, then **Back to live**.
4. Choose **Export offline expedition comic**. The downloaded HTML has jump anchors, all three encounters, health, rest choices, the inert expedition JSON, and art/source attribution.

### Actual design decisions
- `buildExpeditionComic` calls `replayExpedition` first. It segments actions exactly like the strict replay, captures per-turn states with carry-over, and marks unreached encounters rather than inventing them.
- Rest/press choices and resulting health/energy/shield are recomputed with `carryAfter` from the replayed battles.
- The exporter was deliberately rewritten as small row-rendering functions (`renderTurnLink`, `renderFrameLine`, `renderTurnFrame`, `renderEncounter`) joined as arrays. This removed nested template literals after parser failures; text is escaped in each row.
- The offline file embeds the expedition JSON as inert data and keeps the event-kind art disclosure, MIT/public-domain note and repository link. Art is optional: if `embedScenes` fails, the export still succeeds with attribution and no images.

### Focused tests
`tests/powerforge-expedition-comic.test.mjs` (6 tests) uses the checked-in full fixture, independently checks a turn state with `createBattle`/`act`, verifies rest choices, rejects tampered replays, checks all three encounters and jump anchors, and verifies offline attribution/art.

## 7. Cross-examine two statements

### Reproducible walkthrough
1. Discover facts through the real SQLite questions in `powerforge/case.html`.
2. In **Cross-examine two statements**, choose two discovered IDs and compare. The cards show the exact quote, witness, place, hour and signed status.
3. EV-03 + EV-05 corroborates the cut rope without identifying a person; EV-04 + EV-05 contrasts the stair and tower; EV-06 + EV-07 links key access and the sooty return. Other pairs get a neutral reminder to compare times and sources.
4. The comparison never changes the saved case or submits an accusation.

### Actual design decisions
- `crossExamine` in `case-model.js` validates both IDs against the canonical log, requires them to be discovered and distinct, and returns copies of the exact rows. Authored relationships exist only for the three real pairs above; all others are neutral.
- The UI uses native labelled selects and a button, with responsive cards. It never calls `accuse`, writes storage or reveals undiscovered rows.

### Focused tests
`tests/powerforge-cross-examine.test.mjs` (6 tests) covers the three authored pairs, neutral pairs, same/undiscovered/invalid IDs, read-only behavior and UI wiring. `tests/case-cross-examine.browser.cjs` uses real SQLite discovery at 390px and confirms no case mutation.

## 6. Shareable case report
### Reproducible walkthrough
1. In `powerforge/case.html`, make progress (or solve both stages).
2. Choose **Download case report**. The browser downloads a plain-text report separate from the JSON backup.
3. A partial report lists only discovered facts and says no conclusion is verified. A solved report includes the verified stage conclusions and the case effect available in Forge Tales.

### Actual design decisions
- `case-report.js` uses `loadLog`, the existing `timeline` ordering and `sceneUnlocked`/`secondSceneUnlocked`/`caseConclusion`. It never reads storage, mutates the log or includes undiscovered facts/hidden resolution.
- Empty logs produce an accessible status instead of a download. Success reports counts and question total.
- The report is plain text with hour groups, IDs, witnesses, places, claims and signed status; the JSON backup remains a separate control.

### Focused tests
`tests/powerforge-case-report.test.mjs` (5 tests) covers empty/partial/solved content, chronology, signed status and UI wiring. `tests/case-report.browser.cjs` downloads actual report bytes at 390px for partial and solved cases and verifies the saved log is unchanged.

## 5. Portable case log backup and restore
### Reproducible walkthrough
1. In `powerforge/case.html`, discover facts through the real SQLite questions, then use **Export case log**. The download is a versioned `powerforge-case-backup-v1` JSON file capped at 4 KB and contains only the log.
2. In another browser profile, open the case page and choose **Import case log**. The file is validated before storage or UI changes. If progress already exists, confirm replacement or cancel.
3. A valid restore rebuilds discovered facts, question count, stage status and the conclusion card. It does not set the Forge Tales effect; use **Use this conclusion in Forge Tales** explicitly.
4. An invalid file (bad JSON, unknown evidence, impossible solved claim, oversized) is rejected and leaves the current log untouched.

### Actual design decisions
- `createCaseBackup` exports the canonical log only; `serializeCaseBackup` caps the JSON at 4 KB. `parseCaseBackup` rejects unknown schemas/fields/evidence/duplicates, invalid question counts and impossible solved/culprit claims rather than dropping entries.
- Import validates first, then asks for confirmation only when progress exists, then writes storage and renders. Failure changes nothing but the status message.
- `CASE_EFFECT_KEY` is not referenced by the import handler; Forge Tales is untouched.

### Focused tests
`tests/powerforge-case-backup.test.mjs` (5 tests) covers round-trips, size cap, malformed/unknown/impossible files, no silent upgrade and UI wiring. `tests/case-backup.browser.cjs` transfers the actual downloaded file between two isolated contexts, verifies restored progress and round-trip export, checks invalid files leave persisted progress alone, and exercises cancel/accept replacement confirmation.

## 4. Bell Inquest paired testimony
### Reproducible walkthrough
1. Complete the real case path above and save the conclusion into Forge Tales.
2. Take the glass road, keep the validated conclusion enabled, and begin the Mirror Warden fight.
3. Before Guard, **The Bell Inquest** is visible but unavailable and says it is waiting for the first Guard. Use **Guard**.
4. Choose **Compare the two testimonies**. The table shows the same loadout/actions with and without the conclusion: +12 ward grant, 11 vs 0 post-strike shield, 108 vs 107 post-strike health, exact EV-05/06/07 and turn 1.
5. Choose **Download comparison receipt**. The `powerforge-bell-inquest-v1` JSON contains both replay inputs, outcomes, PROV vocabulary and limits; `verifyBellInquestReceipt` recomputes it.

### Actual design decisions
- `bell-inquest.js` is pure. It validates the whole tale record, finds the evidence-bearing pair and first Guard, then replays the same prefix through `replayBattle` (baseline) and `createBattle`/`act` (ward row). It never mutates the live tale or record.
- The +12 grant is a rule input; post-strike shield/health are outcomes. Pre-Guard states are compared, and mismatches, arbitrary IDs, missing Guards or incomplete records are unavailable.
- No rule version or older import changed. The receipt is a separate schema, not a new combat replay version.

### Focused tests
`tests/powerforge-bell-inquest.test.mjs` (6 tests) uses the real SQLite case path, proves the 11 vs 0 shield and 108 vs 107 health split, checks no mutation, rejects tampered/absolute records, and round-trips the receipt. `tests/bell-inquest.browser.cjs` is the separate normal-path browser acceptance.

## Research and licenses

- **MDA:** Robin Hunicke, Marc LeBlanc, Robert Zubek, [MDA: A Formal Approach to Game Design and Game Research](https://www.cs.northwestern.edu/~hunicke/pubs/MDA.pdf) (2004). Informed the separation of explicit mechanics (rules), dynamics (fixed-policy runs and tradeoffs) and aesthetics (evidence/story presentation). No code or prose was reused.
- **PROV:** W3C, [PROV-DM: The PROV Data Model](https://www.w3.org/TR/prov-dm/). Informed the entity/activity/agent split: case evidence and replay records are entities, verification/simulation are activities, and the deterministic engine/editor is the responsible agent. No code was reused.
- **Reading limit:** direct full-text fetches of both primary sources returned HTTP 403 in this environment. Indexed primary-source excerpts were read and are cited above; no broader claim about the papers is made.
- **SQLite/sql.js:** sql.js 1.16.0 is MIT, with the full notice in `powerforge/SQLJS-LICENSE.txt`; SQLite is public domain (<https://sqlite.org/copyright.html>). `powerforge/FORGE_LAB_VENDOR.md` records the adapter and hashes. Re-verified SHA-256: `sql-wasm.js` `6cbeb68bd88a29dc89da39d46726353027060c1d1e37d282f69af50cce61921d`, `sql-wasm.wasm` `43bbcdd44287e5a2db3b6b5af34b1a3485a7a441285d247976c1ebe3c61f8dbf`, `SQLJS-LICENSE.txt` `f1c6fb37bb37afa4b52c52c37b17c98b2b1d0f900a74a4a8f86cce047cd88f76`. No new dependency was added.
- **Fonts:** Manrope and Space Grotesk are linked under SIL OFL 1.1; no font binaries are distributed.

## Verification log

- `npm test`: 214 tests, 214 pass, 0 fail (11 suites).
- `npm run build`: `Built PowerForge into public/`.
- `node --check` on every new/modified module, including the exporter and browser script: pass.
- Local HTTP cache check: 75 files, 0 failures; studio page 200.
- `git diff --check`: run before commit; no whitespace errors.
- Browser acceptance script: `tests/powerforge-acceptance.browser.cjs`, syntax-checked. A real Chromium launch was attempted with the sandbox's Playwright and Chrome for Testing binary. The browser process crashed in this sandbox (`chrome_crashpad_handler`/SIGTRAP), so **no real-browser pass is claimed here**. The script is the runnable local acceptance for Codex; it starts the repo server when `BASE_URL` is absent, supports `PLAYWRIGHT_MODULE`, `BROWSERS`, per-browser executable overrides and `FORGE_ARTIFACTS`, and checks all three workflows at 390 and 1280 widths.
- Bell Inquest acceptance: `tests/bell-inquest.browser.cjs`, syntax-checked, for the normal case-to-combat paired comparison and receipt.
- Case cite acceptance: `tests/case-cite.browser.cjs`, syntax-checked, for 390px logged-row citing, duplicate/full rejection and the conclusion handoff.