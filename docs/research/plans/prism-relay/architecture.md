# Prism Relay architecture — Phaser presentation, testable gameplay

**Recommendation: R1** — TypeScript/Vite + Phaser 4 (official 4.2.1 observed; pin a tested release), sprite atlases, engine audio or small Web Audio adapter, HTML menus/HUD, IndexedDB checkpoints and static hosting. Independently test the simulation and keep persistence and rendering out of it.

```mermaid
flowchart LR
  I["Keyboard and pointer"] --> F["Input intent per sim tick"]
  R["Authored data and run seed"] --> S["Fixed-step TypeScript simulation"]
  F --> S
  S -->|"Read model and visual events"| P["Phaser scenes, audio and HTML HUD"]
  S -->|"Checkpoint after room resolution"| D["Versioned IndexedDB save"]
  D -->|"Validated restore"| S
  S --> T["Seed and trace test harness"]
```

Asset pipeline is offline. The runtime receives originals and a small set of exported, attributed effects; it does not install prompt frameworks, video editors or AI weights. Phaser can be replaced independently of rules but is still a real rendering/input investment.

## Domain and execution model

| Element | Minimum contract |
|---|---|
| `Run` / `RoomGraph` / `RoomTemplate` | Seed, rules/content versions and separate deterministic random streams for generation, drops and combat if needed. Author template constraints and boss reachability; presentation has independent randomness. |
| `Relay` / `Stage` / `Wave` | Position, charge, vulnerability and phase; explicitly allowed state transitions. Checkpoint only at a safe room boundary, not during hit processing. |
| `Actor` / `EnemyBehavior` | Integer IDs, pose, body shape and finite states; telegraph before attack. Predictable lane and spawn rules. No required navigation mesh. |
| `Projectile` / `Collider` / `Hit` | Position, velocity, lifetime, bounce/pierce budget and source; distinguish wall and damage contact. Resolve nodes by time of impact with deterministic ties; prevent repeat hits from zero-distance recontacts. |
| `Family` / `FusionRecipe` / `Reward` | Pair identity is canonical; data validator rejects duplicates/unknown effects. Apply mutations in one well-defined order. Each fusion has a documented gameplay reason and UI preview. |
| `Checkpoint` / `Profile` | Versioned JSON-safe data and schema; old/corrupt/absent save has a recovery policy. Store tutorial/offer/unlock progress separately from ephemeral visuals. |

Use a fixed simulation step of 1/60 s to start. Sample input intentions per tick; the render loop interpolates and may discard excess catch-up after a stall to remain responsive. Apply steering/AI → sweep projectiles against candidate colliders → resolve combat and rewards → emit immutable view/events. Start with simple rectangle/circle geometry; use swept time-of-impact and limited residual motion on reflection, rather than a second full rigid-body simulation. Introduce spatial buckets only if profiling shows value. Deterministic acceptance is scoped to identical seed, content version and input trace under supported runtime tests; bit-identical floating-point behavior on every browser is not promised. If network play later requires stronger determinism, revisit numeric representation intentionally.

Use deterministic data for locked gameplay; keep particle effects, trails and camera shake nonauthoritative and budgeted. A graphics fallback should degrade decoration, never hit warnings or control affordances. Device loss or unavailable WebGL must yield a recoverable message/alternate link when not supported. A hung/frozen tab is not a supported mode.

## Architecture routes and trade-offs

