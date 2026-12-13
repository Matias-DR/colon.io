# Production comparison: keep Vite without a framework

**Vite stays.** Astro saved 392 transferred bytes (3.4%) without removing a request. The cold first-move measurements overlap, so neither build showed a clear speed advantage. Vite uses the existing HTML directly; Astro would add a page format and a framework build pipeline on top of the same Vite version.

## Current prototype — 5 December 2026

The production build still starts with three requests. With the board, playback, and history changes, it transfers **22,845 more bytes** and takes **264 ms longer** at the median paired first move than the rebuilt November Vite baseline. This compares different versions of the game, not build tools or individual libraries.

| Vite 8.4.0 build | Requests | Transferred bytes | Gzip body bytes | First move p50 | p90 |
|---|---:|---:|---:|---:|---:|
| November baseline (`a0ff4ab`) | 3 | 11,570 | 10,670 | 633.70 ms | 683.3 ms |
| Current board (`0206a59` plus local playback and help updates) | 3 | 34,415 | 33,515 | 888.05 ms | 943.5 ms |

Twelve alternating pairs used the same local Chromium, throttling, and cache settings as the [method below](#method-and-reproduction). The current build took longer in all 12 pairs. The updated probe accepts both start screens and confirms C has 5 strength and A is next; it skips the intentional animation hold on the current board. No production preview or match was replaced. These numbers are lab measurements, not a launch performance budget or evidence of device performance.

## Results — 29 November 2026

| Production build | Requests | Transferred bytes | Gzip body bytes | First accepted move p50 | p90 | Range |
|---|---:|---:|---:|---:|---:|---:|
| Vite 8.4.0, vanilla | 3 | 11,570 | 10,670 | 741.05 ms | 776.6 ms | 656.3–788.7 ms |
| Astro 7.4.13, static (Vite 8.4.0) | 3 | 11,178 | 10,278 | 724.10 ms | 804.9 ms | 432.4–836.3 ms |

Requests and byte counts were constant within each variant. The median paired gap was 8.4 ms in Astro's favor; Astro was faster in 7 of 12 pairs. This did not meet the pre-set practical threshold (at least a 25 ms median paired difference and the same winner in at least 10 of 12 pairs). Neither the request count nor the transfer savings reached the corresponding context thresholds (one request or 10%). These are local lab results, not device or field performance.

<details>
<summary>First accepted move for every measured pair (ms)</summary>

| Pair | Run order | Vite | Astro |
|---:|---|---:|---:|
| 1 | Vite → Astro | 665.3 | 836.3 |
| 2 | Astro → Vite | 776.6 | 764.4 |
| 3 | Vite → Astro | 749.8 | 777.7 |
| 4 | Astro → Vite | 693.0 | 723.2 |
| 5 | Vite → Astro | 732.3 | 608.8 |
| 6 | Astro → Vite | 763.7 | 432.4 |
| 7 | Vite → Astro | 788.7 | 804.9 |
| 8 | Astro → Vite | 755.1 | 738.0 |
| 9 | Vite → Astro | 707.9 | 691.9 |
| 10 | Astro → Vite | 658.8 | 654.2 |
| 11 | Vite → Astro | 656.3 | 676.7 |
| 12 | Astro → Vite | 769.5 | 725.0 |

</details>

## Method and reproduction

- **Inputs:** identical engine, app, translation catalog and CSS files (compared by SHA-256); same HTML, SVG and fonts. Vite used the [HTML build entry](https://vite.dev/guide/build). Astro was a single temporary static page with a frontmatter CSS import and a [processed script](https://docs.astro.build/en/guides/client-side-scripts/#script-processing), no islands, integrations, or server adapter. Only the entry wiring and each tool's normal output optimizations differed.
- **Environment:** Windows build 26300, Node 24.13.1, npm 11.19.0, Playwright Core 1.59.1 and headless Chromium 147.0.7727.15 at 1280 × 900. Same loopback HTTP server implementation and gzip for both builds; 100 ms emulated network latency, 1.6 Mbit/s down, 0.75 Mbit/s up, 4× CPU slowdown. One unreported warm-up per candidate, then 12 alternating pairs. Each navigation used a fresh browser context with HTTP cache disabled and service workers blocked.
- **Endpoint:** the same browser-side probe starts the match and immediately clicks **Recruit 2 strength**, without driver wait or thinking time in the measurement. It records time since navigation start only after C has 5 strength and the board advances to A. Request totals cover navigation through page load and are cross-checked against browser request events. Transferred bytes are the browser's Resource Timing `transferSize` (gzip plus reported headers), not packet capture; p90 uses the nearest-rank method.

Follow the [local build instructions](../README.md#play) and run `npm run measure:cold -- Vite=dist` with the [pinned Chromium](../README.md#verify) to resample the retained build. The runner also accepts a second static directory as `label=path`. The Astro experiment was isolated outside the checkout: its entry was the same `prototype/index.html` with the stylesheet moved into an Astro frontmatter import and the module script expressed as a local Astro script import. No Astro package, wrapper or build output is part of the project.

## Historical research: use only what fits the current prototype

The [inventory](research/research/resource-inventory.md), [subsystem analysis](research/research/technical-analysis.md) and [Colon.io stack proposal](research/plans/colon-io/architecture.md) informed the tool choices. They were documentary, not a load comparison. The [v0.1 paper rulebook](paper-rulebook-v0.1.md) still controls game behavior.

| Disposition | Tools and why |
|---|---|
| **Use from the technical analysis** | Plain DOM/SVG, a separate engine, repeatable replays, local Playwright/Chromium, and a static build. The current Node runner is sufficient; adding TypeScript, Vitest, or fast-check was not needed for this increment. |
| **Not now: numbered web tools** | R18 Tweakpane is useful only when the board needs adjustable tuning parameters. R41 Anime.js, R42 react-spring, R46 D3, R50 Lottie, R53 Tone.js and R57 pixelfx would add effects this board does not need. R43 PixiJS is a fallback only if SVG profiling demonstrates a problem. R16 three.quarks, R17 react-postprocessing, R44 p5.js, R45 Matter.js and R49 Three.js do not solve localization or static delivery. Phaser and Godot likewise add no value to this fixed board. |
| **Not now: creation and media** | The inventory's Creation and UI and Production media sections, including Blender, FFmpeg, WhisperX and Motion Canvas, solve asset or media workflows. Both candidates used the same existing board art, with no generated assets, video or audio. |
| **Not now: asset and model research** | Catalogs, reference art, and research models in Assets/references and Research models contributed no runtime code or third-party art; there is no need for a license or GPU experiment in this iteration. |
| **Not now: services and adjacent tools** | R01 Obscura is unnecessary because the same browser runs locally; R02 Rust tooling and the two unrelated short-link destinations (R04–R05) do not apply. Fastify, Colyseus, boardgame.io, Durable Objects, WebSockets and PostgreSQL are options for online rooms, not a shared-device prototype. |

No dependency from the numbered inventory was added for the November comparison. The prototype later added Anime.js for timed route travel and Lottie for the end-of-match seal.
