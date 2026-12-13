# Riskon.io local v0.1 verification
Outcome: verify the local v0.1 build, both game modes and cold-load behavior.
Branch: feat/bilingual-static-build; delivery: local only; runners: Node, Vite, Chromium.

## Specs

- **S1.** Verify the final candidate with the applicable repository checks in both modes. Preserve existing live matches and keep publication and online play out of scope.

## Tasks

- [x] T1 | S1 | inline | Candidate built, Node 9/9, Chromium 27/27, cold probe 12/12, both previews verified. Evidence L3; no runtime commit.
- [x] T4 | S1 | inline | Isolated final rebuild matched the verified candidate byte for byte; all applicable checks passed. Evidence L9; no runtime commit.

## Log

### L1 — Original request

ok podes continuar con las siguientes tareas en iteracion infinita hasta terminar e ljuego pls?

### L3 — Local candidate verified

- Isolated Vite build passed, Node 9/9, Chromium 27/27, targeted diff check passed. Cold-load probe completed 12 samples: 3 requests, 34,415 bytes, median 898.30 ms; no performance threshold added.
- Candidate entry: index-DcaGIj11.js (SHA-256 DAAB268101D09945C8DD332EE7B8A0B7DF56502FA2EB364D3A2F3E078AF0E407). All four emitted assets on both loopback previews matched the checked build byte for byte. Only the seeded solo preview HTML adds the seed script.
- Kept the working solo preview at http://127.0.0.1:61188/. The older unseeded preview no longer answered; a second Vite preview was refused by the project lock. The existing static check server served a separate copy without bypassing the lock or changing the solo session. The unseeded preview at http://127.0.0.1:53823/ reached the first turn of shared-device play in fresh Chromium. No runtime source was changed or committed.

### L7 — Shared-device preview restored

The previous unseeded preview no longer answered. The local static check server served the same verified, unseeded candidate at http://127.0.0.1:51401/. HTTP 200, exact entry hash, and the first shared turn with three player cards were verified from fresh Chromium. The live solo preview was left alone.

### L9 — Local v0.1 closure audit passed

- Candidate identity: the final isolated Vite build produced the same five files, byte for byte, as the candidate in L3 and L7. Entry SHA-256: DAAB268101D09945C8DD332EE7B8A0B7DF56502FA2EB364D3A2F3E078AF0E407.
- Final checks: production build passed, Node tests 9/9, Chromium tests 27/27 (including shared handoff privacy and both solo openings), cold-load probe 12/12 (3 requests, 34,415 bytes; its median is a lab measurement, not a release gate), and git diff --check passed.
- No change to gameplay was made. Publication and online play remained out of scope.
