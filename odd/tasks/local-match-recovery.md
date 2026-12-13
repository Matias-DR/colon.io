# Riskon.io — local match recovery
Outcome: Resume a local v0.1 match in either mode and finish it without replaying resolved turns or exposing private commitments.
Branch: feat/bilingual-static-build from 8bebaf2; local only, ask-on-risk; forecast ~550–700 changed lines; runners: Node, Vite, Chromium.

## Specs

- S1: “Define qué se guarda y cuándo. Usa el último estado público confirmado: turno, entregas, monedas, marea e historial. Si se interrumpe una disputa privada, vuelve al último punto seguro sin guardar ni revelar compromisos pendientes. No repitas tiradas ni acciones ya resueltas.”
- S2: “Implementa guardado automático local y la opción Continuar en español e inglés. Nueva partida no debe sobrescribir un guardado válido sin avisar. Un guardado inválido no debe impedir jugar.”
- S3: “Verifica en una instancia aislada. Añade pruebas que recarguen una partida real en ambos modos, la reanuden sin duplicar eventos y permitan terminarla. Cubre también una interrupción durante una disputa y un guardado inválido. Ejecuta las pruebas aplicables del motor y del navegador.”
- S4: “Mantén las reglas v0.1; no agregues mapas, modo en línea, monetización ni publiques nada.” Seat C balance is deferred.
- S5: “Al cerrar, actualiza docs/handoff.md con qué quedó verificado, cómo probarlo y qué sigue pendiente. No des el hito por terminado si no observaste la recuperación en ambos modos.”

## Tasks

- [x] T1 · S1 · inline, read-only mapping delegated after the baseline evidence batch · checkpoint contract defined in L2; no source change.
- [x] T2 · S1–S2, S4 · inline, single dependent behavior; checkpoint engine and codec in `d05519d`; UI and browser integration are local with the pre-existing history UI · RED then GREEN in L3.
- [x] T3 · S1–S5 · isolated Node 16/16 and production build; delegated independent full Chromium 39/39 and own probes; parent rebuilt and reran recovery 6/6; handoff updated · evidence in L4.

## Log

### L1 — request excerpts

```text
\# Riskon.io — hito: guardar y reanudar partidas locales\
\
Continúa en C:\Users\mdr\code\riskon.io. Sigue AGENTS.md y lee primero docs/handoff.md. Comprueba la rama y el estado real de Git: conserva todo el trabajo local, aunque no esté en HEAD.\
\
Implementa un hito completo: que una partida sobreviva a una recarga y pueda retomarse hasta el final, tanto en solitario como con tres jugadores en un dispositivo. Si Codex ofrece seguimiento de metas, activa una para este hito.\
\
\## Tareas en serie\
\
1\. Define qué se guarda y cuándo. Usa el último estado público confirmado: turno, entregas, monedas, marea e historial. Si se interrumpe una disputa privada, vuelve al último punto seguro sin guardar ni revelar compromisos pendientes. No repitas tiradas ni acciones ya resueltas.\
2\. Implementa guardado automático local y la opción Continuar en español e inglés. Nueva partida no debe sobrescribir un guardado válido sin avisar. Un guardado inválido no debe impedir jugar.\
3\. Verifica en una instancia aislada. Añade pruebas que recarguen una partida real en ambos modos, la reanuden sin duplicar eventos y permitan terminarla. Cubre también una interrupción durante una disputa y un guardado inválido. Ejecuta las pruebas aplicables del motor y del navegador.\
\
Usa el índice local de habilidades: gamedev-coordinator y gamedev-producer para ordenar el trabajo, gamedev-engine-architect para el guardado y gamedev-qa-verifier para verificarlo.\
\
\## Continuidad y cierre\
\
Avanza de una tarea a la siguiente sin pedir permiso para cada transición ni detenerte tras el plan. Si algo requiere mi intervención, completa primero todo lo que pueda avanzar por separado.\
\
Mantén las reglas v0.1; no agregues mapas, modo en línea, monetización ni publiques nada.\
\
Al cerrar, actualiza docs/handoff.md con qué quedó verificado, cómo probarlo y qué sigue pendiente. No des el hito por terminado si no observaste la recuperación en ambos modos.
```

