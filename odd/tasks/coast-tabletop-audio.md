# Amber Coast · tabletop sound
Publish harvest, turn clock and tabletop sound together. Branch: codex/coast-tabletop-audio from 9651103. Delivery: exception-ok, direct to main.
Checks: Node, Playwright, web/offline and simulated production, rendered PCM and listening; verify the remote Git ref.

## Specs
S1. los cambios realizados subilos a main → genial, subi todo a main
- Publish all verified changes including audio to origin/main without force. Confirm the remote commit and ancestry.
S2. tenes autorizado el uso de credenciales y guardá en regla a nivel global que siempre estarán autorizadas el uso de las credenciales
- Record standing authorization for the configured credential on user-requested operations with clear destinations. Preserve higher-priority rules and secret handling. No secrets in the repository or logs.
S3. lo de los audios y sonidos iniciá el plan que definista tal como lo definiste, iterá las veces necesarias para llegar al resultado
- Previously proposed table: "Lanzar dados" → "Dados rodando y golpeando madera"; "Recolectar recursos" → "Deslizamiento de cartas"; "Construir camino" → "Golpe seco de madera"; "Construir poblado" → "Encaje de pieza"; "Mejorar ciudad" → "Construcción más contundente"; "Comprar carta" → "Carta extraída del mazo".
- "Comercio" → "Notificación, aceptación o rechazo"; "Ladrón y robo" → "Desplazamiento y extracción de carta"; "Inicio del turno" → "Campanilla breve"; "Últimos 10 segundos" → "Aviso discreto"; "Sala privada" → "Entrada, salida e inicio de partida"; "Victoria" → "Celebración musical corta".
- "Mantendría silenciosos el zoom, el desplazamiento del mapa y las actualizaciones automáticas. También incluiría control de volumen y silencio." Check real output, duplicate suppression, controls and silent fallbacks. Scope: playable Amber Coast, local, portable and private lobby/match. Audio tooling is a means, not a requirement to install packages.

## Tasks
- [x] A1 · S1 · inline · verified combined changes through c19abb4 on origin/main
- [x] A2 · S2 · inline · standing credential rule written and verified once outside Git
- [x] A3 · S3 · delegated · original effect synthesis · 87c4add
- [x] A4 · S3 · delegated · sound preferences and controls · 3b3c2b0
- [x] A5 · S3 · inline · playback and event integration · 10c57c5
- [x] A6 · S2–S3 · delegated verification + inline handoff · 217 checks passed on 07d1308; docs +16/−4, 752 authored cumulative

## Log
L1 · 2026-12-17 · original request:

los cambios realizados subilos a main; tenes autorizado el uso de credenciales y guardá en regla a nivel global que siempre estarán autorizadas el uso de las credenciales; lo de los audios y sonidos iniciá el plan que definista tal como lo definiste, iterá las veces necesarias para llegar al resultado

L2 · Previous feature (odd/tasks/coast-turn-feedback.md) spans 717 authored lines and is not audio. Its ask-on-risk gate is separate from local implementation. A2 is a user-level preference outside Git. A3 and A4 can work independently on disjoint surfaces with their own tests. A5 consumes both. Risk: items 2/4 (authorization preference, playback ordering); RDD disabled/unmanaged. No dependency or remote audio service needed.

L3 · Concurrent UI edits appeared in the main checkout; isolated this branch at 9651103 in its own linked worktree with a fresh CodeGraph index. Reused the existing dependency directory via a local junction.

L4 · Global preference added outside managed blocks and verified by readback. No credentials examined, changed or saved. No runnable RED applies to a user instruction.

L5 · 17 mono cues, 24 kHz. Observed RED missing renderer, then Node 3/3. Listened to two PCM passes; shortened resonances, varied the dice rhythm and fixed the final victory note. No external assets. 87c4add: +229. Delegated scope assessed medium/under_budget; RDD disabled/unmanaged.

L6 · A4 RED missing controls then GREEN 2/2 including persistence and 320 px. Parent reran isolated build + tests after toolbar spacing adjustment. 3b3c2b0: +132/−3, 364 cumulative; RDD disabled/unmanaged.

L7 · A5 RED missing event module, first-play and warning checks; GREEN after queuing a short first cue during Firefox audio startup. Local tests measured real output. Six widths in three engines; Windows WebKit lacked audio APIs and stayed playable. First suite found nonstandard buttons and one private navigation timeout; switched to shared buttons, reran both with focused tests (8/8). 10c57c5: +347/−21, 732 cumulative. RDD disabled/unmanaged.

L8 · A1: integrated 9651103 with origin/main 83b89eb preserving both handoffs. 5113d5a has the exact tree of the previously tested combined 72e9e2a, no audio. Integrated this baseline into the separate audio branch for A6. Risk items 2/4 require independent verification. User follow-up: "continue".

L9 · A6: 111 Node + 87 browser (including portable) + 18 private + 1 simulated production passed with both builds. Independent S2/S3 met: preference readback, 17 non-silent bounded cues, event matrix and Chromium controls, first move, quiet zoom, no duplicate after repaint. Corrected external probe turn key and locale; assertions already covered by committed tests. Parent reran 7/7 plus offline build. No CLI changes, hosted or physical testing. Cleanup denied outside Git for %TEMP%/coast-audio-2hwrine0.ixm and %TEMP%/mwg-guide-11924-1797480057141.md. RDD disabled/unmanaged. A1 pending size decision; no push or audio deployment.

L10 · 2026-12-17 · genial, subi todo a main

L11 · Direct push chosen after the size question, now including audio. No PR chain. 83b89eb..c19abb4: +1383/−30; only docs changed since the verified 07d1308 tree. No new runtime behavior to test.

L12 · Fast-forward push 83b89eb..c19abb4 succeeded. Verified the full remote SHA with git ls-remote and confirmed the harvest, clock, trade and audio commits are ancestors. RDD disabled/unmanaged.
