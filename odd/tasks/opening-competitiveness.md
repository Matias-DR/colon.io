# Riskon.io — a more competitive opening for C
Outcome: test a stronger opening without order-only wins; v0.1 remains the control and the official local rules.
Branch: feat/bilingual-static-build; delivery: local only, ask-on-risk; runners: Node, Vite, Chromium. Forecast: one test-only harness with its checks and this evidence ledger; no production changes unless reproduced and authorized.

## Specs

- **S1.** “Levanta una vista local aislada, sin reemplazar partidas abiertas. En una prueba sin pistas en cada idioma, observa si se entiende cómo ganar, cuándo se cobra el peaje y qué decidió el resultado. Corrige solo confusiones reproducibles.”
- **S2.** “Reutiliza las mareas reproducibles y compara asientos con el mismo criterio de decisión. Separa la falta de cruce inicial, el costo de los peajes y el efecto del desempate. Registra contratos, monedas y motivo de victoria.”
- **S3.** “Define antes de medir qué mejora justificaría adoptarla. Compara contra v0.1 con mareas emparejadas y más de una estrategia. No repitas el peaje gratis como si fuera nuevo y no adoptes una variante que solo cambie quién gana el desempate o deje sistemáticamente rezagado a otro asiento.”
- **S4.** “Usa `gamedev-qa-verifier` para comprobar ambos modos locales, repetir las pruebas aplicables y contrastar el candidato con partidas humanas. Una simulación no sustituye esa evidencia. Si ninguna variante cumple los criterios, conserva v0.1 y registra el resultado sin dar por alcanzado el hito.”
- **Scope.** “Conserva la marea, el costo de disputar y el valor de negociar el paso. La v0.1 es el control; una propuesta no es una regla aprobada.” “No añadas mapas, modo en línea, monetización ni publiques nada en este hito.”

## Tasks

- [ ] T1 | S1 | inline (UX); human participants required | Isolated build and 4 targeted Chromium checks verified (L3); waiting for one fresh participant per language.
- [x] T2 | S2 | inline (simulation); no live rules changed | Weighted baseline, ownership swaps and paid-price diagnostic verified (L4); RED/GREEN 4/4.
- [ ] T3 | S3 | inline (design/simulation); depends on T2 | Pre-registered the +1 starting strength trial and screen (L5). Status: in progress.
- [ ] T4 | S4 | inline (QA); human participants required | Verify both modes, record candidate-versus-control evidence and decide what stays. Status: pending.

## Log

### L1 — Original request

```text
\# Riskon.io — siguiente hito de desarrollo local\
\
Continúa Riskon.io en C:\Users\mdr\code\riskon.io. Trabaja por tareas en serie hasta completar al menos un hito sustancial y verificable. Si Codex ofrece seguimiento de metas, activa una para el hito descrito abajo.\
\
\## Punto de partida\
\
Sigue C:\Users\mdr\code\riskon.io\AGENTS.md. Lee primero C:\Users\mdr\code\riskon.io\docs\handoff.md, luego docs/game-design.md, docs/paper-rulebook-v0.1.md y odd/tasks/close-local-v01.md dentro de ese mismo repositorio. Comprueba la rama y el estado real de Git: hay trabajo local que no debes descartar ni sustituir por lo que hay en HEAD.\
\
La v0.1 local ya se verificó en solitario y con tres personas en el mismo dispositivo. Después se reescribieron los textos en inglés y español: pasaron 28 pruebas de navegador y 9 del motor, pero falta probar esos textos con jugadores. Las partidas anteriores señalan una desventaja de apertura para C, no un diagnóstico definitivo de balance.\
\
\## Hito: una apertura más competitiva para C\
\
Quiero comprobar si el asiento que empieza sin cruce puede competir mejor por contratos sin depender del orden de turno para ganar. Conserva la marea, el costo de disputar y el valor de negociar el paso. La v0.1 es el control; una propuesta no es una regla aprobada.\
\
\## Tareas en serie\
\
1\. \*\*Validar los textos actuales.\*\* Levanta una vista local aislada, sin reemplazar partidas abiertas. En una prueba sin pistas en cada idioma, observa si se entiende cómo ganar, cuándo se cobra el peaje y qué decidió el resultado. Corrige solo confusiones reproducibles. Usa \`gamedev-ux-designer\`.\
2\. \*\*Aislar la desventaja de C.\*\* Reutiliza las mareas reproducibles y compara asientos con el mismo criterio de decisión. Separa la falta de cruce inicial, el costo de los peajes y el efecto del desempate. Registra contratos, monedas y motivo de victoria. Usa \`gamedev-simulation-designer\`.\
3\. \*\*Probar una variante reversible a la vez.\*\* Define antes de medir qué mejora justificaría adoptarla. Compara contra v0.1 con mareas emparejadas y más de una estrategia. No repitas el peaje gratis como si fuera nuevo y no adoptes una variante que solo cambie quién gana el desempate o deje sistemáticamente rezagado a otro asiento.\
4\. \*\*Verificar antes de cerrar.\*\* Usa \`gamedev-qa-verifier\` para comprobar ambos modos locales, repetir las pruebas aplicables y contrastar el candidato con partidas humanas. Una simulación no sustituye esa evidencia. Si ninguna variante cumple los criterios, conserva v0.1 y registra el resultado sin dar por alcanzado el hito.\
\
\## Continuidad\
\
Usa \`gamedev-coordinator\` y \`gamedev-producer\` para ordenar el trabajo; carga las habilidades pertinentes desde el índice local. Registra evidencia, tareas pendientes y la próxima acción en el documento de continuidad. Ejecuta los pasos autorizados sin pedir permiso en cada transición. Si falta una partida humana, avanza con lo independiente; detente cuando solo quede una acción o decisión que requiera mi intervención.\
\
Al cerrar el hito, sigue con otro solo si está documentado, autorizado y tiene criterios de cierre. No añadas mapas, modo en línea, monetización ni publiques nada en este hito.
```

