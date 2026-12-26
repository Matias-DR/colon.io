# Host match settings — private Amber Coast
Branch feat/host-match-settings from ed41b0a. Local work units; ask-on-risk (~650 authored lines forecast). RDD disabled globally.
Node 24 npm test, isolated Vite build and Playwright Chromium via npm run test:browser.
## Specs
S1. “las partidas deben poder configurarse libremente por el admin/hoster de la misma” — host chooses rules in a private lobby; check permissions, freeze, enforcement and restore.
S2. “identificar cual seria el conjunto de parametria posible para las partidas” — document controls and constraints against current design.
S3. “armar el conjunto de configuradores para las mismas” — verify actual host controls and guest view in browser.
Assumptions: preserve defaults; numeric limits inclusive integers. room.settings = {maxPlayers:4 (2–4), turnSeconds:90 (15–300), victoryPoints:10 (5–15), discardLimit:7 (3–20), playerTrades:true (boolean), seed:null (random or integer 0–4294967295)}. No change to hidden randomness. Host sends configure with full settings and existing revision. Store settings once on room; pass settings to createOnlineMatch and restoreOnlineMatch options, not checkpoint state. Old rooms default.
## Tasks
- [ ] T1 S1–2 delegated engine and adapter rules; active, parallel independent engine behavior. Risk: item 3 (shared engine). Commit pending.
- [ ] T2 S1–2 delegated room settings, validation, persistence, capacity and deadline; active, disjoint room behavior. Risk: items 1,2,4 (snapshot, host guard, revision). Commit pending.
- [ ] T3 S1–3 inline dependent lobby editor and match display, docs and integrated verification. Risk: item 3 (shared panels). Commit pending.
## Log
L1. las partidas deben poder configurarse libremente por el admin/hoster de la misma; identificar cual seria el conjunto de parametria posible para las partidas y armar el conjunto de configuradores para las mismas
L2. 2026-12-26. Screenshot is context only. Preserve concurrent layout edits; no remote operations. T1 and T2 share only the contract above. T3 depends on both.
