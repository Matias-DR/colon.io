# Colon.io bilingual static build
Outcome: a bilingual shared-device game and one measured, reproducible local production build. Rules: [paper v0.1](../../docs/paper-rulebook-v0.1.md).
Branch: `feat/bilingual-static-build`; delivery: ask-on-risk (local only); forecast: about 600 authored changed lines, excluding the lockfile. Runners: Node and local Chromium via Playwright.

## Specs

- S1 — “Inicializa Git local si todavía no existe y guarda el prototipo actual como punto de partida. Usa commits convencionales, sin atribución de IA. No crees un repositorio remoto ni hagas push hasta que te indique el destino y la cuenta que debes usar.”
- S2 — “Termina el selector inglés/español. Traduce toda la interfaz, incluidos los mensajes de partida. Cambiar de idioma no debe reiniciar la partida ni revelar compromisos privados.”
- S3 — “Compara Vite sin framework y Astro estático con el mismo juego y los mismos recursos. Mide los builds de producción en varias cargas en frío, bajo las mismas condiciones: bytes transferidos, solicitudes y tiempo hasta que el tablero acepta la primera jugada. Conserva solo la opción elegida. Si la diferencia no es clara, elige la más sencilla de mantener y explica por qué.”
- S4 — “Consulta el inventario y el análisis técnico originales. Indica qué herramientas de esa lista aplican a esta iteración y cuáles no. Usa esa investigación como antecedente, no como fuente de las reglas vigentes ni como sustituto de medir.”
- S5 — “Ejecuta las pruebas del motor y completa una partida en navegador. Deja el build reproducible y los cambios en Git local. Actualiza el traspaso con las mediciones, las pruebas pendientes y una sola tarea siguiente. No confundas la prueba automatizada con una partida de tres personas.”

## Tasks

- [x] T1 | S1 | Inline, existing files unchanged | `a584674` baseline; rules 7/7 and no Git remotes
- [x] T2 | S2, S5 | Inline, existing shared-device UI and sequential input to benchmark | `ac53509`; localization and complete browser replay passed
- [x] T3 | S3, S5 | Inline, builds consume T2; independent verifier for risk item 5 | `a0ff4ab`; measurement arithmetic, three fresh SHA-256 matches, preview and independent probe passed
- [x] T4 | S4–S5 | Inline, documentation depends on T2–T3 results | Research assessment in `a0ff4ab`; final handoff and log in `docs: record the Colon.io iteration`

## Log

L1 — Original request (verbatim):

```text
Continúa Colon.io en C:\Users\mdr\code\riskon.io. No empieces de cero. Lee AGENTS.md, el traspaso y el reglamento v0.1 de esa carpeta. Resuelve Engram únicamente para riskon.io.\

Ejecuta esta iteración completa: implementa, prueba, corrige y pasa al siguiente paso sin detenerte después del plan.\

1\. Inicializa Git local si todavía no existe y guarda el prototipo actual como punto de partida. Usa commits convencionales, sin atribución de IA. No crees un repositorio remoto ni hagas push hasta que te indique el destino y la cuenta que debes usar.\
2\. Termina el selector inglés/español. Traduce toda la interfaz, incluidos los mensajes de partida. Cambiar de idioma no debe reiniciar la partida ni revelar compromisos privados.\
3\. Compara Vite sin framework y Astro estático con el mismo juego y los mismos recursos. Mide los builds de producción en varias cargas en frío, bajo las mismas condiciones: bytes transferidos, solicitudes y tiempo hasta que el tablero acepta la primera jugada. Conserva solo la opción elegida. Si la diferencia no es clara, elige la más sencilla de mantener y explica por qué.\
4\. Consulta el inventario y el análisis técnico originales. Indica qué herramientas de esa lista aplican a esta iteración y cuáles no. Usa esa investigación como antecedente, no como fuente de las reglas vigentes ni como sustituto de medir.\
5\. Ejecuta las pruebas del motor y completa una partida en navegador. Deja el build reproducible y los cambios en Git local. Actualiza el traspaso con las mediciones, las pruebas pendientes y una sola tarea siguiente. No confundas la prueba automatizada con una partida de tres personas.
```

L2 — Read the project instructions, handoff, paper rulebook, current design and historical subsystem analysis. Resolved Engram only for `riskon.io`. Node 24.13.1 passed all seven baseline engine tests. The original tree was captured on local `main` before edits. Native RDD is off by the user's existing global setting; no remote configured.

L3 — RED: both browser tests reproduced the missing language control on the saved baseline. GREEN and refactor: both passed against the source over loopback, including the 12-turn paper replay (A 3, B 2, C 2). Engine suite passed 7/7; the engine and rules match the baseline byte-for-byte. The catalog and browser replay are one reviewable localization unit despite exceeding the 400-line heuristic. Risk: none for T2; implementation re-renders existing public data and does not change the private state transitions or introduce a security boundary.

L4 — Comparison plan fixed before samples: same Vite 8.4.0 underlying build version, app/catalog/engine/CSS bytes and page markup; Astro 7.4.13 changes only static entry wiring. One discarded warm-up per candidate, then 12 alternating pairs with fresh Chromium contexts. Treat a latency difference as clear for this prototype only if the median paired gap is at least 25 ms and at least 10/12 pairs agree. Treat one additional startup request or a transfer gap of at least 10% as material context. These are interpretation heuristics, not proof about users' devices.

L5 — RED: browser startup failed on both production bundles. The bundler treated the dual CommonJS/global engine as CommonJS, so the global was absent. Both candidates now use the same native ESM files; the original engine body compared equal after removing its wrapper and indentation. Both passed the two browser checks. Full measurement: [production comparison](../../docs/build-comparison.md). Both made 3 requests; Vite transferred 11,570 B at 741.05 ms p50, Astro 11,178 B at 724.10 ms p50. Astro was faster in 7/12 pairs, by 8.4 ms median paired gap. Vite's standard HTML entry won the maintainability tie.

L6 — Retained lockfile install, engine tests (7/7), production build, and browser scenarios (2/2) passed. A clean archive of `a0ff4ab` installed from the lockfile offline and rebuilt the same three SHA-256s as the measured Vite build. Vite preview returned HTTP 200 for HTML, CSS and JS. Risk: item 5 (introduces and pins build/test dependencies and changes the local delivery command). RDD remains disabled/unmanaged.

L7 — Independent verifier rebuilt a separate copy, matched all three hashes, recomputed the statistics of the 24 samples, and exercised both (3, 2) and (1, 0) commitments. The pre-reveal DOM and ledger were identical between trials despite language switches; the notice and ledger diverged only after reveal. No remaining implementation blocker. The historical last-generation tool proposals were not implemented: use the native board and local browser checks only. The handoff records pending human/assistive-technology/device checks and one next task: a three-person match.
