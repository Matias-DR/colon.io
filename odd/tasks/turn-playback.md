# Riskon.io turn playback
Outcome: Make resolved turns legible on the actual estuary, in solo and shared-device play.
Branch: `feat/bilingual-static-build` from `52c8569`; local only (ask-on-risk if publication is requested); Node, Vite, isolated Chromium. Forecast: ~450–550 authored lines including regression coverage.

## Specs

- S1. «entre turnos una vez cada jugador decide sus acciones no se ve graficamente que es lo que sucede»
- S2. «en base a las herramientas ofrecidas, planeá, desarrollá e implementá animacinoes que representen los hechos entre cada turnos tal como el risk o el colonist, que se ve graficamente qué es lo que va sucediendo»

## Tasks

- [x] T1 | S1 | Inline: reproduce both jumps on the inherited board without using a live match | `52c8569`; zero running map animations after recruit, both modes.
- [x] T2 | S1–S2 | Inline: animate resolved cargo, recruits, contests and tide on the existing map, with automatic rivals in order | browser RED 3/3 → GREEN 3/3; observer RED 2/2 → GREEN 2/2; `0c4eecc`.
- [x] T3 | S2 | Inline and independent verification of timing and privacy | Node 9/9; Vite passed; browser 17/17, focused final 4/4; independent S1–S2 met; `0c4eecc`.
- [x] T4 | S1–S2 | Inline: verify the separate preview and record the handoff | http://127.0.0.1:60168/; this documentation commit; human pace check remains pending.

## Log

### L1 — Original request

entre turnos una vez cada jugador decide sus acciones no se ve graficamente que es lo que sucede; en base a las herramientas ofrecidas, planeá, desarrollá e implementá animacinoes que representen los hechos entre cada turnos tal como el risk o el colonist, que se ve graficamente qué es lo que va sucediendo

### L2 — Baseline and plan (2026-11-30)

- Independently reproduced the report from a local scratch Vite build: recruit immediately changed the shared board to Seat A and the solo board to round 2 Seat C; each showed text but zero running animations on the estuary. The active user tab was not accessed. RDD remains disabled/unmanaged.
- No product fork: animate the resolved public receipt with the corresponding before/after public snapshots; never animate speculative or pending commitments. Use the existing geometry and rules, with one presentation queue and one dock. The shared flow and automated rivals use the same player. Skip and reduced motion arrive at the exact settled state without running moves again.

### L3 — Implementation and focused proof (2026-11-30)

- Chromium RED 3/3: the earlier map had no moving cargo, tide or contest layer; the solo sequence had no observable event. Node RED 2/2: no observation of resolved bot turns or tide rolls. GREEN 3/3 and 2/2 respectively after wiring the single timeline.
- Public receipts with before/after snapshots drive SVG-positioned cargo/crossing effects, base reinforcements and tide ripples. A started detour stops halfway and a later delivery starts there. No bot policy or engine change. Private commitment screens never emit events. Reduced motion and Skip settle without repeating actions; an already-running effect survives translation.
- Risk: item 4 (async UI sequencing); also preserve temporary privacy during shared handoffs. Schedule one read-only verifier after the implementation checks.

### L4 — Full checks (2026-11-30)

- Exact npm commands ran in a separate branded snapshot with its own build and major runtime temporary directories: npm test 9/9; npm run build passed; npm run test:browser 17/17. Existing reduced-motion paths completed 12 turns in both modes, and the normal-motion shared path withheld the final winner until the last action settled. Engine and Vite config match 52c8569.
- Desktop actions, touch-sized 360×640 cargo travel and tide effects, distinct contest bids only after reveal, in-flight EN/ES translation without restarting the animation, Skip without a stale completion, and changing reduced motion while active were checked. Separate screenshots of the detour, tide closure, and reinforcement were inspected.

### L5 — Independent verification and local commit (2026-11-30)

- Independent isolated Chromium confirmed S1/S2: baseline had zero map animation, detour cargo moved 81.3 px in mobile playback, skip did not affect an immediately subsequent tide, no contest effect or bid before reveal, and both rivals and intervening rolls were chronological. No page error or repository change.
- Added a deterministic race check: Skip and the next tide action run within the same DOM task, before the canceled animation's Promise callback runs. A scratch build with the identity guard removed failed; the intact build passed all four focused motion checks.
- `0c4eecc` is the single sequencing work unit (450 authored changed lines including tests and design). Existing branding hunks were excluded. Risk: item 4 (async UI sequencing); independent verification passed. RDD: disabled/unmanaged.

### L6 — Separate preview and handoff (2026-11-30)

- Archived `0c4eecc` without incoming branding; npm test passed 9/9, npm run build passed, and npm run test:browser passed 17/17, including the deterministic skip race probe.
- The retained branded snapshot at http://127.0.0.1:60168/ opened at 1334×595 and 360×640 with the map already visible. HTML, JS and CSS returned 200. Shared desktop and Spanish solo/mobile each showed real reinforcement motion before Skip cleanly advanced the board. The prior preview and the user's tab were not contacted or changed.
- Incoming non-feature naming/doc edits remain out of the commits. Test scratch stayed outside the repository; no recursive cleanup was attempted after the terminal previously blocked it. Live player feedback on pace remains pending. No remotes or push.
