# Colon.io full solo match
Outcome: Verify a complete map-first solo match without help and fix only reproducible friction.
Branch: `feat/bilingual-static-build` from `fc4faff`; delivery: ask-on-risk, local only; forecast: ~220 authored changed lines; runners: Node and Chromium via npm.

## Specs

S1. Hito: dejar Jugar solo listo para probar una partida completa sin abrir la ayuda. Desde el mapa debo poder decidir por dónde entregar, qué cuesta y qué hacer si cambia el plan. Al final debe quedar claro quién ganó y por qué.

S2. Conserva Vite sin framework, las reglas v0.1, los dos rivales automáticos y el modo compartido. Cambiar de idioma no debe reiniciar la partida ni revelar compromisos privados.

S3. Los mapas más grandes son una dirección futura. Un segundo mercado sigue siendo una hipótesis fuera de este hito.

## Tasks

- [x] T1 (S1–S3) — Inline, bounded checkout and served-build check; baseline `fc4faff`: build passed and visible Vite HTTP preview opened.
- [x] T2 (S1–S2) — Inline, solo map badges, RED/GREEN browser assertions, and a visible rebuilt detour replay; `3062c97`.
- [x] T3 (S1–S2) — Inline, visible 12-turn matches plus focused closure, defense and final-score assertions; `3062c97`.
- [x] T4 (S1–S3) — Inline, Node 9/9, build passed, browser 8/8; a new Spanish solo match is open before the first human move.
- [x] T5 (S1–S3) — Inline, local behavior commit `3062c97` and this documentation commit; handoff and next brief ready, next milestone not started.

## Log

L1 — Original request (verbatim):

```text
Continúa Colon.io en C:\Users\mdr\code\riskon.io, rama feat/bilingual-static-build, último commit verificado fc4faff. Lee AGENTS.md, el traspaso y el reglamento v0.1. Resuelve Engram solo para riskon.io.\
\
Ejecuta las tareas en orden y sigue hasta cerrar el hito. No te detengas en el plan ni pidas confirmación entre tareas ya autorizadas. Si falta mi feedback, sigue con lo que puedas verificar; no inventes observaciones del jugador.\
\
\## Specs\
S1. Hito: dejar Jugar solo listo para probar una partida completa sin abrir la ayuda. Desde el mapa debo poder decidir por dónde entregar, qué cuesta y qué hacer si cambia el plan. Al final debe quedar claro quién ganó y por qué.\
S2. Conserva Vite sin framework, las reglas v0.1, los dos rivales automáticos y el modo compartido. Cambiar de idioma no debe reiniciar la partida ni revelar compromisos privados.\
S3. Los mapas más grandes son una dirección futura. Un segundo mercado sigue siendo una hipótesis fuera de este hito.\
\
\## Tasks\
1\. Verifica la rama y el build. Abre el juego en un navegador visible desde la URL HTTP de npm run preview.\
2\. Recorre la primera entrega sin ayuda. Comprueba que se distingan una entrega directa, un paso que hay que pedir y un desvío pendiente. Reproduce cualquier atasco que te cuente y corrige solo fricciones comprobadas, sin taparlas con más texto.\
3\. Sigue hasta el resultado. Comprueba cómo se retoma el juego cuando la marea cierra una ruta o un rival cobra o disputa un cruce. Corrige los bloqueos verificables y comprueba que el resultado y los desempates se entiendan.\
4\. Ejecuta npm test, npm run build y npm run test:browser. Comprueba los 12 turnos en ambos modos y los cambios de idioma con compromisos pendientes. Deja una partida solo nueva abierta para mi prueba; la automatización no la sustituye.\
5\. Actualiza el traspaso y guarda commits convencionales locales sin atribución de IA, sin crear remotos ni hacer push. Al cerrar, entrega otro mensaje con Specs, Tasks y Log para el siguiente hito. No lo inicies.\
\
\## Log\
L1 — fc4faff corrigió el foco que volvía al Vado cerrado tras iniciar el desvío.\
L2 — Pasaron 9 pruebas de Node, el build y 6 pruebas de navegador; ambos modos completaron 12 turnos. Mi prueba como jugador sigue pendiente.
```

L2 — `fc4faff` was HEAD on the requested branch. `npm run build` passed with Node v24.13.1. The existing Vite preview on 127.0.0.1:4173 served exactly `dist/index.html` and both built assets (HTTP 200); the visible browser loaded it.

L3 — Browser, Spanish, help closed: seat A delivered through its own Ford (0 → 1 contract, 3 coins unchanged). Seat C obtained a 1-coin quote without paying, chose Ridge Road, then completed its pending cargo on its next turn. The existing ready-route focus worked. The map called the rival crossing merely open before asking, and still called it open when a pending detour prevented delivery; the road badge said turns where the selected panel and rulebook say actions. These are observed UI differences, not player feedback.

L4 — T2 RED on the baseline build: expected two passage requests and two actions, got two open crossings and two turns; the high-tide detour probe expected a pending-detour badge at the open Ferry, got open. GREEN after replacing existing badge text: three focused browser tests passed, including a free delivery and private defense. Visible Spanish replay confirmed the blocked badge, exact advance, and completing one contract without paying or opening help. No engine or shared-mode code changed. Risk: none. RDD: disabled/unmanaged.

L5 — T3, visible Spanish baseline: seat C recovered from a closed Ferry, used the Ford after B took control, paid two quoted tolls, and ended after 12 turns. B won a three-way tie on three contracts with 5 coins versus A's 3 and C's 1; the visible result explained the rule, but the winning row was below the fold. The solo result now shows the deciding count for contracts and coins in the existing summary. No new helper or panel, no rule change.

L6 — T3 RED on the T2 build: after a private defense at high tide, keyboard focus landed on the closed Ford instead of the open Ferry; both final-count assertions also failed. Seat-order tiebreak already passed (A and B tied at 4 contracts and 3 coins). GREEN: four focused tests passed; Enter reached the other crossing and obtained the 1-coin quote without payment or turn advance. A second visible match on the corrected build saw C capture the Ford, high tide close it, then B deliver at the Ferry to win after 12 turns. The result showed “Más contratos: 4.” without opening help. Risk: none. RDD: disabled/unmanaged.

L7 — T4: `npm test` 9/9, `npm run build` passed, `npm run test:browser` 8/8. The browser suite completed both 12-turn modes, confirmed all three winner reasons, and switched language with a pending solo defense and shared commitments without exposing them. The HTTP preview served the current build. A fresh visible Spanish solo match was left at round 1, with the help collapsed and the human at 0 contracts, 3 coins and 3 strength. This is not player feedback.

L8 — T5: `3062c97` contains the bounded solo render changes, bilingual copy, regression checks and README update (89 authored changed lines). This documentation commit closes the log and updates the handoff. The engine, opponent driver, rulebook, design, manifest, lockfile and Vite configuration match `fc4faff`. No remote or push. The next milestone is a player's full match without help and a scoped response to observed blockers; it was not started.
