# Talos controlled comparison workbench (requirements, design, evidence)

Date: December 3, 2026
Base: `008635bbab7d7564b50ff8fcb3a5b9dd5000a7d8` (exact `origin/main`)
Branch: `talos-controlled-workbench`
Model: Amazon Ergo. This is an implementation and acceptance record, not a claim of spec-to-code generation.

## Requirements

1. After a built-in sample or uploaded Bell Inquest receipt verifies, show a compact controlled experiment workbench before the long evidence tables. The first action is immediate: the defaults are recorded Guard and omit EV-05, so one activation of **Run comparison** reveals a real gate rejection and its outcome.
2. The user chooses one timing (recorded Guard or hypothetical Strike then Guard) and one treatment (all three citations, or exactly one of EV-05/EV-06/EV-07 omitted), then explicitly runs the comparison. Nothing is computed or displayed as a result before that action.
3. Show full evidence and the chosen treatment side by side with the held-fixed inputs and the actual resulting health and shield. Show the gate decision, ward grant, post-strike shield, post-strike health, energy and foe health for each run.
4. Every number comes from the existing `citationSensitivity` report, which uses the real `validateEvidenceEffect` gate and `buildBellInquest` paired replay. `workbenchComparison` only selects rows from that report; there is no second combat implementation and no hard-coded result value.
5. Reuse the existing sensitivity report export. The workbench button downloads the same `powerforge-talos-sensitivity.json` recomputed from the verified receipt at click time; it does not invent a new format or unverified selection context.
6. The canonical verified receipt and its source citations stay read-only. Workbench state is in-memory only: no storage, case log, conclusion, tale, battle, import, replay or sample journey writes. The direct `tales.html#talosSample` path is covered.
7. Changing either control clears the prior result and announces that the controls changed. **Reset lab inputs** restores recorded Guard + omit EV-05 and clears the result. Repeated runs replace the result. A rejected receipt, a new sample or a new upload removes the workbench and any stale comparison.
8. Use native fieldset/legend groups, radio inputs with labels, submit/reset buttons, `role=status`, a labelled focusable result region, visible focus and text (not colour-only) gate outcomes. At 390px the cards stack; on desktop they sit side by side. The workbench uses cards rather than another wide table, so the existing mobile computed summary remains sufficient.
9. Describe the actions as a deterministic game simulation. There is no random seed in this engine, so the held-fixed panel states that both runs share the same deterministic opening state, loadout, arena, foe, rules and action prefix.

## Design

- `powerforge/talos-sensitivity.js` exports `workbenchComparison(report, {timing, treatment})`. It validates the selection, picks `report.recorded` or `report.hypothetical`, and returns the existing full row plus either the same full row (control pair) or the matching omission row. It returns the real gate message, ward state, outcomes, contrast and one `fixed` object shared by the pair. Unavailable timings return the real reason and no numbers.
- `powerforge/talos-archive-ui.js` renders the workbench inside the verified result, before the computed summary and citations. Run calls `citationSensitivity(verifiedReceipt)` (which re-verifies the receipt) and then `workbenchComparison`. It never calls `buildBellInquest`, `replayBattle` or `validateEvidenceEffect` directly. A form `change` clears the result; reset restores defaults; a new receipt re-renders the whole result.
- `powerforge/tales.css` adds the responsive two-column controls/cards and a one-column 390px layout. No new route, dependency, service or storage key.
- `service-worker.js` cache key becomes `powerforge-talos-workbench-v1` so returning clients receive the changed UI.

### Primary-source note (matched fixed inputs)

The design applies the NIST/SEMATECH e-Handbook section [4.3.1, What is design of experiments (DOE)?](https://www.itl.nist.gov/div898/handbook/pmd/section3/pmd31.htm): an experiment is a systematic comparison in which inputs are deliberately set so the effect of a chosen factor can be isolated. Here the fixed inputs are the deterministic opening state, loadout, arena, foe, rules and action prefix; the single factor is the evidence treatment (with timing as the explicitly selected prefix). This is a deterministic game simulation, not an empirical causal estimate. Source content was rephrased for compliance with licensing restrictions.

### ACM-style functional/reusable evidence

The comparison is functional (executable, repeatable code, not screenshots), reusable (the same exported selector and report serve sample, upload and report export), and inspectable (unit and browser tests assert both timing pairs and all three omission gates against the real gate and replay builder).

## Tasks and evidence

- [x] Add the one-change selector over the existing sensitivity report.
- [x] Render accessible native controls, side-by-side outcomes, held-fixed inputs, reset and stale clearing.
- [x] Reuse the existing report export and keep the canonical receipt/citations read-only.
- [x] Cover both timing pairs, all three omission gates, fixed inputs, worksheet isolation, wrong receipts and zero storage calls in `tests/powerforge-talos-workbench.test.mjs`.
- [x] Add `tests/talos-workbench.browser.cjs` for 390px and desktop, keyboard, errors, initialized-storage baseline and direct sample.
- [x] Update README, KIRO_USAGE, cache key and existing cache/doc test anchors.

Verification commands:

- `npm test`
- `npm run build`
- `node tests/talos-workbench.browser.cjs` (requires Playwright/browser; see report for actual status)
## Results (December 3, 2026)

- `npm test`: 255 tests, 255 pass, 0 fail.
- `npm run build`: `tools/build.mjs` built `public/` successfully.
- `node --check tests/talos-workbench.browser.cjs`: pass. A local `tools/serve.mjs` smoke check returned HTTP 200 for `powerforge/tales.html`, the sample JSON and the UI module on a non-default port.
- Browser execution: **not run in this sandbox**. Playwright and browser binaries are absent, and no dependency install was attempted. The targeted script is `tests/talos-workbench.browser.cjs`; run it with `node tests/talos-workbench.browser.cjs` (auto-starts the local server) or `BASE_URL=http://127.0.0.1:8080 node tests/talos-workbench.browser.cjs`, optionally with `BROWSERS=chromium,firefox,webkit` and the executable env vars documented in the script.
- Manual acceptance path: open `powerforge/tales.html#talosSample`; in the workbench choose timing and treatment, then **Run comparison**. Recorded Guard + omit EV-05 gives full 11 shield / 108 of 108 health against 0 / 107; hypothetical Strike then Guard + any one omission gives full 3 / 88 against 0 / 79. Change one control and confirm the result clears; **Reset lab inputs** restores recorded Guard + omit EV-05. Upload a tampered receipt and confirm `Rejected: ...`, no workbench and no stale result. Repeat at 390px and desktop using Tab, Space and Enter, and confirm localStorage is unchanged after normal startup.