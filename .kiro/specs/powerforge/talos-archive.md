# Talos Evidence Archive (implementation notes)

Read-only receipt verification for the Bell Inquest, added in a fresh worktree from `32864e3447c60dfdf44d5bdcb3ce77f26a3c7932`. This is an implementation record, not a claim of spec-to-code generation.

## Scope and design
- `powerforge/talos-archive.js` verifies a downloaded `powerforge-bell-inquest-v1` receipt with the existing `verifyBellInquestReceipt`/`buildBellInquest` path. It adds no combat mechanics, evidence, lookup service, storage or live-state access.
- `powerforge/talos-archive-ui.js` renders the canonical receipt: exact evidence citations, replay inputs, post-Guard states with and without evidence, and the +12 rule grant versus post-strike shield/health. It clears the previous result on every upload and rejects malformed, oversized, unknown-schema, differing-prefix and tampered files.
- The archive is a separate Forge Tales section, reachable without a saved tale. It never writes localStorage, case state, conclusions or battle state.
- Bound: 16 KB per receipt. The verifier requires baseline and without-evidence inputs to match, action prefixes/config/rules to match, and the entire receipt to equal the canonical computation. A mismatch is a rejection, not a repaired record.

## Original framing and sources
- Talos is retold in original wording from the myth's bronze guardian and vulnerable ankle (Apollonius, *Argonautica* 4.1638+): the exposed joint is information that can be checked. No ancient text or third-party assets are reproduced.
- W3C PROV-DM (https://www.w3.org/TR/prov-dm/) informs the Input / Computation / Output vocabulary: replay inputs, deterministic replay, and post-Guard outcomes.
- The NASA PureFlow principle of testing a condition in a model is used as a design analogy: the receipt is a model whose conditions are checked by recomputation. No remote lookup or external service was used.
- The archive says only "reproduces this simulation". It does not verify real-world facts, identity, or that a person played the moves.

## Verification
- `tests/powerforge-talos-archive.test.mjs`: canonical fixture verification, malformed/unknown/oversized rejection, differing prefix/config rejection, tamper rejection, read-only source checks and UI wiring.
- `tests/talos-archive.browser.cjs`: fresh-context upload of the valid fixture, exact citation/outcome checks, sentinel saves untouched, tampered and differing-prefix rejection with the earlier result cleared, 390px no-overflow. Syntax-checked here; run locally with Playwright.
- `npm test`, `npm run build`, `node --check` and `git diff --check` are required before commit.