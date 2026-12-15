# Replace custom action notifications with shadcn Sonner
Branch: `codex/shadcn-sonner` from `e1bd9d9` · ask-on-risk · one migration (~240 authored changed lines).
Checks: Node, Playwright, Vite web/offline and local production fixture.

## Specs

- S1. “ok, borremos por completo esa implementacion propia y reemplazémosla por toast de shadcn” — Remove the previous notification renderer, hosts and styles, and use shadcn Sonner for the same errors (including “la sala se cerró o cqaducó”). Check browser behavior across its callers and absence of obsolete code.

## Tasks

- [x] T1 · S1 · inline, verified RED → GREEN · Single shared notification migration, no independent writers. Risk: item 5 (Sonner dependency), item 3 (shared UI). Commit: `6042b6b`.

## Log

- L1. ok, borremos por completo esa implementacion propia y reemplazémosla por toast de shadcn
- L2. continue
- L3. Read-only mapping delegated across board entry points, tests and dialog lifecycle. Track local-only dependency setup and isolated build verification that cannot be recovered from the diff. npm has cached metadata only; the local pnpm store contains Sonner 2.0.7. RDD disabled globally. Rollback boundary: this one migration with its tests and docs.
- L4. RED: `node --test --test-name-pattern="join requires|save failures stay|a real local trade" scripts/private-room-browser.test.mjs scripts/atlas-browser.test.cjs scripts/coast-browser.test.cjs` failed all three cases waiting for Sonner on the previous build. Restored eight hash-checked package files locally from pnpm; npm generated the standard lock entry offline.
- L5. GREEN: web and offline builds, five focused cases, 95 Node, 66 browser, nine private-room and one local production-browser test passed. Production build used an isolated output and the production fixture also passed a parent spot check. No CLI input or command changed. No obsolete selectors or imports remain.
- L6. Independent S1 verdict: PASS. Two verifier setup attempts missed the localized online route. Parent ran the independent invitation probe with a pathname matcher and a separate real server-clock expiry probe with the repository argument supplied. Both passed: one Spanish toast, 320 px fit, no click interception or replay on reconnect. No hosted checks or publication.
- L7. `6042b6b`: 296 authored changed lines excluding the generated lockfile (299 with log closure). RDD disabled/unmanaged. Temporary test directories removed. No remaining local steps.