| Route and complete stack | Reuse vs. original | Integration, maintenance, cost and scale |
|---|---|---|
| **R1 — web game framework**: TypeScript/Vite, Phaser 4/WebGL, own fixed sim, DOM menus, IndexedDB, Vitest/Playwright, static CDN | Reuse framework loader/scenes/tweens/camera/input/sound; pixelfx sheets and optionally Blender. Original collision/combat/rooms/synergy. | Fastest route to vertical slice. Canvas is deprecated in Phaser 4 even when available; verify feature subset. Renderer coupling remains in one adapter. No always-on host. [Release and rendering docs](https://github.com/phaserjs/phaser/releases/tag/v4.2.1). |
| **R2 — separation/control**: TS/Vite, PixiJS v8/WebGL, Pointer Events + keyboard, Web Audio/Tone optional, IndexedDB, same tests/CDN | Reuse renderer, atlases, asset tracker and sprites; own game loop, input normalization, audio/scene transition glue and CCD. Matter for select bodies only, not general projectile ownership. | More integration time; inspect headroom under identical workload. Pixi fallback is incomplete, and WebGPU isn't required. Low service lock-in; more code to maintain. [Pixi Application](https://pixijs.download/v8.23.0/docs/app.html). |
| **R3 — multiplatform engine**: Godot 4/GDScript, Compatibility renderer, Web export (single thread first), Godot scenes and 2D nodes, browser smoke tests + native build | Reuse editor/animation/navigation/audio and native export pipeline; rebuild core in GDScript and test lossless equivalents. Design asset contracts around engine-independent files where possible. | Useful if external editor/native builds/controller are decisive. WebAssembly weight, WebGL 2 and browser-specific behavior require download/performance gate. Project scenes/scripts are vendor-format coupling; no network requirement. [Godot Web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html). |
| **R4 — browser primitives**: TS/Vite, Canvas2D, requestAnimationFrame, DOM input/menus, Web Audio/IndexedDB and static CDN | Original scene/loading/batching support, adapter and simulation. Reuse pixelfx sheets/standalone animation only. | Light dependency stack and broad simple-render path, but most glue owned. Large alpha/effect density could exceed CPU budgets; viability depends on deliberate visual simplification. |

**Pivot rule:** R2 must show a material win against an identical seed/art/stress scene before switching. R3 wins when authoring productivity/native sales justify its web gates; a desktop wrapper without a native engine swap is also possible, but profile it and price signing/distribution separately. A complete demo fork was not found among the supplied resources. A named scene system or map importer is substitutable; fusion/readability and the core new game are not.

## Proposed repository map

```text
src/
  sim/                # fixed step, collision, combat, rooms, advancement
  model/              # domain/data schemas and seeded random streams
  content/            # room templates, tunes, enemies, recipes
  platform/           # input, scheduler, saves, audio, diagnostics
  presentation/       # Phaser scenes and event adapter; HTML settings
assets/               # original inputs, atlases, sources and rights ledger
tests/
  sim/                # unit/property traces and procedural invariants
  browser/            # menu/controls/save-recovery and representative captures
tools/                # offline validation and atlas export notes
```

Dependency direction: platform adapters and presentation may consume sim types and commands; sim does not import Phaser, DOM, IndexedDB or audio. Use a single workspace rather than a two-game monorepo unless real common packages emerge later.

## Verification and deployment

- **Rule checks:** replay the same input trace with varying render cadence; compare expected critical state/checkpoint. Validate candidate-route connectivity across many seeds; pin every fusion recipe and event ordering. Design high-speed/thin-wall and overlapping-hit regression tests, including corner reflections and bounded bounce iterations.
- **Device proof:** seed-defined stress run (starting budget: 200 shots, 50 enemies, separately capped effects) for at least ten minutes. Targets: simulation p95 ≤4 ms on a representative low/mid desktop, total frame time p95 ≤20 ms there; mobile pilot low-effects target p95 ≤34 ms if touch gameplay is pursued. Profiles must identify whether sim, rendering, garbage collection or assets consume the budget. Numbers are gates, not measurements. Real Safari/iOS is not replaced by headless WebKit testing.
- **First load and saves:** compressed initial ≤3 MiB before later assets where practical; use a cold constrained connection test as part of acceptance, then tune. Test focus, context loss, explicit audio activation, schema migration and denial of browser storage; no PWA/offline-reload claim without an update/cache test.
- **Release:** versioned static artifacts with content fingerprints and rollback; HTTPS, optional versioned diagnostics and user-opt-in feedback. Test direct-origin and [itch.io embedded HTML5](https://itch.io/docs/creators/html5) separately; storage origin and frame focus may differ. No player-services infrastructure is needed for the baseline build.
