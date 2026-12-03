# PowerForge
**Kiroween 2026 · Frankenstein · Independent product**

> **Build a monster. Inherit its price.** Combine supernatural creature abilities into a reproducible, playable combat experiment.

## What does it do?
Fantasy writers and players can create a chimera from two creature-inspired power sources, test it against a scripted enemy and inspect the consequences of each action. Necromancy, lightning, vampiric vitality, omen interrupts, shields and phasing have explicit resource costs and repeatable effects. Outcomes are based on rules **not** on arbitrary chatbot narration.

**Audience:** fantasy readers and writers, teachers demonstrating evidence/provenance, and independent game designers or playtesters evaluating ability tradeoffs.

## Why Frankenstein?
Mary Shelley's Creature raises questions about the responsibility of creation. This game uses the metaphor to join a research-linked creature codex, a **deterministic rule engine**, a visual battle arena, a controlled experiment table and replay-to-comic publishing. The meaningful integration-not mixing two monster names-is the intended category argument. The recommended journey makes that coupling visible: local SQLite evidence authorizes one rule in a Twine 1 fight, deterministic replay produces a receipt, and a fresh archive recomputes it. Whether this counts as a Frankenstein entry is the judges' call; the seams below run in one app and are checked by tests.

## What was stitched together
| Part | Technology | Where | Joined to the rest by |
|---|---|---|---|
| Experiment lab | SQLite compiled to WebAssembly, run in a worker | `forge-lab.html` | Experiments replay inside the battle game |
| Story layer | Twine 1 story tags (`<<battle>>`, `<<grant>>`, `<<rest>>`, `<<route>>`) | `tales.html` | Story tags authorize a fight and its result routes the story; `replayTale` re-runs the recorded record to verify it |
| Rules engine | Deterministic turn-based combat with a replay format | `model.js`, `chronicle.js` | Every other part reads the same verified replay |
| Story evidence | Chronicle Studio (`chronicle-studio.html`) | Verified replay events become editable, provenance-linked panels; the studio exports the same Panelmancer project contract plus an accessible evidence reader |
| Case evidence | The Thirteenth Bell's second conclusion (EV-05/06/07), validated from the local SQLite case | `case-effect.js`, `tales.js`, `chronicle.js` | A solved case creates one fixed first-Guard ward for the Mirror Warden fight; the verified tale chronicle cites the exact evidence rows and turn |
| Balance challenge | A bounded structured challenge over the existing Forge Lab SQLite worker | `forge-lab-model.js`, `forge-lab-worker.js` | Fixed scenario, declared policies and explicit limits produce controlled pass/fail tradeoffs; qualifying rows reopen as verified replays and can be forked |
| Expedition comic | Strict `powerforge-expedition-v1` replay to an offline comic | `expedition-comic.js` | All three Ashbound Road encounters, per-turn health, rest/press choices and jump links; art and source attribution stay in the offline file |
| Bell Inquest | Paired deterministic replay of the same first Guard with and without the validated case conclusion | `bell-inquest.js` | Side-by-side testimony with the +12 ward grant separated from post-strike shield/health, exact evidence IDs and turn, and a reproducible JSON receipt |
| Talos Evidence Archive | Read-only independent receipt recomputation | `talos-archive.js`, `tales.html#talosArchive` | A fresh browser rejects altered inputs/outcomes and reproduces the same simulation without touching case, story or battle saves |
| Citation sensitivity | Read-only three-citation sensitivity check inside the Talos Evidence Archive | `talos-sensitivity.js` | After a receipt verifies, each of EV-05/06/07 is removed in turn; the real case evidence gate rejects every reduced conclusion, so the ward is disabled and the row is the existing without-evidence replay. A hypothetical Strike then Guard prefix is recomputed by the same builder. These are game rule requirements, not real-world causality |
| Controlled comparison workbench | One-change-at-a-time controlled experiment over the verified sensitivity report | `talos-sensitivity.js`, `talos-archive-ui.js` | Choose recorded Guard or hypothetical Strike then Guard and all three citations or exactly one omission, then **Run comparison**. Side-by-side full/treatment post-strike shield and health with the same deterministic opening state, loadout, arena, foe, rules and actions held fixed; reset and stale-result handling; no save writes |

The point of the category argument is that these four seams run in one app and are checked by tests, not that two monster names were mixed.

## Verify the technology seams