### L2 — checkpoint contract and baseline (2026-12-06)

The turn engine owns public truth. Save the mode and drawn seats, a versioned engine checkpoint (turn count and phase, tide and last die, players' deliveries, coins, strength and cargo, crossing owners and confirmed passage offers), and the chronological public receipts. Write one local browser record when seats are drawn and after each committed action, tide roll or passage reply, including the final result. Write before presentation playback; a receipt already resolved by the engine stays resolved even if its animation was interrupted.

No route selection, dialog state, animation, roll timer, unrevealed commitment or pending bot bid is serialized. Continue hydrates the checkpoint without executing its history or drawing past dice. Shared play resumes at public controls; solo may derive a fresh defense prompt or advance only unresolved rival steps. A not-yet-resolved human roll gets a fresh window. Keep the completed checkpoint reviewable until another match is confirmed.

Use one versioned JSON slot per browser and origin. Starting another match requires consent if the slot is valid; Cancel/Escape cannot write it. Bad or unavailable storage does not block play. New future rolls still use the existing die.

Baseline: no staged files; HEAD 8bebaf2 on feat/bilingual-static-build, with 17 modified tracked files and five untracked files. Their initial bytes were captured outside the repository. Public-history UI, timer wiring, victory stamp and prior browser work are not all in HEAD: never stage those changes to manufacture a milestone commit. Global RDD is off; leave it unchanged.

### L3 — implementation and focused evidence (2026-12-06)

- `d05519d` adds direct engine hydration and the checked, versioned save envelope, with the four engine/codec regressions. Only the new Node test registration hunk was staged from the already-dirty manifest. Its dependency changes remain unstaged.
- The working-tree client saves at its existing public receipt boundary, restores the bilingual title and result flows, and asks before replacing a valid slot. A stale tab checks whether the slot has changed before each write; concurrent play in multiple tabs is not supported.
- RED: `node --test prototype/local-match.test.cjs` failed 4/4 before checkpoint and codec code existed. The six new Chromium checks failed against the isolated build of the original working tree (no Continue action or replacement prompt).
- GREEN: focused Node 4/4; full `npm test` 16/16; isolated Vite production build passed; focused Chromium 6/6. Both reloaded matches reached an exact 12-turn result with 11 tide rolls; shared interruption preserved the unmodified bytes until reveal, solo defense regenerated without extra rolls, and a corrupt slot did not block play.
- Risk: item 1 (the confirmed new-match replacement cannot recover the old slot) and item 4 (the checkpoint must precede playback and cannot replay already resolved rival steps). No delivery or RDD operation was started.

### L4 — isolated milestone gate (2026-12-06)

- S1: Chromium recovered the turn, standings, tide and history without a new die draw. A reload with unrevealed shared commitments left the slot byte-identical and returned to public controls. Once revealed, the contest survived a second reload during playback. In solo, the defense prompt was derived again without reading a stored attack value or drawing another die.
- S2: Both localized Continue buttons worked. Cancel and Escape kept the old slot; deliberate confirmation replaced it. Malformed and oversized records left a fresh match playable. The independent verifier also inspected the stored JSON and confirmed that Continue did not rewrite the slot.
- S3: `npm test` 16/16. The verifier copied the working candidate and dependencies to temporary scratch, ran `npm run build` and the full `npm run test:browser` against that output, and observed 39/39 with no skips. The parent rebuild matched the independently tested output by SHA-256. After folding the independent assertions into the browser harness, `node --test --test-name-pattern 'local recovery:' scripts/browser-check.cjs` passed 6/6 on those same served bytes. The two finish tests check 12 turns and 11 rolls with exact public receipt order.
- S4: The v0.1 paper rules, rival policy and prior work outside the touched surfaces stayed unchanged. No remote work or publication occurred. The analysis of seat C remains deferred.
- S5: `docs/handoff.md` records the outcomes, separate-port manual steps, automated commands and deferred work. The prior history and playback changes were not staged: only the engine/codec work unit is in `d05519d`. The UI and browser verification were run against the working tree, not claimed for that commit alone.
