# Human multiplayer only
Branch codex/multiplayer-only from cec0e5c; ask-on-risk, forecast ~3,000 lines predominantly deletions. Target: origin/main.
Node 24, Vite, Playwright. RDD disabled/unmanaged (global).

## Specs
S1. “saquemos de raiz el singleplayer y los bots” — remove both Coast and Estuary computer opponents, all entry points and solo-only tooling. Check retired paths, saves and builds.
S2. “solo multijugador este juego” — open the existing private-room lobby by default, start Coast with 2–4 people only. Preserve existing shared-device multiplayer (assumption: multiplayer includes human pass-and-play). Check room and shared games in browser and Node.

## Tasks
T1 [S1,S2] delegated (independent legacy surface), done 30c99bf: remove Estuary solo, preserve shared saves and play. Risk: item 1 (old solo save handling).
T2 [S1,S2] delegated (independent Coast match surface), done 34b7a4d: remove local Coast, keep network match and authoritative actions. Risk: item 3 (shared match UI).
T3 [S1,S2] inline, done c28f80d and d6942f4: integrate lobby, builds, tests and current docs; verify merged result. Risk: item 5 (build and preview).

## Log
L1. bueno ahora saquemos de raiz el singleplayer y los bots, solo multijugador este juego
L2. Two substantial independent game implementations require separate ownership. Parent owns routing, builds and integration. Retain history and multiplayer rules including mandatory turn expiry. No deletion of stored player data. Verify npm test, build, browser, room and simulated production checks.
L3. RED: Estuary accepted a v1 individual save and encoded a new one. Root rendered a map and /online linked back to local play (both 1 vs 0). GREEN: 17 focused engine/codec tests and four focused browser checks. The room API already rejects a single host; checked 409 and unchanged lobby with a fixed clock.
L4. Earlier checks found a removed end-screen assertion helper, missing toast mount, static fixture reloads without /online, premature pan assertion and an Atlas test reading the former storage key. Restored shared checks and migrated board tests to seat-specific server projections. The new slot leaves old data alone; shared v1 saves remain readable.
L5. Local production-mode build + simulated Vercel check passed 1/1. Differential vs cec0e5c: identical stdout/stderr/exit for shared save codec, two/four-seat openings and port validation. No hosted or remote work. Full integrated rerun pending. Temporary comparison/production outputs and log outside repository could not be removed by shell policy.
L6. npm run build exit 0, npm test 105/105, npm run test:browser 90/90 (Chromium, no skips). Independent verification pending.
L7. 2026-12-18: “subi todo a main pls”
L8. Independent verification passed S1 and S2: 16 engine and codec tests plus player-count and solo-save probes. With the subsequent Coast UI changes, the build, 106 Node tests, 92 browser checks and simulated production check passed. No hosted tests. RDD disabled/unmanaged throughout.
L9. The six code commits total 2,304 changed lines, including 1,701 deletions. The large retirement commits keep the entry points and their browser fixtures together. The discard projection (7076cb5) and trade options (b61954a) are separate. See docs/handoff.md for timing and display changes.
