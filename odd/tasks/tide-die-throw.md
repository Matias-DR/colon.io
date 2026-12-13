# Tide die — manual launch and physical-looking throw
Outcome: let local human players launch the tide die, with an automatic fallback and a readable 3D landing.
Branch: feat/bilingual-static-build from 773976a; delivery: local only, ask-on-risk; runners: Node, Vite, Chromium. Forecast: about 350–450 authored lines including tests and notes.

## Specs

- **S1.** “se tiene que permitir al usuario tirar los dados, con un limite de tiempo hasta que se tiren solos” — make the action available to the current human seat in solo and shared-device play. Use an 8-second provisional window once the roll control is available. A manual click and the timeout compete for one roll, with no deadline on the following decision. Keep rival rolls automatic and preserve v0.1's no-roll first turn.
- **S2.** “no hay animacion de dado 3d, cosa que pedí, la animacion del dado debe ser un dado 3d que se tira y muetra el nro al terminar su movimiento, como un dado en la vida real” — show actual translation, 3D tumble, decreasing rebounds and a clear landed face/number. The engine's roll remains authoritative. Do not disclose the result before the landing. Preserve Skip, the localized record, and a stationary final result in reduced motion.

## Tasks

- [x] T1 | S1 | inline: one timer and a solo adapter seam | Commit 8bebaf2 (timer, adapter and Node tests); app integration verified in the working tree. Risk: item 4 (competing input and scheduled callback).
- [x] T2 | S2 | inline: one board effect, no new renderer | RED/GREEN and live desktop/mobile readback (L4–L5; no isolated UI commit).
- [x] T3 | S1–S2 | inline checks, then independent verification for item 4 | Node 12/12, Chromium 32/32, independent S1 and S2 met (L6).

## Log

### L1 — Original request

> se tiene que permitir al usuario tirar los dados, con un limite de tiempo hasta que se tiren solos; no hay animacion de dado 3d, cosa que pedí, la animacion del dado debe ser un dado 3d que se tira y muetra el nro al terminar su movimiento, como un dado en la vida real

### L2 — Reproduced on the prior live v0.1 preview

- In solo, round 2 reached the human's Recruit control directly; three tide rolls were already in the history and the human never got a roll button. Shared mode did have the button, but the prompt had no time limit.
- At 320 px with ordinary motion, sampled the old die at 0 and 250 ms: its rotation changed, but the stage displaced 0 px on both axes. Reduced motion showed the static result. The old cue spun in place, not a throw with a path or bounce.
- Keep the actual dirty working tree and older previews intact. Both states and deterministic tests begin from the current build, not from HEAD; no changes to delivery rules, random draws, map, hardware, or runtime dependencies.

### L3 — Timed human input self-verified

- The solo adapter reserves the human roll only when the UI opts in. The existing headless path, two rivals, and engine remain valid. An identity-bound timer starts only on the human Roll screen, keeps the original deadline through language changes, and is consumed by either a manual action or expiry. No deadline is attached to delivery, recruitment, or contest controls.
- RED: the old shared turn was still waiting at 8,000 ms and solo had already rolled for C. GREEN: shared rolls once at 8,000 ms across EN→ES, and solo's manual click/double-click at 7,999 ms wins without a second draw. Node 12/12 includes stale callbacks and cancelled tickets; Vite build passed.

### L4 — The die moves and rebounds; the numeral waits for the landing

- RED: the in-place build had the cube but no traveling stage. GREEN (7 focused Chromium checks): in every seeded face at 320 px, the cube moves horizontally, hits the surface and rebounds with decreasing height, and stops on the actual face without covering a route label at rest. The numeral is hidden through the throw and appears at rest. Reduced motion shows the static face and number; shared and solo Skip preserve the roll.
- The CSS uses separate horizontal travel, vertical bounce, and 3D rotation. The draw is still made by the v0.1 engine. No package was added; the draw result doesn't drive timing before it becomes visible.

### L5 — Candidate self-check and verification handoff

- Isolated candidate: http://127.0.0.1:51295/, entry `index-kIux5PVh.js`, SHA-256 `fb27a4548abdfafc02f67d06e95f8e5322f77ea7cfc1c2bac9b81b535f72f0e8`. Vite build passed; Node 12/12 and full Chromium 31/31.
- The first full browser run exposed an unrequested solo dock change: the roll replaced the last action receipt. Corrected the UI so solo retains that receipt after playback while the die and history still show the roll. All three original delivery/defense assertions passed unchanged on retest.
- Live Spanish Chromium at 360×640 and 1334×595 sampled the moving cube through the end. The numeral appeared only after over 40 horizontal pixels of travel and multiple height changes. Every served file matched the candidate build. A real-time WebM of the phone viewport was captured.
- Independent check is required for item 4: a click and the timeout must not complete the same roll twice. Review uses 773976a for repository scope and the retained in-place build for the actual pre-change UI, not HEAD's older client.

### L6 — Independent check passed and regression coverage retained

- S1 met: independent fresh Chromium saw no 8-second timer during prior playback. Solo had no human roll at 7,999 ms, one at 8,000 ms, and no extra roll after another deadline. Parent ran the same probe and observed PASS. The verifier's initial frozen-clock setup stalled playback; one corrected attempt using the public Skip passed.
- S2 met: independent seeded face 5 traveled 66.24 px with a 3D tumble at 320 px; the prior build stayed at 0 px. Numeral opacity stayed zero at 96% of the throw and became one at rest. The reduced-motion projection showed the stationary five. The visual recording was compared in-flight and at rest.
- Added the verifier's solo timeout to the browser suite (old build RED, candidate GREEN). Final: Vite, Node 12/12, Chromium 32/32, live preview HTTP/byte identity and `git diff --check` all passed. Verifier scratch was removed. RDD remains user-disabled/unmanaged.
- Work-unit commit `8bebaf2` contains the one-shot deadline, opt-in solo adapter and their tests. The UI, animation and browser tests still depend on earlier dirty UI files absent from HEAD, so they were verified together without staging unrelated work. Nothing was pushed or published.
