# Riskon.io board-first solo view
Outcome: Replace the dashboard-like solo play surface with a viewport-sized board, floating public player information, and a legible result.
Branch: `feat/bilingual-static-build`; delivery: local, ask-on-risk if publishing is requested; forecast: about 450 authored lines; verification: Node, Vite and isolated Chromium.

## Specs

- S1 — «tiene que ser directamente un "primera persona" tal como en el risk o el colonist, la vista entera tiene que ser el tablero y los datos de uno tienen que estar en interfaz flotante tal como en esos juegos ejemplo; mismo con los datos de los demas jugadores que uno pueda ver». Apply to the tested solo view: overhead board, centered on the human seat, with floating public information for all seats. Do not copy a reference game's assets or change the map's topology.
- S2 — "1.- sí pero anclado al hecho de que la interfaz es regular la vdd es que no está bueno" and "2.- si porq el conjunto de deciciones se encuentra en un solo lugar esta enfocado en un solo lugar". Keep the single action area and the existing route-selection flow while replacing the office-panel layout.
- S3 — "3.- no es claro". Reproduce from a separate match what the current result puts in view; make who won and the deciding reason visible together. Do not infer the player's exact board state.
- S4 — Existing constraints: "Conserva Vite sin framework, las reglas v0.1, los dos rivales automáticos y el modo compartido. El cambio de idioma no debe reiniciar la partida ni revelar compromisos privados." Also "Los mapas grandes siguen siendo una dirección futura. El segundo mercado queda fuera del hito." The live match and preview stay untouched.

## Tasks

- [x] T1 | S1–S2, S4 | Inline: pre-change board/layout evidence, full-viewport solo stage, public player HUD and single action area; focused and full browser checks | RED missing cards → focused GREEN 1/1, browser 9/9; `da4d000`
- [x] T2 | S3–S4 | Inline, follows T1 in the same renderer: reproduce outcome fragmentation, show the winner and reason together, cover all result cases | RED outcome outside board → focused GREEN 3/3, full checks pass; `da4d000`
- [x] T3 | S1–S4 | Inline: record player report vs isolated checks, preserve the incoming naming diff and commit only this feature locally | exact candidate and HTTP retest verified; `da4d000` plus this documentation record

## Log

L1 — Original user request (verbatim):

```text
&#x20; el point of view es bastante feo, parece un tablero de oficina antes que un juego, tiene que ser directamente un "primera persona" tal como en el risk o el colonist, la vista entera tiene que ser el tablero y los datos de uno tienen que estar en interfaz flotante tal como en esos juegos ejemplo; mismo con los datos de los demas jugadores que uno pueda ver

1.- sí pero anclado al hecho de que la interfaz es regular la vdd es que no está bueno
2.- si porq el conjunto de deciciones se encuentra en un solo lugar esta enfocado en un solo lugar
3.- no es claro
```

L2 — Starting HEAD `a9e94a9`. The uncommitted Riskon.io naming change (seven tracked files) and pre-existing untracked `.atl/` must stay separate; RDD is globally off. The interface and result require before/after layout evidence not recoverable from the finished diff. The HUD and outcome share one solo view; no independent writer unit.

L3 — Isolated Chromium baseline, not the player's match: the 1280×760 solo map was 694×272 beside a separate command panel. At 360×640 in Spanish after 12 turns, “Gana el puesto B” started at y=639, “Más contratos: 3.” ended at y=702, and the public totals began at y=966. This reproduces an off-screen outcome and disconnected scores, not the player's exact situation. T1 starts with an original illustrated estuary scene; the solo layout owns its HUD and reuses the existing one action area.

L4 — T1 RED on the existing build: no player cards were rendered. GREEN with a solo-scoped, illustrated estuary and an original-view shared layout: the focused check passed at 1280×760 and 320×740; the isolated browser suite passed 9/9. Visual checks showed a 1280px-wide desktop board, distinct player/rival overlays, and all three route targets and the paid-delivery dock usable at 320px in Spanish. T2 starts with a centered outcome and a visible winning seat and deciding public metric.

L5 — T2 RED on the T1 build: the 360×640 scenario failed the on-board winner/reason check. GREEN: contracts, coins and seat-order outcomes passed 3/3 targeted checks. In the same 360×640 Spanish replay, “Gana el rival B” and “Más contratos: 3.” were fully visible at y=332–388, and B's marked public card ended at y=191. The 1280×760 English seat-order case also fit. Final isolated Node 9/9, Vite build, and browser 9/9 passed; both modes ran 12 turns, and hidden choices stayed private across locale switches. Risk: none; only the solo renderer, solo-scoped styling, and its public view changed. T3 starts.

L6 — `da4d000` contains the board and result together with their browser checks and design notes (374 authored changed lines). The staged source was tested separately from the pre-existing naming diff: Node 9/9, build passed, browser 9/9. All seven incoming naming diffs were still unstaged after the board commit. The updated handoff supersedes only its old pending-feedback prose. Historical work, untracked .atl/, and the remaining naming edits were not staged. RDD: disabled/unmanaged; no remotes or push.

L7 — The separately verified Riskon.io retest is available at http://127.0.0.1:64353/; the compiled HTML, CSS and JS answered 200. The original preview on 4173 returned its original ETag and old markup with no reload. The test scratch was removed and only the separate preview assets were retained. Player feedback on the redesigned view, balance, and production comparison are still pending.
