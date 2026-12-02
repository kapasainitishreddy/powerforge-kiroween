# Bell Inquest paired comparison (implementation notes)

This is an implementation record for the paired Bell Inquest upgrade on `feature/bell-inquest`, not a claim of spec-to-code generation. It preserves all existing judge paths, rule versions and older imports.

## User-facing contract
After the real stage-2 Thirteenth Bell conclusion is saved and applied to the eligible Mirror Warden/crypt setup, the first Guard unlocks **The Bell Inquest** in Forge Tales. On demand, the player sees the same encounter, loadout and action prefix twice: one replay with the validated conclusion and one without it. The panel is the only place for the Halloween framing: the bellkeeper hears the same thirteenth stroke twice, once for each version of testimony.

## Design decisions
- `powerforge/bell-inquest.js` is pure. `inquestFromTaleRecord` first validates the whole record with `replayTale`, finds the latest evidence-bearing Mirror Warden/crypt `pair`, and stops at its first Guard. It never mutates `record`, `state` or `effect`.
- The baseline row is `replayBattle` on the exact action prefix. The ward row is `createBattle(..., validatedEffect)` followed by the same actions through the existing `act` reducer. Both use the same rules version, loadout and actions.
- The +12 ward grant is reported separately from post-strike shield and health. For the wraith/banshee first Guard: ward row 19 + 12 - 20 = 11 shield and 108 health; baseline 19 - 20 = 0 shield and 107 health. The post-strike delta is +11 shield and +1 health, not +12.
- Pre-Guard states are compared with logs/evidence fields excluded; any mismatch makes the comparison unavailable. Invalid evidence, arbitrary IDs, wrong encounters, missing first Guards, tampered actions and incomplete records are unavailable with a reason.
- `bellInquestReceipt` emits a small `powerforge-bell-inquest-v1` JSON with baseline/with/without replay inputs, exact evidence IDs and turn, outcomes, PROV entity/activity/agent vocabulary and explicit limits. `verifyBellInquestReceipt` recomputes and checks outcomes and evidence.
- No rule version, replay schema, older import or live-state behavior changed. The comparison is an on-demand read, not a new combat action.

## Research orientation
- Hunicke, LeBlanc & Zubek, [MDA](https://www.cs.northwestern.edu/~hunicke/pubs/MDA.pdf): mechanics (fixed rules), dynamics (two deterministic runs), aesthetics (paired testimony presentation) remain separate.
- Judea Pearl's [intervention framing](https://escholarship.org/uc/item/1sv6k47m): the pair is a do-style comparison of the same prefix with one rule input changed. It is a deterministic game simulation, not an empirical causal claim.
- W3C [PROV-DM](https://www.w3.org/TR/prov-dm/): receipt uses entity/activity/agent vocabulary for the case evidence, paired replay and rules engine/player roles.
- [rumorNet](https://devpost.com/software/rumornet): presentation inspiration only; no code, assets or claims reused.
- Direct full-text fetches were unavailable (HTTP 403); indexed primary-source excerpts were read. No code or prose from these sources was reused.

## Verification
- `tests/powerforge-bell-inquest.test.mjs`: 6 tests using the real `node:sqlite` case path, exact shield/health deltas, mutation checks, unavailable cases, receipt round-trip and UI wiring.
- `tests/bell-inquest.browser.cjs`: separate Playwright acceptance for the normal case-to-combat path, exact delta, receipt and no live-state mutation. Run locally with `node tests/bell-inquest.browser.cjs` (optional `BASE_URL`, `PLAYWRIGHT_MODULE`, browser executables and `FORGE_ARTIFACTS`).
- Full `npm test`, `npm run build`, `node --check`, asset checks and diff review are required before commit.