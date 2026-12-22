# Optimistic Amber Coast actions
Branch: codex/coast-optimistic-actions from c3bf0de. Delivery: ask-on-risk, forecast ~320 authored lines.
Runner: Node test, Vite build, local browser tests. Objective: immediate, reversible board feedback.

## Specs
S1. “analizá, diseñá e implementá modelo de optimistic update en las acciones del cliente sobre el tablero” — default online board. Verify visible effects before a delayed reply and reconciliation on success, rejection and connection loss. Assumption: predict only known local effects; server decides legal moves, hidden information and chance.
S2. “que tecnologia usas para administrar hoy y ahora esto? react-query de tanstack? o algo manual?” — verify against manifest and live client path; document the choice.

## Tasks
- [x] T1 S1–S2 · e0bdbef (323 authored lines) · implementation verified, aggregate run incomplete · inline: one coupled move/render lifecycle, no parallel writer; mapping and long suite delegated. Risk: item 4 (async ordering). RED/GREEN below.

## Log
L1. hola, analizá, diseñá e implementá modelo de optimistic update en las acciones del cliente sobre el tablero; que tecnologia usas para administrar hoy y ahora esto? react-query de tanstack? o algo manual?
L2. Manual fetch and one revisioned write at a time; keep the confirmed room untouched. RDD disabled globally. Baseline clean.
L3. Before implementation the four held-response browser tests failed: no preview or pending title. After implementation, `node --test --test-name-pattern="optimistic" scripts/coast-browser.test.cjs` passed 5/5 including competing revision, lost response, rollback, duplicate suppression and no speculative dice. Placement tests now freeze playback for sampling; audio probes account for slow redraws. No CLI behavior changed.
L4. `npm run build` passed (existing 564 kB chunk warning); `npm test` passed 112/112. Independent S1 browser check passed delayed founding, duplicate lock, 429 rollback and unchanged revision; isolated state probes passed. S2 verified via package.json and manual room controller. RDD disabled/unmanaged.
L5. `npm run test:browser` interrupted during private rooms, most recently after 150 s without output following the root/lone-host test. No failures before that stall in the last run. Prior timing failures (Market, placements, audio, mobile keyboard and clock) passed on recheck. Remaining private cases ran separately (19/20, timed-out clock passed on isolated retry). No single full-suite pass claimed. Next: isolate runner stall. Revert the feature commit to remove the preview; no server or stored-state changes.
