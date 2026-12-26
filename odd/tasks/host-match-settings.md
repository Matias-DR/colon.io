# Host match settings — private Amber Coast
Branch feat/host-match-settings from ed41b0a. Local work units; ask-on-risk (~650 authored lines forecast). RDD disabled globally.
Node 24 npm test, isolated Vite build and Playwright Chromium via npm run test:browser.
## Specs
S1. “las partidas deben poder configurarse libremente por el admin/hoster de la misma” — host chooses rules in a private lobby; check permissions, freeze, enforcement and restore.
S2. “identificar cual seria el conjunto de parametria posible para las partidas” — document controls and constraints against current design.
S3. “armar el conjunto de configuradores para las mismas” — verify actual host controls and guest view in browser.
Assumptions: preserve defaults; numeric limits inclusive integers. room.settings = {maxPlayers:4 (2–4), turnSeconds:90 (15–300), victoryPoints:10 (5–15), discardLimit:7 (3–20), playerTrades:true (boolean), seed:null (random or integer 0–4294967295)}. No change to hidden randomness. Host sends configure with full settings and existing revision. Store settings once on room; pass settings to createOnlineMatch and restoreOnlineMatch options, not checkpoint state. Old rooms default.
## Tasks
- [x] T1 S1–2 delegated engine and adapter rules; done, parallel independent engine behavior. Risk: item 3 (shared engine). 4e67b6a.
- [x] T2 S1–2 delegated room settings, validation, persistence, capacity and deadline; done, disjoint room behavior. Risk: items 1,2,4 (snapshot, host guard, revision). 9390662.
- [x] T3 S1–3 completed inline dependent lobby editor and match display, docs and integrated verification. Risk: item 3 (shared panels). 0e6b0ac.
## Log
L1. las partidas deben poder configurarse libremente por el admin/hoster de la misma; identificar cual seria el conjunto de parametria posible para las partidas y armar el conjunto de configuradores para las mismas
L2. 2026-12-26. Screenshot is context only. Preserve concurrent layout edits; no remote operations. T1 and T2 share only the contract above. T3 depends on both.
L3. Engine RED 3 rule failures → 40 green; room RED defaults missing and configure 400 → 23 green. Parent reran combined 63/63. 116 + 182 = 298 lines, RDD disabled/unmanaged. T3 next.
L4. Editor RED missing Edit rules → GREEN in Spanish/English at 320px and desktop with a guest joining during edits. After a stalled repeat the test closes its browsers before the server. Isolated build passed (chunk size warning); npm test 126/126. npm run test:browser stalled, remaining cases passed in groups, including one lobby sound/language timeout on isolated retry. No single uninterrupted browser pass.
L5. Independent verification met S1–S3: boundaries, permissions, stale revisions, encrypted restore, rules, mobile display, isolated build and identical default seeded view vs ed41b0a. No CLI changes. RDD disabled/unmanaged. 528 authored lines through T3; local only. Next: physical phone playtest of custom rules.
