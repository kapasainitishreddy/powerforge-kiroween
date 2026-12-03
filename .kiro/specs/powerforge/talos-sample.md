# Talos verified sample receipt (acceptance notes)

A read-only sample receipt for first-time reviewers, added in a fresh worktree from the deployed `dfcc5648290da1a30f648888edb3dccf4dc6b2f2`. This is an implementation and acceptance record, not a claim of spec-to-code generation.

## Gap
A first-time judge could only see the Talos experiment after playing the SQLite case and the Mirror Warden encounter, or after receiving a receipt file. On phones, the post-Guard outcomes sat in a sideways-scrolling table with little indication.

## Acceptance criteria
1. `powerforge/samples/talos-bell-inquest-sample.json` is a byte copy of the canonical fixture `tests/fixtures/talos-receipt.json` (compared after CRLF normalization) and equals a fresh `bellInquestReceipt(buildBellInquest(...))`.
2. **Open the verified sample receipt** (`#talosSampleOpen`, native button inside `#talosSample`) fetches that same-origin file relative to the archive module and passes the text to the same `verifyTalosReceipt` → render → `citationSensitivity` path as an upload. Status: "Sample receipt reproduces this simulation." The result is labelled as the sample.
3. Deep link `tales.html#talosSample` (relative, so it works under the GitHub Pages project base) opens the sample on load. The evidence-journey card links to it (`#journeySampleLink`), and a same-page click re-opens it even if the hash is unchanged.
4. Manual upload and the full case path are unchanged. An uploaded file replaces the sample, a rejected file clears it, and a slower sample load cannot overwrite a newer file.
5. Errors give a status: `Sample unavailable: ... (HTTP 404). You can still choose a receipt file.`, a network failure message, or `Sample rejected: <verifier reason>`. No stale result stays on screen.
6. No storage access: the archive and the sample never read or write localStorage, case logs, conclusions, tale or battle saves.
7. Every verified result shows a short **Computed result** list from the sensitivity report, for example "all three citations shield 11, health 108 / 108; without the conclusion or with any one citation removed shield 0, health 107 / 108", plus the hypothetical Strike then Guard figures (3/88 vs 0/79). At 560px and below, each existing semantic table region gets a visible cue: swipe sideways, or focus and use the arrow keys.

## Verification
- `tests/powerforge-talos-sample.test.mjs`: sample equals the canonical fixture and recomputation; same sensitivity output as the fixture; HTML controls and relative deep link; cache pin; the real UI module through a DOM double for deep link, button, journey-link click, file replacement, rejection clearing, the slow-sample race and 404/offline/wrong-schema errors; zero storage calls.
- `tests/talos-sample.browser.cjs`: 390px Playwright acceptance for the same flows with real layout (summary on screen, cue visible, keyboard scrolling of the table region, no horizontal overflow) and full localStorage snapshots. Syntax-checked here; run locally with Playwright.
- Cache key `powerforge-judge-gap-v1`, with the sample JSON in the offline allowlist.
