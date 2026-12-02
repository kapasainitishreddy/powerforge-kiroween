# How PowerForge used Kiro

## Chronicle Studio accessibility refinement · December 2, 2026

One evidence-based judge-focused loop on the existing `feature/chronicle-studio` branch. I re-read the category spec, current implementation, tests and diff, then fixed the single clearest gap: every panel rendered the same three control names ("Edit panel", "Approve panel", "Remove panel"). A screen-reader user navigating by control could not tell which panel a button acted on.

- **Exact change:** added `panelActionLabel(action, panel, index)` in `powerforge/chronicle-studio.js` and bound it to `aria-label` on the three panel actions in `chronicle-studio-ui.js`. Names now include position and title, for example "Edit panel 2: Turn 2: the fusion"; visible labels are unchanged and the visible text remains a prefix of the accessible name. Empty titles fall back to "Untitled panel". No new feature, dependency or export change.
- **Focused regressions:** `tests/powerforge-chronicle-studio.test.mjs` now has 15 tests. New coverage checks distinct names for identical titles, the empty-title fallback, and that all three rendered panel-action buttons carry the context-rich `aria-label`.
- **Checks:** `npm test` 162 passing (161 before this loop); `npm run build` passes; `node --check` on both studio modules passes; existing local HTTP check served all 71 cached assets with zero failures and the studio page returned 200; `git diff --check` passes. Diff review showed only the helper, its three bindings and tests.
- **Commit:** [90c3c80](https://github.com/kapasainitishreddy/powerforge-kiroween/commit/90c3c80382c96ea974e056a74ab341a32442a20c). No push, deploy, publish, visibility change, submission, external model or browser harness.
- **Kiro credit estimate for this refinement (assistant estimate, not metered):** roughly 5–10 credits for one focused edit/test/commit loop. This is separate from account-verified usage. The account-side figure supplied for this session is 34.81 credits previously verified for category use, leaving 765.19 under the 800 cap; I did not independently re-check the account meter.

## Chronicle Studio · December 2, 2026

Amazon Ergo in Kiro Web built **Chronicle Studio** (`powerforge/chronicle-studio.html`, `chronicle-studio.js`, `chronicle-studio-ui.js`, `chronicle-studio.css`). It turns a replay-verified battle into accessible, editable panel-by-panel story evidence with event provenance and explicit limits.

- **Gap confirmed before coding:** `chronicle.js` already built a validated Panelmancer project headlessly, `stitch-proof.html` verified a fixed sample read-only, and the battle screen exported a static comic. No page loaded an arbitrary verified replay for panel editing, showed per-event provenance, or exported an accessible evidence document. This is the gap the studio fills.
- **Reuse, no new dependency:** `replayBattle`/`battleTimeline` for truth, `chronicleProject`/`chronicleTurns` for source blocks and key panels, Panelmancer's `validateProject`, `updatePanel`, `approvePanel`, `removePanel` and `audit` for editorial semantics, plus the shared command menu, undo, toast and responsive primitives. The package still has no runtime dependencies.
- **Workflow:** load the current autosaved battle, a deterministic sample or an imported `powerforge-replay-v1`; two fresh replay runs must agree before editing. Every replayed turn is a source block. Panels can be added from omitted events, edited, locally approved, unapproved or removed. Caption edits become adaptations, keep the original exact quotation, and reset review. Exports: one offline accessible HTML evidence reader, an evidence JSON file, and the existing Panelmancer project contract.
- **Honest limits:** the studio and both exports state that deterministic replay does not prove authorship, that panels are a selection rather than the whole battle, that adaptations are not quotations, that review is local, that expedition records are out of scope, and that no runtime imagery is presented as evidence. The HTML reader embeds the replay and project as inert JSON, uses semantic headings/lists/details, text badges, visible focus, responsive layout and reduced-motion/print styles.
- **Regressions:** `tests/powerforge-chronicle-studio.test.mjs` adds 14 tests covering provenance, adaptation, review reset, add/remove, the 24-panel cap, fail-closed imports, restore, evidence JSON, escaped accessible offline HTML, page wiring and cache-file existence. The navigation suite now covers five pages. `npm test`: 161 passing (144 baseline). `npm run build`: passes. `node --check` on the new modules: passes.
- **Checks not claimed:** no Playwright or other browser harness was run, per the session instruction to use reliable checks; no hosted-origin, real-device, cross-browser or assistive-technology acceptance is claimed. No previous-winner research was checked into the repo. Web search was reachable, but Devpost winner/gallery fetches returned HTTP 403, so no previous-winner patterns or results are asserted here.
- **Boundaries:** work is on `feature/chronicle-studio`. No deploy, publish, visibility change, contest submission or other model/agent was used. [Feature commit](https://github.com/kapasainitishreddy/powerforge-kiroween/commit/11cee4bd721733e8dc7ac8da4672248978ff427b).

## Forge Lab replay evidence · December 2, 2026

Amazon Ergo in Kiro Web built **Inspect replay evidence**. The worker reads a selected experiment and its ordered action trace from the actual local SQLite tables. The inspector compares the stored summary with a run of the battle simulator and checks the stored step sequence. It shows a mismatch if either check fails. Kiro added a regression using an intentionally incorrect statistic in a test database and recorded a passing 144-test run and build. [Kiro commit](https://github.com/kapasainitishreddy/powerforge-kiroween/commit/9abe93d53024f4bd8f855ca2a204d18731cd05f9) · [Kiro session](https://app.kiro.dev/session/d32da725-97cb-4eb6-846a-aa40e4578bed)

Codex reviewed the result, added the experiment identity check, prevented stale results from reappearing after filter or page changes, and kept both comparison column headings available at phone width.

Private draft for the submission's Kiro fields. Every row says what was used and what was not.

| Kiro feature | Used? | How it was used | Why it mattered / evidence |
|---|---|---|---|
| Kiro CLI | Yes | Local `kiro-cli chat` requests, read-only file access, for drafts and reviews | Drafts were checked and corrected before anything was kept; see the entry-specific rows |
| Kiro Web | Yes | Bounded sessions (Nov 17, 22, 28) for design, independent test run and defect review | Independent verification of the private branch; one session found no defects, one design draft needed corrections |
| Kiro IDE / Crew | No | None recorded, none claimed | n/a |
| Specs | Authored, not executed | `.kiro/specs/powerforge/` has requirements, design and tasks written for this product | Preparation artifacts. No spec-to-code generation is claimed. |
| Steering | Configured | `.kiro/steering/product-quality.md` | Configuration, not execution evidence |
| Agent hook | Configured | `.kiro/hooks/verify-on-change.json` runs the Node tests after a file save | Configuration; no hook execution log exists |
| Custom agent | Configured | `.kiro/agents/kiroween-quality.json` | Configuration; no execution log |
| MCP / powers | No | Not used | n/a |
| Property-based testing | Product tests only | Replay determinism and fork tests in the Node suite. | Product evidence, not a Kiro feature claim |

## Entry-specific use
A Kiro Web session (Nov 17, "Verify Combat Simulation Trace Steps") proposed trace-verification design and scenarios for the Forge Lab replay. The draft omitted replay validation, left unsupported-rule and post-terminal gaps and used wrong test imports; the assistant corrected these. A Kiro Web read-only review (Nov 28) of the Ashbound Road expedition found no concrete defects. A read-only CLI review on Dec 1 checked the README stitch table against the code, and one of its findings was rejected as wrong after checking.

On Dec 1 a Kiro CLI read-only review of PowerForge returned a latent replay-error claim that was not reproduced, so no change was made from it. A second Kiro CLI request drafted `tests/powerforge-replay-hardening.test.mjs` (8 tests of `replayBattle`: wrong schema, unknown rules value, over 500 actions, unknown action, action after the battle ends, unaffordable action, and valid replays with and without the rules field). The draft passed on its first run. The assistant then checked it by removing each guard in `replayBattle` in turn: the draft's tests for the over-500 limit, post-battle action and unaffordable action each failed when their guard was removed. The assistant replaced about 40 lines of rambling working-out in a test comment with a two-line explanation. The test logic is Kiro's, unchanged. No product code was changed.

A third Dec 1 Kiro CLI request (read-only) drafted a navigation-consistency test for the four PowerForge pages. The assistant found the four pages used different names for the same links ("Laboratory", "Play encounter", "Encounter", "SQLite Lab"), and the Forge Lab and Stitch Proof pages had no brand mark, shared palette or fonts. Kiro's draft was cut off and written for file shapes that did not match (it assumed the index link was `./`), so it was discarded; the assistant wrote `tests/powerforge-nav-consistency.test.mjs` (12 tests; 3 failed before the fix, all pass after). The assistant made the fixes: one label set on all pages, `polish.css` and fonts on the two lab pages, brand mark. Kiro's contribution is the finding of the test idea only. Checked in a real browser: both pages render in the product style, Forge Lab builds 2,304 experiments (1174 match "Won"), and the three Stitch Proof checks run. The assistant also replaced an internal to-do sentence in the public README with a plain statement.

A fourth Dec 1 Kiro CLI request (read-only) drafted the clean ending of the public PowerForge README (technical structure, limits, tests, licences) to replace a dated progress log. The assistant checked each fact against the repo (the test files, the vendor notes and the licence file exist; the sql.js and SQLite links match `FORGE_LAB_VENDOR.md`), cut the dated and internal-status sentences that remained in the upper half, and wrote `tests/powerforge-readme-public.test.mjs` (4 tests). The draft's text was kept as written. Kiro's part: the replacement sections. Assistant's part: the fact check, the cleanup of the top half and the test.

## Models and credits
Requests used Kiro CLI and Kiro Web. Credits came from the included hackathon bonus pool. No paid plan, top-up or upgrade was used. The account meter lags, so exact spend is not claimed.

## Limits
These are Kiro-assisted, assistant-corrected contributions, not Kiro authorship of any whole product. Judges decide whether Kiro use is sufficient. Only listed use is claimed.

## The Thirteenth Bell (assistant plus Kiro)
- Assistant: case-model.js, case.html, case-ui.js, case-worker.js, case.css, a link from Forge Lab, the real-SQLite test file (5 tests).
- Kiro CLI: drafted tests/powerforge-case-model.test.mjs (39 tests, passed first run). Mutation checks caught only 1 of 5 of my mutations; the other 4 were equivalent or untested by it, so the real-SQLite tests were added.
- Browser: asked three questions, found 4 of 5 facts, rejected a bad accusation, accepted EV-03/EV-04/EV-05, unlocked the scene, and the log resumed after reload.
- Open source: sql.js (already vendored, licence in SQLJS-LICENSE.txt). No research paper was opened for this feature, so none is cited.
- Sources opened later (search result pages and abstract only, not the full paper): Knight Lab sql-mysteries (MIT code licence seen), COMPSAC 2022 SQL Murder Mystery abstract. Cited as prior art in README. No code used.

## Second clue chain and timeline (assistant plus Kiro)
- Assistant: two more evidence rows (EV-06, EV-07), the stage-2 accusation (needs stage 1 solved first), the v1 to v2 log upgrade, the discovered-facts timeline (drawn with DOM-created SVG, no innerHTML), UI and CSS. Fixed my own clipped chart after a real screenshot.
- Kiro CLI: drafted tests/powerforge-case-second-clue.test.mjs (24 tests). Mutation checks: it caught 2 of 5; the gate, the wrong-set and the sort mutations survived, so I wrote tests/powerforge-case-stage-two.test.mjs (5 tests) that catch those three.
- Browser: found all 7 facts, stage 1 accepted, a wrong second set rejected, EV-05/06/07 accepted, second scene unlocked and survived a reload. A stored v1 log loaded and showed the second stage.

## Suggest a question (Dec 2, assistant work, no Kiro used)
Kiro was signed out. The assistant added a "Suggest a question" button to the Thirteenth Bell case: `suggestQuestion(log)` picks the question and value that would turn up the most facts not yet in the log, using the same matching rules as the SQL templates, and says only how many new facts to expect, never which. tests/powerforge-case-suggest.test.mjs (7 tests). Mutation checks: hour questions counting unsigned rows, picking the minimum gain and ignoring the log each failed tests; two mutations (no null guard, no zero-gain filter) survived as equivalent. Browser check against the real local SQLite: the promised gains (4, 2, 1) matched the rows returned and all seven facts were found in three questions. Trade-off: following the nudge makes the first stage quick, so it is a hint button, not part of the story.

## Case file accessibility and Windows test portability (Dec 2, assistant + Windows path fix)
- **Accessibility improvements to the Thirteenth Bell case file:** Enhanced case-ui.js, case.html, and case.css to improve clarity and keyboard usability. Added: (1) clearer starting objective in HTML intro ("Your goal:..."); (2) real-time feedback for evidence input fields (accuseFeedback, culpritFeedback elements showing count of entered IDs and duplicate warnings); (3) unified stage-status rendering (stageOneStatus, stageTwoStatus) using case model's sceneUnlocked and secondSceneUnlocked; (4) semantic HTML with fieldsets, legends, and aria-labels on input fields; (5) improved form feedback using role="status" and aria-live="polite". All fields remain fully keyboard navigable with Tab and Enter. Story discovery, replay, and real SQLite queries are preserved unchanged.
- **Windows npm test path fix:** Fixed ENOENT error on Windows in tests/forge-lab.test.mjs where `new URL(..., import.meta.url).pathname` returned drive-letter-doubled paths like `C:\C:\...sql-wasm.wasm`. Changed to use Node.js built-in `fileURLToPath()` from the 'url' module for cross-platform correctness. Both the sql-wasm.js path (__dirname) and sql-wasm.wasm path (locateFile callback) now use proper conversion. Added tests/windows-path-portability.test.mjs (4 tests) and tests/case-ui-wiring.test.mjs (8 tests) verifying fixes and guarding against missing or duplicate markup and failed startup.
- **Test counts:** npm test now runs 143 tests across 11 suites (up from 130); all pass. npm run build completes successfully. No changes to model.js, SQL query logic, or case-model.js behavior. The case remains deterministic and fully testable with the real vendored SQLite/WASM.

