# Amber Coast · turn feedback
Resource travel, a 90-second turn limit and a read-only sound audit. Branch: codex/coast-turn-feedback (base 393c358). Delivery: ask-on-risk, local only; forecast ~720 authored lines.
Checks: Node test runner, Playwright, Vite web/offline and simulated production. No live services.

## Specs
S1. al recolectar recursos, debe haber una animacion que muestre de donde se obtuvieron hasta tus cartas de recursos, como si fuera un viaje de los mismos desde donde se consiguieron hasta las cartas, asi como el propio colonist en ejemplo
- Original tile-to-own-card motion for paid island production, including starting grants, in local and private play. Check awards, origins, hand targets, reduced motion and no replay on refresh.
S2. los turnos tienen que tener un contador de tiempo limite y debe este tiempo verse graficamente de la misma forma/mismo componente que el contador del codigo de sala; tiempo 1min 30segs
- Use the room Progress component and a single 90-second budget per turn in local and private matches. Check expiry, setup, turn boundaries, reconnect, stale moves and layouts. Assumption: one setup settlement + road is one turn; at zero use only required legal actions, decline open offers, then pass. No optional spending.
S3. hacete una revision de las acciones en general sobre toda la web para verificar donde podria insertarse un audio/sonido, por ej al tirar dados o al recolectar recursos, al colocar una casa o una calle, etc; para el analisis primero buscate en git y/o el internet en gnral algunas herramientas especificas para vos que te sirvan para hacer audios/sonidos
- Research tools before reviewing visible web actions, including examples. Return findings only; no audio implementation, installs or assets.

## Tasks
- [x] T1 · S1 · delegated · resource flight and private receipts · 38170bf
- [x] T2 · S2 · delegated · shared timeout policy and authoritative room clock · 77794f9
- [x] T3 · S2 · inline · browser countdown and local enforcement · 225dde8
- [x] T4 · S3 · inline · tool research + action audit · read-only, L3
- [x] T5 · S1–S3 · delegated verification + inline handoff · aebbdc2 · evidence L7

## Log
L1 · 2026-12-17 · original request:

al recolectar recursos, debe haber una animacion que muestre de donde se obtuvieron hasta tus cartas de recursos, como si fuera un viaje de los mismos desde donde se consiguieron hasta las cartas, asi como el propio colonist en ejemplo

los turnos tienen que tener un contador de tiempo limite y debe este tiempo verse graficamente de la misma forma/mismo componente que el contador del codigo de sala; tiempo 1min 30segs

hacete una revision de las acciones en general sobre toda la web para verificar donde podria insertarse un audio/sonido, por ej al tirar dados o al recolectar recursos, al colocar una casa o una calle, etc; para el analisis primero buscate en git y/o el internet en gnral algunas herramientas especificas para vos que te sirvan para hacer audios/sonidos

L2 · Mapping found shared local and projected online match flows, server snapshots and polling. T1 and T2 are independent multi-minute changes on disjoint surfaces; T3 integrates both in the app after T1. T5 covers persisted room state and concurrent revisions (risk 1/4). RDD globally off (disabled/unmanaged). Public GitHub research: ZzFX for synthesizing cues and Spotify Pedalboard for processing impacts before the action audit. No audio changes.

L3 · S3 checked tool repositories before the audit (https://github.com/KilledByAPixel/ZzFX and https://github.com/spotify/pedalboard). Inspected board-entry routes, Coast actions, private lobby and polling, Atlas game.play and the Estuary/Ports receipt playback. No runtime or asset changes for audio; findings go to the user. No runnable RED for a read-only analysis.

L4 · T1 RED then GREEN: Node rules + online projection 27/27, isolated build and three harvest browser checks passed. Parent retest found teardown hanging with active polling; registered browser shutdown first, reran 3/3 including endpoint geometry, reduced motion, private reload. Risk: items 2/3 (private journal projection, checkpoint compatibility). 38170bf: +312/−10. RDD disabled/unmanaged; delegated assessment unavailable with untracked files, not treated as approval.

L5 · T2 RED missing 90000; GREEN Node policy + memory/Upstash 22/22, parent combined check 49/49. Risk: items 1/4 (backward-compatible deadline field, competing polls and moves). 77794f9: +180/−6 (508 cumulative), RDD disabled/unmanaged. T3 uses the same turnKey and expireTurn.

L6 · T3 RED both localized bars missing; first local expiry deferred by a nested timer, then GREEN 2/2 at the exact boundary. Bar geometry 18/18 from 320 to 1440 and visible mid-flight icons at 390/1280 in Chromium, WebKit and Firefox. Risk: item 4 (timeout vs. input). 225dde8: +157/−10 (675 cumulative), RDD disabled/unmanaged. Integrated web and simulated production builds passed, plus 104 Node, 81 browser (including offline build), 16 private-room and one simulated production test. No CLI/flags changed, so no CLI differential. Physical device and hosted rooms not used.

L7 · Independent verification met S1–S3; no blockers. Corrected a stale lobby revision and setup expectation in the external probe. Preserved public/peer filtering, the 89,999/90,000 ms boundary, and same-seat concurrent setup expiry checks in aebbdc2 (+27/−3; 705 cumulative, RDD disabled/unmanaged). Focused 18/18 and Node 104/104 passed afterward. The handoff records the remaining physical-device check. No publishing, live-room access or sound implementation.

L8 · Handoff and tracker close: +11/−1 (717 cumulative), disabled/unmanaged. Diff check passed. Policy denied external scratch cleanup: %TEMP%/coast-turn-zw01iiae.utj, %TEMP%/riskon-harvest-ba982bf1e5274f409d414f67b8d5f990 and %TEMP%/mwg-guide-9808-1797477968266.md remain outside the checkout.
