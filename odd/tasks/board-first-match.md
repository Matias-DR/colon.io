# Riskon.io board-first match
Outcome: Play a complete Riskon.io match from the estuary in either mode.
Branch: `feat/bilingual-static-build` from `a7e82f3`; local commits only (ask-on-risk for any future publication); runners: Node, Vite, Chromium. Forecast: ~550–650 authored changed lines across cohesive entry, in-match, and handoff units.

## Specs

- S1. Antes de elegir modo, el mapa real ocupa toda el área visible y el selector flota encima. No cuenta ampliar solo el fondo ni esperar a que pulse «Jugar solo».
- S2. Durante la partida, en solo y en modo compartido, las acciones quedan en un solo lugar y los datos públicos de los jugadores se ven sobre el tablero. En el modo compartido, los relevos y compromisos privados se conservan.
- S3. Al terminar, se ve quién ganó y qué decidió la partida sin buscar el resultado ni desplazarse.
- S4. Conserva Vite sin framework, las reglas v0.1 y los dos rivales automáticos. Cambiar de idioma no reinicia la partida ni revela compromisos. No añadas mapas grandes ni un segundo mercado en este hito.

## Tasks

- [x] T1 | S1, S4 | Inline: verify the checkout and reproduce the opening without touching a live match | `a7e82f3`; isolated RED geometry: 16.9% desktop, 14.3% mobile.
- [x] T2 | S1, S4 | Inline: make the actual estuary full-bleed behind the opening chooser | RED 2/2 → GREEN 2/2; browser 11/11; `d9e06a3`.
- [x] T3 | S2–S4 | Inline: extend the board, public totals, route selection, dock and winner to shared play | RED 2/2 → focused GREEN 5/5; independent S1–S4 met; `589ebdb`.
- [x] T4 | S1–S4 | Inline: play 12 turns in each mode with language/privacy assertions; run the three requested checks | Node 9/9, build passed, Chromium 13/13; evidence in L5–L6.
- [x] T5 | S1–S4 | Inline: verify a new local preview, preserve incoming edits, and record the handoff | http://127.0.0.1:63506/; this handoff commit (`docs: record the full board playtest`); human playtest pending.

## Log

### L1 — Original request

Continúa Riskon.io en C:\Users\mdr\code\riskon.io, rama feat/bilingual-static-build, último commit verificado a7e82f3. Lee AGENTS.md, el traspaso y el reglamento v0.1 en ese repositorio. Resuelve Engram solo para riskon.io y conserva los cambios locales de nombre y documentación.

## Hito: una partida completa que se juega desde el tablero

Quiero un avance grande y demostrable: desde que abro Riskon.io hasta que termina la partida, el tablero es la pantalla principal. Ejecuta las tareas en orden y continúa hasta verificar el hito. No te detengas en el plan ni después de cada ajuste.

## Specs

S1. Antes de elegir modo, el mapa real ocupa toda el área visible y el selector flota encima. No cuenta ampliar solo el fondo ni esperar a que pulse «Jugar solo».
S2. Durante la partida, en solo y en modo compartido, las acciones quedan en un solo lugar y los datos públicos de los jugadores se ven sobre el tablero. En el modo compartido, los relevos y compromisos privados se conservan.
S3. Al terminar, se ve quién ganó y qué decidió la partida sin buscar el resultado ni desplazarse.
S4. Conserva Vite sin framework, las reglas v0.1 y los dos rivales automáticos. Cambiar de idioma no reinicia la partida ni revela compromisos. No añadas mapas grandes ni un segundo mercado en este hito.

## Tasks

1. Verifica el punto de partida y reproduce la pantalla de entrada. No recargues ni juegues por mí si hay una partida abierta.
2. Corrige la entrada y verifica el mapa real a 1334 × 595 y en móvil, antes de elegir modo.
3. Lleva la misma experiencia de tablero a ambos modos hasta el resultado. Conserva lo que ya funciona: selección de rutas, decisiones agrupadas y marcador final visible.
4. Completa 12 turnos en cada modo, prueba el idioma con compromisos pendientes y ejecuta npm test, npm run build y npm run test:browser. Si falta mi feedback, sigue con lo verificable y deja pendiente la prueba humana.
5. Deja una vista previa local y comprueba que la URL que me das abre directamente en el tablero nuevo. Actualiza el traspaso separando mis observaciones de tus pruebas. Guarda los cambios en commits convencionales locales, sin atribución de IA, remotos ni push.

## Log