Open `powerforge/stitch-proof.html` on the local server to run two *real* cross-technology checks: Twine 1 story tags authorize a fight and consume its result, and a deterministic replay is converted to a quotation-linked, editorially gated Rebirth storyboard. Use `powerforge/forge-lab.html` for the SQLite/WebAssembly experiment-to-replay seam. The three seams carry four Node tests (story/combat bridge, provenance storyboard with editorial gate, fail-closed malformed input, replay determinism) and the replay-integrity seam is exercised in the browser by tests/browser_smoke.py and tests/independent_packages_browser.py. The browser smoke also clicks the story/combat and storyboard checks through the real page. The imported story is the original bundled format sample; no arbitrary Twine macros are executed.

## Try it

### Recommended first journey: evidence changes one real turn
1. On `/powerforge/`, choose **Start with The Thirteenth Bell evidence case**.
2. Ask the local SQLite case file three suggested questions, cite the discovered facts and verify both conclusions. Choose **Use this conclusion in Forge Tales**, then **Open Forge Tales evidence journey**.
3. Choose **Go down the stair**, **Take the glass road**, check the validated evidence option, choose **Begin the fight**, then use **Guard (+energy)** once.
4. In Bell Inquest, compare the two testimonies and download the receipt. In a fresh browser, open Forge Tales and use **Talos Evidence Archive** to recompute it. Then choose **Run the three-citation check** to see why the ward needs all three citations, and download the sensitivity report. For a single controlled change, use the **Controlled comparison workbench**: pick recorded Guard or hypothetical Strike then Guard, pick all three citations or one omission, then **Run comparison** to see the paired post-strike shield and health with the same deterministic opening state, loadout, arena, foe, rules and actions held fixed.

Short on time? Open `powerforge/tales.html#talosSample` (relative to the site base) or choose **Open the verified sample receipt** in the evidence-journey card or the archive. The sample is a copy of the repository's canonical Bell Inquest fixture and goes through the same verification and sensitivity computation as an uploaded file. It saves nothing and does not change case or tale saves; a short computed summary shows the shield and health outcomes without scrolling the tables. The **Controlled comparison workbench** is ready immediately after verification: change one timing or citation control, choose **Run comparison**, and the prior result clears until the new paired deterministic game simulation is run. **Reset lab inputs** restores the defaults.

This is the Frankenstein category proof in one route: SQLite witness discovery changes one deterministic Twine-authorized combat rule, then replay/provenance tooling makes the change independently inspectable. The Halloween theme is the thirteenth-bell investigation, crypt fight and bronze-guardian archive; the audience is writers, teachers, designers and playtesters who need an explainable consequence rather than generated narration.

### Other workflows
1. Open `/powerforge/`. Choose first and second creature power sources.
2. Select the environment and **Forge creature**.
3. Use **Strike**, **Guard**, the two source abilities or **Fuse**. Inspect mana, shields, enemy intent and the encounter chronicle.
4. Click **Compare eight hybrid builds** to run a fixed policy against the same opponent under controlled rules.
5. **Export battle** as verified actions, import the replay and confirm the same outcome. Or export a readable battle-comic HTML file.
6. Open **Chronicle Studio** from the navigation to edit that verified battle panel by panel. Add omitted events, revise captions (marked as adaptations), approve panels locally, and export an accessible offline evidence reader with the replay, provenance and limits embedded.
7. Solve **The Thirteenth Bell** in Forge Lab's case file, carry its second conclusion into Forge Tales, and take the glass road. The validated conclusion changes the first Guard of the Mirror Warden fight; export the verified chronicle to see the exact evidence rows and turn.
8. In **Forge Lab**, build the matrix and use **Set a balance challenge**. Fix both souls, arena, opponent, health/turn/action limits and a declared policy. Passing rows open as playable verified replays and can be forked.
9. Start or import an **Ashbound Road** expedition on the battle screen. The expedition comic covers all three encounters, shows resulting health and rest/press choices, jumps to any recorded turn, and exports as one offline file with art attribution.
10. After carrying the case conclusion into the Mirror Warden fight, take the first Guard and open **The Bell Inquest**. The same recorded prefix is replayed twice, with the +12 ward grant shown separately from post-strike shield and health. Download the comparison receipt to reproduce the pair.

