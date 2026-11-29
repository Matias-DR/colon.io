# Colon.io architecture — authoritative commands, ordinary web UI

**Recommendation: C1** — TypeScript/Vite, DOM/SVG, Node LTS with Fastify + WebSocket adapter, Zod for wire validation and PostgreSQL via a small storage adapter. Use plain JSON snapshots initially; no tick loop, distributed queue, ECS or generalized event sourcing.

```mermaid
flowchart LR
  P["Players: DOM and SVG"] -->|"HTTPS create / join"| A["Node: session and lobby"]
  P -->|"WSS command and reconnect"| G["Room application service"]
  A --> G
  G --> D["Pure rule reducer and view projection"]
  G -->|"Atomic receipt and snapshot"| DB["PostgreSQL"]
  G -->|"ACK and per-seat snapshot after commit"| P
  G --> M["Redacted logs and health metrics"]
```

The browser draws the last accepted snapshot. The app decides the acting seat, validates the command, persists the resulting version and only then replies. An invite proves knowledge of a room link, not ownership of someone else's seat.

## Domain and persistence

| Element | Minimum contract |
|---|---|
| `Match` / `Board` | Match ID; ruleset/content/protocol versions; seeded board, six-round schedule and status. Directed/undirected edge convention is explicit; capacities and tide changes validate at setup. |
| `Seat` / `Session` | Guest seat bound to server-issued session, no client-supplied authority. Separate lobby invites from opaque session credentials; expiry and rotation policies. |
| `Turn` / `Deadline` | Active seat, round, action budget, server deadline, monotonic gameplay version; presence has a separate lifecycle, not a turn edit. |
| `Cargo` / `PublicContract` | Bounded quantities and edge/port references. No invalid routes, overspend, negative stock, duplicated scoring or new rules caused by animation callbacks. |
| `Command` / `Receipt` | Explicit union of validated types and action ID plus expected gameplay version. Durable unique key `(match, seat, actionId)`; match the original payload before treating a retry as identical. |
| `Snapshot` / `AudienceView` | Server persists authoritative state and schema version. Client DTO is an allowlist of fields; no credentials, RNG secret or reusable internal state in broadcasts/logs. |

Use guest session cookies with HTTPS, same-origin route and explicit WebSocket origin checks where feasible. On each action, derive seat from session, check ownership/rules and serialize that room's updates with a row lock or equivalent optimistic compare-and-set. Committing an accepted outcome atomically with its receipt gives **at-most-one state effect** for that scoped ID, not exactly-once network delivery. Timer expiry enters the same version-checked command path; a server restart reconstructs deadlines from durable time. A reconnecting client fetches current state, resolves pending known receipts, and resubmits only an uncommitted still-valid action using the same ID. Do not replay unrelated queued inputs after a long disconnect.

Use a short grace period with visible countdown and a documented automatic pass; pause is not a guarantee. Keep active rooms and restoration under a stated retention policy. Trim replay history operationally only once its support/diagnosis needs and receipt TTL are known. Start with one Node process and one DB. If measurements justify more workers, add room ownership and fanout rather than trusting a second in-memory copy. PostgreSQL remains canonical.

## Architecture routes and trade-offs

| Route and complete stack | Reuse vs. original | Integration, maintenance, cost and scale |
|---|---|---|
| **C1 — native web + Node**: TS/Vite, HTML/SVG, Fastify WSS, Zod/pg/Postgres, Vitest/fast-check, Playwright, static CDN | HTML/DOM; optional Anime.js/D3/Tweakpane. Build rules, lobby, command receipts and reconnect flows. | Moderate implementation and minimal lock-in. One service + DB recurring; observe actual WS concurrency and DB latency. Snapshots are portable; scale room execution later. |
| **C2 — room framework**: TS/Vite/SVG, Colyseus Node, Schema/TypeScript SDK, Postgres adapter, same tests/CDN | Reuse room join, state patches, framework reconnect and StateView; build original reducer, projections, persistence/rehydration and idempotency. | Faster scaffolding if invariants fit. Adds schema/client protocol coupling and possible presence component/Redis at scale; self-host portable or pay hosted vendor. [Reconnect docs](https://docs.colyseus.io/room/reconnection) do not prove cold restart. |
| **C3 — adapt boardgame.io components**: TS/Vite (plain UI or React/SVG), Node/Socket.IO, boardgame.io, audited Postgres adapter, browser tests | Reuse turn/move/phase, local hot-seat, filtered views and lobby APIs; still create game, UI, storage, invite UX and production hardening. | Lowest sketch setup, uncertain production adoption. Publishing issue and old changelog require a pinned dependency/release audit. If you own a fork, assume operational maintenance. [Project and release setup](https://github.com/boardgameio/boardgame.io/issues/1255). |
| **C4 — edge-oriented**: TS/Vite/SVG static site, Worker routing, Durable Object per match/SQLite, WebSocket Hibernation, browser and local provider tests | Reuse room routing/storage and websocket lifecycle primitive; original rules, snapshots, auth, schema and exports remain. | Per-room isolation and no bespoke WS fleet. Provider-specific state/migrations/pricing; export portable snapshots and test sleep/restore/region choice. [WebSockets/Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/). |

No credible complete project to fork was identified in the source set. A maintained board/turn framework is a subsystem choice, not acquisition of original mechanics. Video and 3D stacks increase cost without solving the product. Reconsider a native wrapper only if installation/distribution becomes measurably valuable; standard web invitation flow is the initial advantage.

## Proposed repository map

```text
apps/
  web/                # document fragments, board SVG, input, lobby, UI tests
  server/             # HTTP/WS, room service, session, operational adapters
packages/
  rules/              # state, commands, reducer, legal moves, view projection
  protocol/           # versioned wire schemas, no session secrets
  content/            # original maps and contracts, JSON validation
db/                   # migrations and isolated test fixtures
tests/e2e/            # named multi-browser and restart scenarios
ops/                  # rollout/rollback, health, backup and restore notes
```

Dependency direction: UI/server may depend on rules/protocol; rules may not import network/DB/rendering. DTO validation and policy checks at the transport adapter never replace reducer rules. Keep production SQL changes out of the first test-only spike.

## Verification and deployment

- **Rules:** deterministic seed tests, property checks for legal moves, cargo conservation, deadlines, bounded totals and terminal invariants. No scoring/UI proof based merely on a screenshot.
- **Contracts:** four Playwright contexts for joining, seating, stale/duplicate command and reload. In a temporary DB, crash after commit before ACK and reconnect to a fresh process; compare durable version, state and request receipt. Exercise competing turn timer and last-moment action. A second room must never receive a first-room broadcast. Verify unauthenticated/malformed messages, permission boundaries, redaction and no hidden data in outputs.
- **Performance target, not a result:** initial board assets ≤1.5 MiB compressed, interaction usable across desktop Chrome/Firefox/Safari and actual iOS/Android touch devices; p95 accepted command-to-ACK ≤500 ms under 150 ms shaped RTT at 25 full simultaneous rooms (pilot target). Measure log/DB cost and payloads, no scaling claim until measured.
- **Deploy:** static build + paid always-on web service and managed Postgres, single region/location near cohort. Staging uses distinct identities/DB. Migrate backwards-compatibly, drain WS before restart where practical, cleanly reload and rejoin. Test backup recovery and rollback before public exposure. See [Render WebSockets](https://render.com/docs/websocket). Alert on DB errors, reconnect spikes and matches without progression; redact tokens and avoid player text logging.
