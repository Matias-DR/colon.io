# Colon.io solo map playtest
Outcome: one person can play the v0.1 match against two local opponents, taking actions from the map.
Branch: `feat/bilingual-static-build` from `eff6921`; delivery: ask-on-risk, local only; forecast: about 460 authored changed lines; Node and Chromium.

## Specs

- S1 — "esto hasta ahora es TODO texto". Accepted proposal: "El primer objetivo sería que puedas hacer una entrega sin leer un manual: eliges un cruce en el mapa y ahí mismo ves si está abierto, qué cuesta y qué puedes hacer." Make route status and available actions visible at the point of play; validate pointer and keyboard interaction.
- S2 — "tampoco me gusta tener que probarlo asi, estoy solo no soy más de 1 persona". Accepted proposal: "Propongo **Jugar solo**: tú manejas un puesto y dos rivales juegan automáticamente." The human need not operate either opponent's turn; the browser test completes the match.
- S3 — "Mantendría las reglas por ahora para comprobar cuánto mejora con solo cambiar la interfaz." Existing constraints: "Conserva Vite sin framework y no cambies las reglas." Preserve the shared-device path, language changes, and hidden commitments until resolution.

## Tasks

- [x] T1 | S2–S3 | Inline, bounded synchronous driver over the existing engine; unit RED/GREEN | `f8ac2eb`
- [x] T2 | S1–S3 | Inline, depends on T1; map interaction, bilingual browser checks, handoff; independent verifier for risk item 3 (shared app renderer/setup) | `9ec7331`

## Log

L1 — User feedback and approval (verbatim):

> la vdd no es nada facil de entender, demasiado complejo, no me gusta; risk o colonist no tenes que leer casi nada para jugar, es todo intuitivo sin explicativos; esto hasta ahora es TODO texto; tampoco me gusta tener que probarlo asi, estoy solo no soy más de 1 persona

> avnanzá

L2 — At `eff6921`, the board paths display closure but only the separate command panel accepts decisions. The checked engine already exposes complete legal actions and roll/contest resolution. Preserve it and drive opponents synchronously, pausing only when the human must defend. Local RDD is off by existing global preference.

L3 — T1 RED: `node --test prototype/solo.test.cjs` failed on the missing driver. GREEN: both new tests passed, and `npm test` passed 9/9. A rival commits before the human defends; only its route and seat enter the public UI. The existing engine resolves actions, purchases, rolls, and scoring unchanged. Risk: none for the isolated driver and tests. RDD: disabled/unmanaged.

L4 — T2 RED: both solo Chromium probes failed on the missing Play solo button at the unchanged build. GREEN: the map probes passed, including an English→Spanish switch with a live toll, a full 12-turn solo match, and a narrow-board private defense. After visual inspection at 1200 px and 360 px, adjusted the narrow chart labels and marked the human base. Final inline checks: `npm test` 9/9, `npm run build` passed, `npm run test:browser` 5/5 headless and headed. Engine, rulebook, design, Vite config and lockfile match `eff6921`. Risk: item 3 (the new mode shares the existing startup, locale update and match renderer). Independent verification pending.

L5 — Initial verification did not pass: a 320 px ES viewport produced 5.25 px of route-button overlap, and the verifier's isolated dependency copy lacked Vite's internal dist files, leaving its independent replay and shared-mode differential unrun. Reproduced the layout failure with a browser assertion, widened narrow map targets, and shortened narrow ledger labels. The new bound/spacing assertions and the full 9 Node + 5 browser checks (each browser mode) passed. Prepared a corrected isolated build and baseline for one scoped recheck.

L6 — Independent recheck met S1–S3, then the parent reran the isolated probe successfully. A 320 px Spanish viewport had no overflow or overlapping map targets; Enter selected the Ford and exposed free delivery. A different seed reached 12 turns with human seat A, four human turns, and one private defense. Shared-device routes, actions, notices, turn and totals matched the baseline after entry, recruit and an ES switch. Two scratch-probe assertion typos were corrected; no product blocker remains. The UI unit is 380 authored changed lines, retaining tests and docs; the iteration stays local. RDD: disabled/unmanaged. Next: the user plays one solo match without help to see what still needs explanation.