## Implemented
| Area | What works |
| --- | --- |
| Power system | Eight sourced creature archetypes, ordered two-source combinations and named special fusions. |
| Deterministic battle | Health, mana, shields, stun/phase, hunger debt, deadlines, environmental effects, win/loss. |
| Testing the idea | Eight-build fixed-policy comparison with bounded turns, not statistical win-probability forecasts. |
| Portability | Replay JSON, validation, invalid-action rejection and turn undo. |
| Story output | Battle-to-comic HTML chronicle rebuilt from the replay-verified action list (every frame, in order, not just the last 28 log lines). Each frame carries scene art chosen only by the kind of event (eight AI-generated scenes prepared at author time, not generated at runtime and not drawn from the exact battle); the export is one offline file. |
| Chronicle Studio | `chronicle-studio.html` loads the current battle, a deterministic sample or an imported `powerforge-replay-v1`, verifies it with two fresh replay runs, and exposes every replayed event as a source block. Key beats start as panels; any omitted event can be added. Titles, captions and notes are editable: a changed caption becomes an adaptation, the original engine-log quotation stays linked with exact offsets, action number, turn and post-event state, and editing resets the local review mark. Removal keeps the source and counts the omission. Exports one accessible offline HTML evidence reader (replay, provenance, audit and limits embedded as inert JSON), an evidence JSON file and the same Panelmancer project contract. No generated narration and no runtime imagery presented as evidence. |
| Case evidence | The Thirteenth Bell's second conclusion is derived from the real local SQLite case: EV-05, EV-06 and EV-07 identify Warden Pell as the second figure. `caseConclusion(log)` recomputes the case state through `loadLog`, and `validateEvidenceEffect` accepts only that exact fixed effect, rejecting edited claims, extra absolute fields and other values. In Forge Tales it applies only to the Mirror Warden/crypt encounter: the first Guard gains 12 shield. The effect travels inside the tale replay, so `replayTale` re-validates it. `chronicleTale` writes exact case rows and the first-Guard turn into a validated Panelmancer chronicle. |
| Bell Inquest | After the validated conclusion and the first Guard, `inquestFromTaleRecord` finds the evidence-bearing pair and builds the same action prefix twice: `replayBattle` for the baseline and `createBattle`/`act` with the validated effect for the ward row. The UI separates the +12 ward grant from post-strike shield/health, shows the exact evidence IDs and turn, and exports a small `powerforge-bell-inquest-v1` receipt with both replay inputs, outcomes, PROV vocabulary and limits. `verifyBellInquestReceipt` recomputes and checks it. Mismatched, incomplete, arbitrary-evidence or pre-guard-divergent records are unavailable; neither the live tale nor the replay is mutated. |
| Balance challenge | `forge-lab-model.js` validates a bounded scenario (two souls, arena, opponent, policy, 0–108 minimum health, 1–60 turns, optional forbidden action) and builds a four-placeholder parameterized query. The existing worker returns all four declared policies for a controlled comparison; `evaluateChallenge` reports pass/fail, reasons and explicit limits. Qualifying rows open through `selectReplay`, which re-verifies the stored summary before play, and a Fork action opens the same verified replay at the fork controls. No free-form SQL, optimal-play claim or win-probability forecast. |
| Expedition comic | `expedition-comic.js` calls `replayExpedition` first, segments the flat action list exactly like the strict replay, captures per-turn states with carry-over and records both rest/press choices. The battle screen shows every encounter, jumps to a recorded turn and exports one offline HTML file with all three encounters, health, choices, jump anchors, the inert expedition JSON and art/source attribution. The exporter uses small row-rendering functions and escaped arrays; no nested template literals. |
| Fork the fight | Pick any move of a recorded battle and see what every other move would have led to, with a measured reason (damage, energy, shield, damage taken). Recorded moves keep their real continuation; other moves are followed by a stated finish policy (fuse when affordable, otherwise guard), so results are policy-dependent candidates, not proof of cause or optimal play. A turning-point search and a "Play this fork" button (undoable) are included. |
| Lab to story | A replay found in the Forge Lab (SQL results, Download replay) can be loaded at a fight in Forge Tales. It is only a plan: each move runs through the story's own combat rules, party check and health, so the story, not the lab, decides the outcome. A replay for another foe or arena is rejected. If a move is no longer affordable the line stops and you finish the fight. 4 Node tests (`tests/powerforge-lab-to-tale.test.mjs`). |
| Forge Tales | A separate page (`tales.html`): an original Twine 1 format story whose tags set up fights, with fight results routing the story, health carried between fights and a replay-verified record. Supports the tags in `tales.js` only (`<<grant>>`, `<<rest>>`, `<<battle>>`, `<<route>>`), not arbitrary Twine files. |
| The Ashbound Road | A three-encounter expedition on the battle screen with your chosen souls: Ashbound Colossus (graveyard), then Mirror Warden (storm), then Hollow Leech (crypt). Health and energy carry between encounters; after each victory you choose to bind the ember (return to full health and 84 energy, the opening the exhaustive winnability proof covers) or press on (keep your current state with +20 shield). Falling ends the road. Three difficulty tiers scale the road: Ember (gentler, for learning), Ashen (the proven-winnable baseline above) and Relentless (x1.15 enemy health, x1.1 damage, tuned down from x1.2/x1.15 after exhaustive replay proved that setting unwinnable at the third leg). The whole run is one portable expedition record (`powerforge-expedition-v1`) validated by strict replay, autosaved in the browser, exportable, re-importable and undoable step by step. Single-battle tools (fork, scrubber, comic/chronicle export) pause during an expedition rather than show stale data. |
| Interface | Dark steel / copper-orange, original character art, interactive CSS depth, command search, responsive controls and reduced motion. |

