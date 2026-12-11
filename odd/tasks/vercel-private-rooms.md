# Private rooms in one Vercel Hobby project
Outcome: deploy the existing Vite frontend and the private-room API from one repository, with Upstash Redis for shared ephemeral state.
Branch: `codex/vercel-private-rooms` from `8c45512`; delivery: `ask-on-risk`, local only; forecast ~1,300 authored lines. Runners: Node, Vite, Playwright.

## Specs

- S1 — “mantené Vite”. Keep Vite, the existing game and the credential-free local/offline flows. No framework migration.
- S2 — “adaptá el multijugador privado con Vercel Functions y Upstash Redis gratis”. Use a same-origin Node-based Vercel Function and the Upstash Redis REST API; prove two independent handlers can share a room and commit no more than one same-revision mutation. Retain invitation-only access, reconnect, and expiry. Use only capabilities available on the free storage tier.
- S3 — “Dejalo listo para desplegar en un solo proyecto de Vercel Hobby”. Provide the Vite build, `/online` rewrite, Function entry point, and a documented production setup with no other site or server deployment. Verify the clean tracked candidate locally; provisioning, production deployment, DNS and live service smoke are not authorized.
- S4 — “cuidando la seguridad y la privacidad.” Preserve server authority, existing cookie/Origin/CSRF/response protections, private projections, bounded room lifetimes and sizes, and race-safe admission; keep secrets out of builds, encrypt authoritative Redis snapshots and fail closed when authorization, storage or configuration cannot be established. See [the implementation contract](../../docs/vercel-private-rooms.md).

## Tasks

- [ ] T1 · S1, S2, S4 · delegated direct (disjoint engine checkpoint and tests against frozen interface) · checkpoint/restore authoritative match · started · Risk: item 2 (private state); item 3 (shared engine)
- [ ] T2 · S1, S2, S4 · delegated direct (parallel independent protocol extraction and local parity test) · shared HTTP room protocol and in-memory adapter · started · Risk: item 2 (authorization); item 3 (existing API); item 4 (ordering)
- [ ] T3 · S2, S4 · inline after contract freeze · encrypted per-room Redis state, expiry, rate/cap and atomic compare-and-commit · started · Risk: item 2 (credentials); item 4 (distributed writes)
- [ ] T4 · S1–S4 · inline · Vercel entry point, Vite routing, fail-closed config, deployment instructions · started · Risk: item 2 (secrets); item 5 (deployment)
- [ ] T5 · S1–S4 · independent high-risk verification and long suites, then inline evidence/handoff · pending

## Log

- L1 — Dale, mantené Vite y adaptá el multijugador privado con Vercel Functions y Upstash Redis gratis. Dejalo listo para desplegar en un solo proyecto de Vercel Hobby, cuidando la seguridad y la privacidad.
- L2 — `8c45512` was verified as the starting point; unrelated dirty files are out of scope, and tracked source has no import of the pending animation dependencies. The existing engine's player array is used in rule closures, so restore must preserve that alias. The prior online mode's public snapshot cannot restore a match. RDD is off by global preference (`disabled/unmanaged`). Vercel and Upstash API/setup documents were checked; no service or credential was accessed. No installed Redis server/WSL was found on the Windows PATH.
- L3 — Focused checkpoints and shared HTTP tests observed RED on the missing restore export and HTTP module. Redis tests observed RED before the new REST module. Combined Node checks passed 21/21 against the local REST fixture, including restart between requests, same-revision races, invite consumption, TTL, encrypted snapshots and fail-closed storage. These do not establish live Redis/Vercel proof.
