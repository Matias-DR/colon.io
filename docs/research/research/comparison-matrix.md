# Decision matrices for the products, stacks and delivery routes

**Base-case leaders:** Prism Relay first for a solo developer with no established audience; Colon.io remains a strong candidate when group distribution exists. C1 and R1 are proposed defaults; R2 is the strongest action-side technical-control alternative. See [resource-fit matrix](resource-matrix.md) for all 62 supplied entries, which are not scored as if they were substitutes for a whole stack.

## Method

| Key | Criterion | Balance weight |
|---|---|---:|
| T | Technical feasibility | 12% |
| D | Time to MVP | 12% |
| X | Implementation simplicity | 9% |
| P | Performance headroom against this project's needs | 7% |
| C | Development and operating cost efficiency | 9% |
| M | Maintainability / replaceability | 9% |
| S | Scalability or content/target growth | 7% |
| U | Direct, transferable reuse | 5% |
| K | Lower technical / dependency risk | 9% |
| V | Commercial potential under assumed channel | 8% |
| N | Product differentiation this strategy can expose | 7% |
| I | Independent-developer viability | 6% |

1 = poor/high risk, 3 = plausible with a gate, 5 = strong against the defined MVP and workload. For D, X, C and K higher means faster, simpler, cheaper or safer. Total = sum of weight × rating divided by 5. Ratings are judgments, not measurements, and points within about 4/100 are effectively tied. Commercial scores here are demand/channel priors, not sales forecasts. The retained score digits make arithmetic auditable, not precise.

Score gates override ranks: documented rights for any shipped artifact; real-device WebGL or a verified fallback for action; authoritative restart and duplicate-command proof for the board game; no implementation without approval. Score candidates within their scope rather than comparing performance on unrelated workloads.

## Products

| ID / alternative | T | D | X | P | C | M | S | U | K | V | N | I | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **R** Prism Relay | 5 | 4 | 4 | 4 | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 5 | **85.4** |
| **C** Colon.io | 4 | 3 | 3 | 5 | 3 | 3 | 4 | 3 | 3 | 3 | 4 | 3 | **68.0** |

The action game benefits from solo distribution/no always-on backend, but gets a lower raw performance score because it must meet a real-time frame budget. The board game trades artistic breadth for multiplayer reliability and audience liquidity; no channel advantage was assumed. See [game opportunities and cost model](game-opportunities.md).

## Architectures and stacks

### Colon.io

| ID / alternative | T | D | X | P | C | M | S | U | K | V | N | I | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **C1** Original web rules + native board + Node/WS | 5 | 4 | 4 | 5 | 4 | 5 | 4 | 4 | 4 | 3 | 4 | 4 | **84.0** |
| **C2** Original rules + Colyseus + native board | 4 | 4 | 3 | 5 | 3 | 4 | 4 | 4 | 3 | 3 | 4 | 4 | **74.4** |
| **C4** Native board + Durable Object per match | 4 | 3 | 3 | 5 | 4 | 3 | 5 | 3 | 3 | 3 | 4 | 3 | **71.2** |
| **C3** Original game on boardgame.io | 3 | 3 | 3 | 5 | 4 | 2 | 3 | 4 | 2 | 3 | 4 | 3 | **63.4** |

- **C1:** TypeScript/Vite DOM+SVG, Node/Fastify/WS, PostgreSQL. Full snapshots and original reducer; easy data export and widest infra portability. Manual room semantics are real work.
- **C2:** TypeScript/Vite DOM+SVG, Node/Colyseus/Schema SDK, PostgreSQL. Trading protocol control for shipped room plumbing, with adapter and persistence still required. Bench reconnection/privacy.
- **C3:** boardgame.io turn/lobby adapter, Node/Socket.IO, DOM or React+SVG, audited PostgreSQL storage adapter. Quick hot-seat read but publishing/dependency risk. Use only after adoption proof.
- **C4:** TypeScript/Vite DOM+SVG, Worker routing, SQLite-backed Durable Object per room and WebSocket Hibernation, static hosting. Good room isolation; budget request/message/duration overhead and vendor-specific operations.

Full role boundaries, variants, target cost and test seams are in the [Colon.io architecture](../plans/colon-io/architecture.md).

### Prism Relay

| ID / alternative | T | D | X | P | C | M | S | U | K | V | N | I | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **R1** Phaser + standalone TypeScript simulation | 5 | 5 | 4 | 4 | 5 | 4 | 4 | 5 | 4 | 4 | 4 | 5 | **88.8** |
| **R2** PixiJS + custom loop and collision | 5 | 3 | 3 | 5 | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | **81.4** |
| **R3** Godot 4, native-capable with web export | 4 | 3 | 3 | 4 | 4 | 4 | 5 | 3 | 3 | 4 | 4 | 3 | **73.2** |
| **R4** Canvas2D + original browser runtime | 4 | 3 | 3 | 3 | 5 | 3 | 3 | 3 | 3 | 4 | 4 | 3 | **69.0** |

