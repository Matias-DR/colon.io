# Colon.io local playtest prototype
Outcome: one complete, playable local iteration of the v0.1 rules, with a real three-person test still to be scheduled.
Checkout: no Git repository; do not initialize or publish. Delivery: ask-on-risk (not invoked); forecast about 650 authored lines. Test runner: built-in Node `node --test` and a local browser.

## Specs

- S1 — "dame la siguiente tarea, avancemos a pasos mayores, quiero el desarrollo mas rapido". Use the pending playtest as the purpose of the increment. Assumption: one shared-device browser prototype is the shortest path to a playable test; no accounts, hosting, or online multiplayer.
- S2 — "hace la siguiente tarea y continua con los otros siguientes en iteracion". Implement and verify each step of this increment in sequence. Use [paper rulebook v0.1](../../docs/paper-rulebook-v0.1.md) as the rules contract; do not promote its hypotheses to accepted balance. A complete browser match must enforce turn order, route availability, permission and tolls, contests, the detour, recruitment, finish, and tiebreakers. Preserve private contest choice on the shared device until resolution.
- S3 — Continue the project's on-disk handoff with observed checks, skipped human playtest, and one practical next task. A software replay is not evidence of three-person usability or balance.

## Tasks

- [x] T1 | S2 | Inline, rulebook fully specified; no independent writer unit | RED: missing engine; GREEN: focused replay and seven tests | commit unavailable (no Git)
- [x] T2 | S1–S2 | Inline, UI depends on T1 public rules | Browser: 12 turns, toll, private contest, detour, and coin tiebreak passed over loopback | commit unavailable (no Git)
- [x] T3 | S3 | Inline, structural readback | README and handoff updated; final suite and readback passed | commit unavailable (no Git)

## Log

L1 — User's original messages (verbatim):

> dame la siguiente tarea, avancemos a pasos mayores, quiero el desarrollo mas rapido

> hace la siguiente tarea y continua con los otros siguientes en iteracion

L2 — Verified the working directory, current paper rulebook, and Node runtime. The workspace has no Git or game code. A real playtest needs three people; this iteration can implement and verify the local tool independently.

L3 — Node v24.13.1: test-first run failed because `prototype/game.js` did not exist. After implementation, the focused v0.1 replay and all seven rules tests passed. The replay finishes A 3, B 2, C 2. Additional engine checks cover tied disputes, tide limits, toll timing, and scoreless tiebreaks.

L4 — Served the prototype over HTTP on loopback with all four assets returning 200. An independent browser match used a paid crossing, a High-tide closure, a rival refusal, masked commitments, and a completed detour. A won on coins (4 vs C's 2) with both tied on one contract after 12 turns. No browser console errors. The in-app browser blocks `file:` navigation; direct file opening was not exercised in that browser.

L5 — Final `node --test`: 7 passed, 0 failed. Read back the play instructions and handoff; confirmed the preview listener is closed and `.git` remains absent. Risk: none (new local prototype, no existing code callers or persistent state). A live three-person playtest, direct file launch in a desktop browser, and assistive-technology use were not exercised.
