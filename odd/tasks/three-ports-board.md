# Three Ports: playable multiplayer board
Outcome: a complete three-player local match on a new board with real routes and destinations. Branch: `feat/bilingual-static-build`; delivery: ask-on-risk, local only; forecast: ~750 authored lines; runners: Node, Vite, Chromium.

## Specs

- S1 — “lo accionable, los caminos y el/los puntos de entrega” must affect play. Select a destination or a route on the board; verify that a usable crossing scores there immediately, while a dry trail requires two actions and keeps its original destination.
- S2 — “tiene que tener una version final para multijugador”. Start and finish a three-person match on one device. Each seat begins with one crossing. Each tide closes a different crossing; a closure changes access, not control. Test negotiation, contest, and dry recovery against seeded tide rolls. Online transport is not part of this work.
- S3 — “todo sobre el mapa jugable, sobre la mesa de juego, sobre el tablero de juego”. Read paths, endpoints, owners, and closures directly on the shared board. Destination selection highlights its approaches; motion and the public log identify the actual arrival. Preserve the classic board and existing saves; reload the new board and finish without duplicating a delivery.

## Tasks

- [x] T1 — S1–S3: immutable route and destination model, shared rules engine and versioned save compatibility; direct inline (one dependent unit; map inputs precede UI); `d44396a`.
- [x] T2 — S1–S3: route and port interaction, contextual playback, bilingual onboarding and public browser coverage; direct inline (depends on T1 contract); focused GREEN in working tree, commit isolation unavailable.
- [x] T3 — S1–S3: independent high-risk verification and a separate playable preview; all three specs met; regression `d3151ae`.

## Log

### L1 — Current request

> claro, lo que me esperaba, sos un chistoso jaja, modificaste el bg de la pagina, yo te hablo del mapa sobre el que se juega, lo accionable, los caminos y el/los puntos de entrega, etc, usá los skills que necesites para cumplir con el requerimiento previamente mencionado, todo sobre el mapa jugable, sobre la mesa de juego, sobre el tablero de juego

### L2 — Referenced request and baseline

> por favor quisiera que diseñes, mejores, amplies y con buenas practicas el mapa, tiene que tener una version final para multijugador; entre las diferentes skills instaladas a nivel global, quisiera que al menos tengas en cuenta las siguientes, pero tomá los skills que consideres:
>
>
>
>
>
> - [`build-procedural-hex-world`](https://github.com/clingsz/hexmap/tree/20b76b22faea2b6c9af4b5a2a46d59b30a0cd653/skills/build-procedural-hex-world), de Hexmap.
> - [`design-procedural-gen`](https://github.com/fcsouza/agent-skills/tree/a06a4d1201b5c6f9e718d6d37f0e7c53f863248a/plugins/game-dev/design/procedural-gen), de `fcsouza/agent-skills`.

Baseline `b2f0c7e` with pre-existing working-tree changes and an empty index. The existing preview on port 63128 is the classic board; leave it alone. Do not stage unrelated working-tree content. RDD is globally off.

### L3 — Map constraints

Playboard: three different destinations, each with one shared controlled crossing and one slower, tide-independent dry approach. All seats may take any approach from the Junction. All start with one crossing; each is closed at exactly one of the three tide levels. Draw the initial tide uniformly from the die so no specific seat always opens blocked. Preserve scoring, quote and contest rules, and match length. This is opening access parity, not a win-rate claim. The new board is a named local mode; old saves keep their original board.

### L4 — Rules evidence

Three focused model and codec tests failed on the original engine and passed with the new graph. Node passed 21/21. In an isolated pre-change/current comparison the classic engine refused the new crossing identically, played matching turns, and emitted identical full v1 save bytes; the current codec restored that save. `d44396a` contains only the rules, save boundary, tests, and board rules document. UI acceptance is pending T2. Risk: items 1 and 3 (saved-match replay and shared game interfaces).

### L5 — Playable UI evidence

The full-match browser regression first failed on the old production build because the new board did not exist. After wiring the board it caught overlapping Spanish controls at 320 px, then passed the three port arrivals, trail reload, and 12-turn finish. A dedicated pointer probe clicked the physical Lock Bridge and measured the moving token arriving at the selected port marker. The isolated Vite build and five focused browser checks passed. Exact feature-only hunks cannot be applied to the index without the existing working-tree changes in app, markup, translations, playback, and browser tests (`git apply --cached --check` refused all five); integration remains in the working tree rather than staging somebody else's work.

### L6 — Independent verification and playable preview

The independent verifier met S1–S3, built in separate scratch, and observed Chromium 42/42. The independent probe and parent spot check got exact v1 bytes on resume and verified new paid arrival, preserved ownership, and rejection of the wrong trail/destination without changing the saved record. Added the paid arrival regression in `d3151ae`, Node 22/22. The first independent probe had an incorrect relative import in scratch; its one corrected attempt passed. The live instance at http://127.0.0.1:51533/ served the same build and passed a Spanish mode launch, a Grain Market delivery, and persisted Lock Wharf trail cargo. Prior preview on port 63128 was not replaced. No online multiplayer, publication, or human balance certification. Risk: items 1 and 3.
