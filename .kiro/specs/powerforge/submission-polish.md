# Final submission journey polish

Implementation record for `feature/submission-polish`, created in a fresh worktree from `320230709c46691876b3e156b170dc90a12628b9`. This is presentation and navigation only; no simulation, evidence, storage, replay, worker or gating logic changed.

## First complete journey
1. `powerforge/index.html` now exposes a prominent link to the real case anchor, `case.html#caseStart`, and a four-step overview: SQLite case, Twine route, Bell Inquest receipt, Talos verification.
2. The case conclusion card remains hidden until both existing stages verify. It now names the exact next action and links to `tales.html#evidenceJourney` after the existing explicit save button.
3. Forge Tales shows a persistent evidence cue with the actual bundled labels: **Go down the stair**, **Take the glass road**, **Apply the Thirteenth Bell conclusion**, **Begin the fight**, **Guard (+energy)**, **Compare the two testimonies**, **Download comparison receipt**. It links back to the case and forward to `#talosArchive`.
4. Forge Lab now distinguishes its purpose from the case. The case discovers narrative evidence that can authorize one Guard change; the balance lab compares four fixed policies and does not unlock evidence or prove optimal play.

## Category, theme and audience
- **Frankenstein:** local SQLite evidence authorizes one deterministic rule in a Twine 1 story fight; paired replay emits a provenance receipt; Talos recomputes it in a fresh browser. The value is the coupled technologies, not a monster-name mix.
- **Halloween:** the route follows a thirteenth-bell investigation into a crypt fight and a bronze-guardian evidence archive.
- **Audience:** fantasy writers/readers, teachers demonstrating evidence and provenance, and game designers or playtesters inspecting an explainable ability consequence.

## Verification
- `tests/powerforge-submission-journey.test.mjs` pins anchors, actual route labels, purpose copy and cache version.
- `tests/submission-journey.browser.cjs` is the focused phone-width acceptance from home start through real SQLite discovery, both case stages, Glass route, one Guard, receipt download and Talos verification. It is syntax-checked here and intended for local Playwright execution.
- Required before commit: full `npm test`, `npm run build`, browser-script `node --check`, and `git diff --check` from the exact base.