L1 — da4d000 rediseñó el modo solo y centró el resultado; a7e82f3 registró el traspaso. Pasaron 9 pruebas de Node, el build y 9 pruebas de navegador.
L2 — Mi captura mostró que, antes de elegir modo, seguía apareciendo el diseño anterior. La reproducción confirmó que el mapa ocupaba solo el 17 % de una ventana de 1334 × 595.
L3 — El fallo de entrada está reproducido, no corregido. Empieza ahí y sigue hasta completar el hito.

### L2 — Independent baseline (2026-11-29)

- Confirmed the requested checkout and branch tip. Incoming edits to docs, branding, browser checks, and the old solo log are not part of the implementation. RDD is off globally (read-only status).
- Separate Chromium and a Vite scratch build; no tab or listener that might have an open player match was used. At 1334 × 595 the map and its water were 593.53 × 226.28 (16.9%); at 360 × 640 they were 293.63 × 111.94 (14.3%) and the chooser extended below the viewport. The existing board styling was only enabled after choosing solo.

### L3 — Opening board (2026-11-29)

- `d9e06a3`: the actual map and water now start at (0, 0) and fill both target viewports before mode selection. The chooser is over the stage and the mobile network leaves space for it. Browser suite 11/11, including both opening regressions. Direct file and existing solo behavior remained covered. Risk: none. RDD: disabled/unmanaged.

### L4 — Unified presentation (2026-11-29)

- Shared RED: no player cards and the 360 × 640 result scrolled 586 px. GREEN 5/5: shared HUD, route navigation, two complete matches, shared seat-order outcome, and solo defense. The renderer reads only the public engine view for the HUD and route pins; existing handoff, commit, and reveal transitions still drive the same single dock. The shared final state has no active seat; map labels tolerate that explicitly.
- Risk: item 2 (temporary privacy at the shared-device handoff). The engine, bot policy, build configuration, and rulebook logic are unchanged. Numeric commitment controls still have the original localized accessible names.

### L5 — Required checks (2026-11-29)

- The exact npm scripts ran against a copy of the working snapshot with its own output directory: `npm test` 9/9, `npm run build` pass, `npm run test:browser` 13/13. No default output directory or old browser session was used.
- Chromium finished both 12-turn modes, including the shared v0.1 worked match (A wins with 3 contracts) and a solo win on coins (rival A wins with 4). Both have the reason in the viewport. Additional scenarios cover the solo contract and seat-order reasons and the shared seat-order result. English/Spanish switches preserved the live turn, public totals, and unrevealed commitments, including solo defense. The game/rival engines and Vite setup are byte-unchanged from the branch baseline.
- The shared stage and its tests are one coherent work unit: removing the legacy layout and exercising the visible HUD in the old browser journeys together exceeds the advisory 400-line target. No remote or publication is authorized. Independent privacy check follows before delivery.

### L6 — Independent verification and shared-board commit (2026-11-29)

- Independent headless Chromium verified S1–S4: 100% map/water on both opening sizes; three public cards and one dock; EN/ES while distinct commitments were pending; disabled route activation; a 12-turn shared result with the winner and seat tiebreak visible at 360 × 640. Two solo rivals and unchanged v0.1 engines were confirmed. Its first scratch build lacked dependency files; the corrected offline copy built and the probes passed. No open player tab or live preview was used.
- Added the independent lock probe to the browser suite: a synthetic route click during handoff, defense, and pending reveal cannot change selection or the dock. Exact browser script passed 13/13 again.
- `589ebdb` is the shared-board work unit (531 authored changed lines). An initial zero-context selective staging attempt failed without writing the index; the replacement verified each old hunk against its Git blob before staging and excluded all incoming branding hunks. Risk: item 2 (temporary commitment privacy). RDD: disabled/unmanaged.

### L7 — Preview and handoff (2026-11-30)

- The original Vite preview lock refused a concurrent preview in the repository root. The detached process in a separate root did not stay reachable; a managed terminal serving the same retained build from its own root opens directly at http://127.0.0.1:63506/. No lock bypass, existing listener change, or player reload was needed.
- Fresh desktop and touch/mobile Chromium pages loaded this exact URL without a redirect or a click. HTML, CSS, and JS returned 200; the actual map and water were (0, 0, 1334, 595) and (0, 0, 360, 640), respectively, with the chooser fully inside each viewport.
- A separate archive of `589ebdb` passed the three exact npm scripts again (9 Node, 13 browser, build pass). The working preview includes the separate local Riskon.io naming edits. The incoming documentation and branding hunks outside the handoff remain unstaged. The handoff keeps reported player feedback separate from these probes. Human playtest, balance, and production comparison are not claimed. No remote operations.