### L2 — Scope and starting state

- Prototype gate: C must improve on contracts without moving the problem to A or B or merely winning the last tiebreak. Human sign-off and two-mode QA are separate from the numerical screen.
- Opened on the existing feature branch at 0206a59 with 16 modified and 4 untracked paths. The copy/build uses the actual checkout, not HEAD; keep all unrelated changes and processes intact.
- Dependencies: T1 human evidence does not gate T2–T3; T3 measures only after the T2 control; T4 machine checks do not replace the player observations. The owner decides whether separate human evidence supports changing a rule.

### L3 — Current-copy preview verified; human observations open

- [Isolated v0.1 preview](http://127.0.0.1:63977/): fresh build of the dirty checkout, served from loopback on its own port using `scripts/serve-static.cjs`. All five served files matched the build; entry `index-BT0ZdVan.js`, SHA-256 `bdb4aa21a46f2a80ec0df381e76682a971d0261b780a897b9bc2eae9c18fe85c`. Fresh Chromium showed the opening in EN and switched to ES. No old server or match was reused.
- Targeted Chromium: 4/4 (goal and toll at 320 px in both locales, full shared match across locale changes, full solo match after seeing a quote, and shared seat-order result). This verifies what UI renders and does, not comprehension. No copy was changed.
- Blind protocol: one new participant per language, one new browser tab per participant, locale selected before play. Tell each only “Play a match.” No rules briefing, route suggestion or correction; participants may use the UI help on their own. Record language, mode and seat, first hesitation and exact UI wording/action, use of built-in help and any moderator intervention.
- Ask neutrally, in each participant's language: before the first move, what are you trying to achieve? At the first quote, what do you expect if you continue or back out? After the result and before explaining it, who won and what decided it? Record their exact answers and final public results/history. If they never see a quote (or cannot finish), mark that observation missing, not passed.
- Moderator rubric (do not show to participants): match goal is most contracts, payment is on completing the priced crossing rather than on requesting/receiving a quote, and winner/reason must match that game's actual final result. Reproduce a reported confusion on the verified build before editing; keep wording unchanged until then.

### L4 — v0.1: the disadvantage follows access, not the seat label

- Run `node scripts/opening-balance.mjs baseline`; focused verification: `node --test scripts/opening-balance.test.mjs`. Use the actual v0.1 engine for actions, costs, state and winner, including both historical solo/shared tide seeds. Collapse equivalent clamped paths only because neither policy reads the raw roll, yielding 19,601 unique paths and all 177,147 equally likely fall/stay/rise sequences per row. Turns and tides are paired by position. These modeled scores are not the historical human matches.
- All three seats use the same policy within each profile. **Delivery** buys a legal affordable passage (1 coin) before trying to capture, with defense capped at 2. **Crossing** takes a winnable contest before asking if no owned route is open, with full defense and 2-coin quotes. Both finish a pending detour first, prefer open owned crossings, refuse passage to a player ahead of the owner, and fall back to Ridge Road or recruitment. Bids are determined by the referenced public strength/defense model, not by reading a private bid. These are stylized opponents, not the automated solo rivals or an optimal strategy.

| Profile and setup | A avg. contracts / coins | B avg. contracts / coins | C avg. contracts / coins |
|---|---:|---:|---:|
| Delivery, v0.1 (C without) | 4.000 / 5.296 | 3.963 / 3.704 | 3.000 / 0.000 |
| Delivery, A without (give C Ford) | 3.000 / 0.000 | 3.963 / 3.704 | 4.000 / 5.296 |
| Delivery, B without (give C Ferry) | 3.983 / 4.684 | 3.000 / 0.000 | 4.000 / 4.316 |
| Crossing, v0.1 (C without) | 3.791 / 4.541 | 3.634 / 3.459 | 2.000 / 1.000 |
| Crossing, A without (give C Ford) | 2.000 / 1.000 | 3.648 / 3.439 | 3.796 / 4.561 |
| Crossing, B without (give C Ferry) | 3.695 / 3.788 | 2.000 / 1.000 | 3.734 / 4.212 |

| v0.1 profile | A wins: contracts / coins / order | B wins: contracts / coins / order | C wins: contracts / coins / order |
|---|---:|---:|---:|
| Delivery | 6,591 / 102,681 / 0 | 0 / 67,875 / 0 | 0 / 0 / 0 |
| Crossing | 43,894 / 59,494 / 0 | 26,052 / 47,707 / 0 | 0 / 0 / 0 |

- **Access:** only the owner initializer changes in each diagnostic. The no-crossing seat finishes last on contracts under both policies even when that seat is A or B; C improves when receiving either crossing. This identifies access conditional on these policies and turn slots, not a universal causal estimate across human play.
- **Tolls:** under v0.1 C pays 3 or 2 coins per game, receives zero, and has respectively 1 or 2 turns with a numeric offer but none affordable. In the price-only diagnostic (1 → 2, same delivery policy, defense and ownership), C averages 2.645 contracts and 2.881 coins, with 0 contract, 15,169 coin and 8,193 order wins. The higher price sometimes redirects C into taking a crossing and receiving tolls; a higher win count does not mean more contracts. On the 11-stay replay, 1-coin offers end A 4/6, B 4/3, C 3/0 (A on coins); 2-coin offers end A 3/1, B 4/3, C 3/5 (B on contracts). This changes quoted prices in the policy, not the rule or the prior free-passage experiment.
- **Tiebreak:** C never ties the contract lead in either symmetric v0.1 profile, so removing the final order tiebreak leaves its zero wins unchanged. The engine's other v0.1 wins on coins (170,556 delivery; 107,201 crossing) would remain unresolved after contracts if toll transfers were ignored for scoring only. This accounting holds decisions fixed; it is not a no-toll game. The historical human and solo-bot Ford capture runs do include order wins and are not pooled here.
- Control sensitivity: missing harness observed RED; the price-only test also observed RED with toll 1 instead of 2. Four focused tests passed after implementation; original weighted tables and both seeds matched their first run exactly after adding the price-only row.

### L5 — Pre-registered screen: one extra starting strength, paid contests unchanged

- Trial hypothesis: the seat without a crossing starts with **4** instead of 3 strength; nothing else changes. In v0.1 this is C. The recorded shared match included a tied 3-vs-3 attack, so this trial asks whether another credible opening, not a cheaper passage or an order change, can lead to more deliveries. A 4-strength winning bid still spends all 4. The trial lives outside the production rules.
- Paired trials: same v0.1 ownership, turn schedule, seeds and two fixed policies from L4, with no parameter tuning against the candidate. A screening pass requires in at least one policy **+0.20 mean C contracts** (one extra delivery per five matches on average) and **+5 percentage points of outright contract wins**; the other policy may be neutral but must not lose more than 0.05 mean C contracts or lose non-order wins. Report all deciding rules separately.
- Guardrails in **each** policy: neither A nor B loses more than 0.50 mean contracts or increases its frequency of finishing two or more contracts behind the leader by more than 10 percentage points. Paid passage remains used and its quotes/transfers, the tide schedule and paid strength on both sides of contests remain unchanged mechanically.
- A numerical pass is a hypothesis to take to players, not a rule approval. A failed screen stays out of the local game. Human comparison, when there is a candidate, must include control and candidate in solo and on one shared device, with the same tide scenarios and rotation of who plays the disadvantaged seat. Record results and negotiation/contest choices; one pilot pair per mode is feasibility evidence, not population balance.
