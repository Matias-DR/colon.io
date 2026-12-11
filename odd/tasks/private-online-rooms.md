# Private online rooms for Amber Coast
Outcome: friends can create, join, and play an invitation-only Amber Coast match in separate browsers.
Branch: `codex/private-online-rooms` from `9780abd`; delivery: `ask-on-risk`, local only; forecast ~1,250 authored lines. Runners: Node, Vite, Playwright.

## Specs

- S1 — “analizá, diseñá e implementale sistema de multijugador online”. Analyze the current game, document the design, and demonstrate a playable online match in independent browsers. See [the design and interface](../../docs/private-online-rooms.md).
- S2 — “foco en la seguridad y la privacidad”. Demonstrate server authority over turns, randomness, and moves; redact private state across seats; reject unauthorized, invalid, and repeated mutations without side effects; limit data collection and retention.
- S3 — “por ahora solo salas privadas”. Demonstrate invite-only admission and reconnect with no public discovery. The MVP bounds are implementation assumptions, not new game rules.

## Tasks

- [x] T1 · S1–S2 · delegated direct (parallel, disjoint match adapter with its own fixture tests) · server match and seat projections · `825d676` · Risk: item 2 (move authorization and confidentiality)
- [x] T2 · S1–S3 · delegated direct (parallel, disjoint session/HTTP boundary tested against the fixed match interface) · private rooms and HTTP service · `c177de3` · Risk: item 2 (room admission and session security); item 4 (race-safe admission and revision check/apply)
- [x] T3 · S1–S3 · inline after contract freeze; separate browser surfaces · room lobby and Amber Coast integration · `c7cedd5` · Risk: item 2 (session handling); item 3 (shared local UI helpers); item 4 (poll/write ordering)
- [x] T4 · S1–S3 · independent verification of `c7cedd5` (named high-risk items) and handoff · local scope verified

## Log

- L1 — hola, por favor analizá, diseñá e implementale sistema de multijugador online; foco en la seguridad y la privacidad, por ahora solo salas privadas
- L2 — Read the handoff and current rules; mapped the current playable Amber Coast stack before designing the mode. The existing engine accepts 2–4 seats, resolves turn/phase legality itself, and exposes mutable raw state suitable only for a trusted process. Existing checkout changes are out of scope. RDD is off by global preference (`disabled/unmanaged`). No remote operation is authorized.
- L3 — Focused checks: observed missing modules for T1/T2 and the missing lobby on the pre-feature Vite build for T3. Additional RED checks caught null trade quantities, disclosure of all final private scores, cross-origin reads, permissive proxy Host, and a failed start dropping an invite. After corrections, the combined Node checks passed 13/13 and the production build plus isolated Chromium room tests passed 2/2 (including setup, a turn, disconnect/reload, and closure). The old local build used for comparison was captured before T3 from the same working tree, preserving user changes not in `9780abd`. Candidate authored delta for the three work units: 1,378 lines (1,322 additions, 56 deletions); units follow component boundaries so tests and rules ship together. No native review ran (global RDD off).
- L4 — Independent S1–S3 verdict: met locally. Isolated `npm test` passed 78/78, `npm run build -- --outDir <scratch-build>` succeeded, and `npm run test:browser` passed 50/50. The documented CLI launched on a separate loopback port. Nine independent boundary probes passed; additional checks confirmed idle and invitation expiry, a Secure host-only cookie under the configured HTTPS origin, and no change in the Spanish local opening or keyboard founding compared with the pre-feature build. Firefox verified the lobby at 360×640 after replacing its unsupported mobile emulation setting with a viewport. The public-origin test used a local raw HTTP request after Node fetch did not preserve the simulated Host header. No real TLS deployment, physical-device/soak test, or independent full match/trade replay ran; the focused checks proved complete server-side play and trade privacy, and the Chromium room test demonstrated two browser seats taking turns. Nothing was pushed or published.