## Run
From the shared workspace:
```sh
npm test
npm start
# http://localhost:8080/powerforge/
```
In the generated independent **PowerForge** package:
```sh
npm test
npm start
npm run build
```
Node 20+ and no runtime API credentials are required.

## Technical structure

Pure battle logic lives in `powerforge/model.js`; DOM controls and exports are in `powerforge/app.js`. The Forge Lab experiment desk runs SQLite compiled to WebAssembly inside a worker (`forge-lab.html`), reads the same deterministic rules engine and writes results the battle game can reload as verified replays. Shared UI primitives include the MIT-licensed Glisse spring adaptation with attribution. The complete product package contains its own `package.json`, tests, `.kiro` starter files, manifest, license and static build.

## Limits

- Not a freeform power designer, physics simulation, multiplayer game, server, or paid service.
- The fixed-policy comparison table is a controlled rules benchmark, not proof of balance, fairness, or real-world win probability.
- Verified on localhost with desktop browsers only; no hosted-origin or physical-device acceptance is claimed.
- Scene art is AI-generated illustration prepared at author time; images are not generated at runtime.

## Tests

From the development root:

```sh
npm test
node --test tests/forge-lab.test.mjs
node --test tests/powerforge-stitch.test.mjs
node --test tests/powerforge-chronicle-studio.test.mjs
node --test tests/powerforge-case-effect.test.mjs
node --test tests/powerforge-challenge.test.mjs
node --test tests/powerforge-expedition-comic.test.mjs
node --test tests/powerforge-bell-inquest.test.mjs
python tests/forge-lab-browser.py
# New local Playwright acceptance (requires Playwright + a browser):
# BASE_URL=http://127.0.0.1:8080 node tests/powerforge-acceptance.browser.cjs
# BASE_URL=http://127.0.0.1:8080 node tests/bell-inquest.browser.cjs
# BASE_URL=http://127.0.0.1:8080 node tests/case-cite.browser.cjs
# BASE_URL=http://127.0.0.1:8080 node tests/case-backup.browser.cjs
# BASE_URL=http://127.0.0.1:8080 node tests/case-report.browser.cjs
# BASE_URL=http://127.0.0.1:8080 node tests/case-cross-examine.browser.cjs
```

`npm test` runs the full cross-product Node suite. The focused `node --test` commands cover the SQLite/WebAssembly experiment matrix, the Twine-story/combat/storyboard integration seams, Chronicle Studio, the case-evidence effect, the bounded balance challenge, the expedition comic and the Bell Inquest pair. `tests/powerforge-acceptance.browser.cjs` covers the first three workflows at phone and desktop widths; `tests/bell-inquest.browser.cjs` covers the normal case-to-combat paired comparison and receipt. `tests/case-cite.browser.cjs` covers 390px logged-row citing, duplicate/full rejection and the conclusion handoff to Forge Tales. `tests/case-backup.browser.cjs` transfers the actual downloaded backup between two isolated browser contexts, verifies restored progress and round-trip export, checks invalid files leave persisted progress alone, and exercises cancel/accept replacement confirmation. `tests/case-report.browser.cjs` verifies actual downloaded report bytes for partial and solved cases, including saved-log immutability, at 390px. `tests/case-cross-examine.browser.cjs` uses real SQLite discovery to compare observed statements, checks neutral and authored relationships, and confirms no case mutation at 390px. All three start the local server when `BASE_URL` is absent and write screenshots plus a JSON log to `FORGE_ARTIFACTS` or a temp directory. The Python script requires Playwright with Chromium and Firefox installed and runs the Forge Lab browser acceptance suite against a local server, writing screenshots to `/tmp`.

