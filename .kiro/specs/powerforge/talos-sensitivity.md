# Talos three-citation sensitivity check (acceptance notes)

Read-only leave-one-citation-out check inside the Talos Evidence Archive, added in a fresh worktree from `bb30af21016fcf074fde4783ad0dbb6397f9fae6`. This is an implementation and acceptance record, not a claim of spec-to-code generation.

## Acceptance criteria
1. The check appears only after a receipt reproduces the canonical Bell Inquest computation. **Run the three-citation check** is a native button with `aria-expanded`/`aria-controls`; it toggles the panel by keyboard or touch. Every new upload clears the verified receipt and the panel.
2. `powerforge/talos-sensitivity.js` re-verifies the receipt with `verifyTalosReceipt`, then for each canonical ID in `EV-05`, `EV-06`, `EV-07` builds the reduced conclusion (the other two IDs and their canonical rows) and passes it to the real `validateEvidenceEffect` gate and to `buildBellInquest`.
3. The gate rejects every reduced conclusion with its exact message, `Case evidence must cite EV-05, EV-06 and EV-07.` The ward is then disabled, so the reduced row is the existing without-evidence replay. No partial ward strength is computed or displayed.
4. Under the recorded loadout and action prefix, each table shows the original row (+12 grant, post-strike shield and health) against the three rejected rows, with the actual contrast. For the bundled fixture: shield 11 vs 0, health 108 vs 107.
5. A hypothetical **Strike, then Guard** prefix is included because the real encounter and `buildBellInquest` accept it (Guard on turn 2, against Mirror stance). It is labelled hypothetical. For the bundled fixture: full conclusion shield 3 / health 88, rejected or no conclusion shield 0 / health 79. The same +12 grant leaves +11 shield/+1 health when the Guard is the first move and +3 shield/+9 health after a Strike, because the Guard meets a different enemy response.
6. If a prefix ends the encounter before the Guard, or the builder refuses it, the result is a bounded "Unavailable" note with the real reason and no numbers. If the receipt already recorded Strike then Guard, the preset is marked the same as recorded and no duplicate comparison is shown.
7. Labels distinguish the game's rule requirements and required source trail from real-world causality.
8. **Download sensitivity report** saves `powerforge-talos-sensitivity.json` (`powerforge-talos-sensitivity-v1`), recomputed from the verified receipt at click time.
9. No storage, case log, conclusion, save, import, replay or sample journey is changed. The archive and the new module make no network calls.

## Verification
- `tests/powerforge-talos-sensitivity.test.mjs`: real gate messages and canonical IDs; reduced rows equal `replayBattle` without evidence; preset numbers equal a direct `buildBellInquest` call; a four-Strike prefix (encounter lost) and a double-Guard prefix are unavailable with no numbers; tampered or already-reduced receipts are refused before any check; determinism and read-only source checks; the real archive UI module driven through a minimal DOM double; cache and docs pinned. File text is CRLF-normalized for Windows checkouts.
- `tests/talos-sensitivity.browser.cjs`: 390px fresh context, fixture upload, keyboard activation of the reveal, table contents, hypothetical label, report download parsed and checked, sentinel saves untouched, a rejected upload clears the panel, no horizontal overflow. Syntax-checked here; run locally with Playwright.
- Cache key `powerforge-deep-sensitivity-v1`, with `powerforge/talos-sensitivity.js` in the offline allowlist.