- **R1:** TypeScript/Vite, Phaser 4 scenes/input/sound/render, domain sim, IndexedDB/static CDN. Engine conveniences move the slice forward; custom physics still needs tests.
- **R2:** TypeScript/Vite, PixiJS v8/WebGL, custom input/loop/CCD, Web Audio/IndexedDB. Highest control for dense rendering, more glue and profiling work. Not a combined Phaser/Pixi stack.
- **R3:** Godot 4/GDScript and built-in 2D nodes/audio/input, Compatibility WebGL 2 web export, native release optional. Great authoring/native branch if the web build passes.
- **R4:** TypeScript/Vite, Canvas2D, requestAnimationFrame, Pointer Events, Web Audio, IndexedDB. Small dependencies, largest platform code ownership. Viable at lower effect density.

Full responsibilities, lock-in, cost and migration thresholds are in the [Prism Relay architecture](../plans/prism-relay/architecture.md).

## Implementation strategy comparison

| ID / alternative | T | D | X | P | C | M | S | U | K | V | N | I | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **S1** One title, original niche + two small proofs + end-to-end slice | 5 | 5 | 5 | 4 | 5 | 5 | 4 | 4 | 5 | 4 | 5 | 5 | **94.6** |
| **S2** One title, framework-first delivery after targeted adoption audit | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 5 | 3 | 4 | 4 | 4 | **77.4** |
| **S4** Native-first product, browser build as discovery channel (action only) | 4 | 3 | 3 | 5 | 3 | 4 | 4 | 3 | 3 | 4 | 4 | 3 | **71.4** |
| **S3** Adapt a demo/fork and change the genre rules in place | 3 | 3 | 2 | 3 | 3 | 2 | 3 | 4 | 2 | 3 | 3 | 2 | **54.4** |
| **S5** Start both titles on one new common engine | 2 | 1 | 1 | 3 | 1 | 2 | 3 | 2 | 1 | 2 | 2 | 1 | **33.8** |

S1 tests only outcome-changing risks before content work. S2 can be combined with S1 when a narrow dependency proof closes; no evidence supports adapting a supplied demo into either full game. S4 is an alternative for an explicit native-sales/controller objective, not a shortcut to web acceptance. S5 spends the budget making abstractions for incompatible loops before either audience or content cadence is known.

## Goal-specific rankings

| Goal | Nonzero weights | Product | Colon.io stack | Prism Relay stack |
|---|---|---|---|---|
| Fastest MVP | T 20%, D 45%, X 20%, U 5%, I 10% | R (86) > C (64) | C1 (84) > C2 (76) > C4 (64) > C3 (61) | R1 (96) > R2 (71) > R3 = R4 (64) |
| Lowest development cost | C 50%, D 20%, X 15%, I 15% | R (93) > C (60) | C1 (80) > C3 = C4 (70) > C2 (67) | R1 (97) > R2 (83) > R4 (80) > R3 (70) |
| Commercial potential | V 65%, N 25%, I 10% | R (82) > C (65) | C1 = C2 (67) > C3 = C4 (65) | R1 (82) > R2 (80) > R3 = R4 (78) |
| Technical potential | T 25%, P 25%, S 25%, M 15%, U 10% | R (85) > C (80) | C1 (93) > C2 = C4 (85) > C3 (69) | R2 (90) > R1 (87) > R3 (83) > R4 (65) |
| Lowest risk | K 45%, M 25%, T 15%, X 15% | R (83) > C (63) | C1 (88) > C2 (68) > C4 (63) > C3 (46) | R1 (83) > R2 (80) > R3 (68) > R4 (63) |
| Best balance | balance table | R (85) > C (68) | C1 (84) > C2 (74) > C4 (71) > C3 (63) | R1 (89) > R2 (81) > R3 (73) > R4 (69) |

### Sensitivity instead of false precision

- Raise Colon.io's commercial-rating prior from 3 to **5** only after repeat organizers and a measurable distribution channel: its commercial-profile score goes from 65 to 91, overtaking Prism Relay's 82. A web demo alone justifies neither assumption.
- Move to R2 if an apples-to-apples stress scene shows frame headroom improves materially and the custom-platform time really fits. Move to R3 if native launch and authoring tools matter more than web-only ease. Do not change engines to compensate for uncontrolled content scope.
- If a small C2 pilot passes all restart, deduplication and private-projection gates with materially less adapter work than C1, the time/simplicity ratings change. C4 becomes more attractive if per-room isolation is worth the explicit portability and pricing trade-off.
- If the goal is **lowest committed cost today**, pick neither MVP yet. One authorized risk test and one measured audience test are cheaper than a combined engine or a full implementation.