## Licenses and credits

- **sql.js 1.16.0** — MIT license, reproduced in `powerforge/SQLJS-LICENSE.txt`. Source: <https://github.com/sql-js/sql.js>
- **SQLite** — public domain. <https://sqlite.org/copyright.html>
- **Glisse spring** — MIT license, adapted with attribution in shared UI primitives.
- **Research concepts only:** Robin Hunicke, Marc LeBlanc and Robert Zubek, ["MDA: A Formal Approach to Game Design and Game Research"](https://www.cs.northwestern.edu/~hunicke/pubs/MDA.pdf) (2004), informed the mechanics/dynamics/aesthetics separation: explicit combat rules, fixed-policy simulations, and evidence/story presentation. W3C, [PROV-DM: The PROV Data Model](https://www.w3.org/TR/prov-dm/), informed the entity/activity/agent split in the evidence and chronicle provenance. Judea Pearl's [intervention framing](https://escholarship.org/uc/item/1sv6k47m) motivates the paired do-style comparison of identical prefixes; it is a deterministic game simulation, not an empirical causal claim. [rumorNet](https://devpost.com/software/rumornet) is presentation inspiration only; no code or design assets were reused. No code or prose from these sources was reused. Direct full-text fetches returned HTTP 403 in this environment; only indexed primary-source excerpts were read, so no broader claim about the papers is made.
- **Fonts:** Manrope and Space Grotesk are linked from Google Fonts under SIL OFL 1.1; no font binaries are distributed.

## The Thirteenth Bell (case file)

`case.html` is a small evidence case on local SQLite (the vendored sql.js, see `SQLJS-LICENSE.txt`). Seven statements, three fixed question templates with one bound value each, no free-form SQL, and a "Show query" panel with the exact query and parameters. Discovered facts go into a versioned log kept in this browser (`powerforge-case-v2`; saved v1 logs still load) that resumes after a reload. Citing three facts that prove the rope was cut before the thirteenth stroke unlocks one scene. A second chain, three facts that point at one person, unlocks a second scene once the first is solved. A timeline of the facts found so far is drawn from the log. The case text and data are original to this project. It is deliberately small: one case, seven rows, two gated scenes.

A "Suggest a question" button picks the question that should turn up the most facts you have not found yet and says only how many to expect, never which facts.

Each discovered log row also has a native **Cite** button. It fills the first empty ID field of the active accusation stage, announces success, duplicate or full states, and never submits. Only IDs already in the validated log can be cited; manual fields and existing validation remain unchanged.

**Export case log** downloads a versioned, capped JSON backup of the log only. **Import case log** validates the format, evidence IDs and conclusion prerequisites before replacing anything; malformed, unknown or impossible solved claims are rejected with the live case left untouched. If progress exists, replacement requires confirmation. Import never sets the Forge Tales conclusion; use the existing explicit conclusion action after a valid restore.

**Download case report** saves a readable text report from the saved log: counts, chronological discovered evidence with IDs, times and signed status, and only verified conclusions. A partial report never lists undiscovered facts or the hidden resolution. The report is read-only and separate from the JSON backup.

**Cross-examine two statements** compares the exact quote, witness, hour and signature status of two discovered facts. A few real pairs get a short authored relationship; every other pair gets a neutral reminder to compare times and sources. It never reveals undiscovered evidence, submits an accusation or changes the case.

### Prior art consulted for the case approach

- SQL Murder Mystery by Joon Park and Cathy He (Knight Lab), MIT licence for its code: https://github.com/NUKnightLab/sql-mysteries and https://mystery.knightlab.com/. The idea of solving a case by querying a database is shared. No code, data or text from it is used; its text may carry separate terms that were not reviewed.
- "SQL Murder Mystery: a serious game to learn querying databases" (Politecnico di Torino, IEEE COMPSAC 2022), https://iris.polito.it/handle/11583/2971016. Read the abstract only: a Cluedo-inspired SQL game whose query logs were classed as exploratory, focused and review queries. Cited as context; not reproduced here.
