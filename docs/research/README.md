# Web game opportunities: research report and development plans

**28 November 2026 · Decision briefing for a small developer**

## Executive summary

**Prototype Prism Relay first if you want the fastest, lowest-commitment learning. Keep Colon.io in contention if there are already groups who will host repeat matches.** This distinction is about how to test demand, not which game is intrinsically better. Neither recommendation assumes approval to build.

| Proposal | Technically sensible first route | Prototype | MVP | Risk most likely to change the decision |
|---|---|---:|---:|---|
| **Colon.io** · Original multiplayer convoy strategy | DOM/SVG + authoritative TypeScript service and durable room state in PostgreSQL | 60–100 h / 3–5 wk | 250–410 h / 11–18 wk | Groups do not arrange a second match, or reconnect/version correctness becomes too costly. |
| **Prism Relay** · Solo ricochet/fusion/defense roguelite | Phaser 4 + small standalone TypeScript simulation, sprite sheets and static web deploy | 45–80 h / 2–4 wk | 185–310 h / 8–13 wk | The relay/fusion decision is not fun or legible under pressure, or selected devices miss load/frame budgets. |

Estimates assume one developer comfortable with TypeScript, 24 focused hours/week, one modest 2D art style and limited playtest cohorts. Durations are ranges, not commitments. At low pilot volumes, budget **USD 15–70/month** for multiplayer services vs. **USD 0–20/month** for a static solo build. Cash and operating estimates exclude labor, taxes and paid acquisition; [assumptions and calculation](research/game-opportunities.md#cost-model-and-what-it-omits).

## 1. What was investigated

- **64 lines → 62 unique URLs.** WhisperX and Remotion skills were duplicates; both short links resolved to unrelated self-hosted applications (Immich and Sure). The Forge collection title and counts were observed, but not its fragments or commercial rights.
- **57 public repositories:** compared official metadata, pinned trees, manifests/licenses and representative code, test listings, release information and issue/PR evidence. Five other destinations were checked as public pages/API/data catalogs.
- The [complete inventory](research/resource-inventory.md) assigns a stable ID to every unique entry and records platform, stack, purpose, maturity, rights, operating assumptions, risk and reuse. [Secondary sources](research/secondary-sources.md) covers the relevant outside alternatives. [Iteration and decision log](research/decisions-and-risks.md) records contradictions, rejected hypotheses and remaining gates.

The investigation used documentation, implementation text and examples—not executed third-party software. No game, deployment or model was run. Runtime budgets, commercial priors and proposed controls are not validations.

## 2. Technical findings and ecosystem

| Layer | Use when it earns its place | Do not infer |
|---|---|---|
| **Integrated game framework** | Phaser for browser 2D; Godot when editor/native platforms matter. | A framework supplies original rules, good content, guaranteed device performance, or a durable server. |
| **Reusable subsystems from the list** | PixiJS for the custom action route, pixelfx for selected effects, native UI plus optional D3/Anime.js, Tweakpane for tuning. | PixiJS supplies physics; Matter.js eliminates tunneling; Canvas matches WebGL shaders; 3D effects are needed to make a 2D game. |
| **Production tools** | Blender/art editor and an explicit asset ledger; FFmpeg for offline encodes; transcription only if needed. | A permissive wrapper clears its models, fonts, source footage, assets, or FFmpeg binary. |
| **Models and design references** | Study visual methods, build an original look, choose only cleared offline artifacts. | Action-conditioned video is authoritative collision/state. Matrix-Game v4 runs a distinct single-user neural render demo, not scalable game infrastructure. |

See the [subsystem map](research/technical-analysis.md) for input, renderers, physics/ECS, procedural content, enemy AI/pathfinding, visual/audio/UI, combat/progression, persistence, matchmaking/reconnect/fairness, QA, deployment and observability. Technical bottlenecks are documented with source links and targeted acceptance tests.

## 3. Product and architecture choices

- **Colon.io:** A forecast-driven route and cargo game, not a reproduction of its references. Test invite friction, understandable routes, turn resolution and repeat organizers. Node/WebSockets is the portable default; Colyseus is a reasonable room adapter if a targeted proof reduces work; boardgame.io needs a version/publishing review; Durable Objects trade infrastructure ownership for platform coupling. [Product/MVP](plans/colon-io/overview.md) · [Architectures and diagram](plans/colon-io/architecture.md) · [Eight delivery stages](plans/colon-io/roadmap.md).
- **Prism Relay:** A solo action run where the relay changes returning shots, fusions and room decisions. Test readable projectile behavior before scaling content. Phaser is the integrated path; Pixi plus custom loop buys render control; Godot is sensible if native authoring/distribution matters; Canvas2D is a lower-density fallback architecture, not a feature-parity promise. [Product/MVP](plans/prism-relay/overview.md) · [Architectures and diagram](plans/prism-relay/architecture.md) · [Eight delivery stages](plans/prism-relay/roadmap.md).

[Commercial comparisons, original game loops and expansion paths](research/game-opportunities.md) take inspiration from Colonist, Isaac Repentance, BALL x PIT, Enter the Gungeon and Dungeon of the Endless. Their storefronts and feature sets are evidence of products, not evidence of demand for these concepts.

## 4. Rankings, trade-offs and sensitivity

- **Fastest MVP, lowest cost and lowest risk without a pre-existing audience:** Prism Relay. Its offline single-player path avoids room operations and queue liquidity. It still requires frame budgets and an original visual hook.
- **Commercial potential:** Prism Relay has the easier self-contained discovery demo. Colon.io moves ahead under a repeat-host/channel scenario, not merely because an incumbent sells memberships.
- **Best balance:** Proposed stacks C1 (native board + authoritative Node) and R1 (Phaser + standalone simulation). PixiJS/custom (R2) gains technical-control/headroom upside at a development-time cost. Fit, rights, supported devices and technical gates override a score.

[Weighted comparison and goal-specific rankings](research/comparison-matrix.md) compares both products, eight stacks and five delivery strategies with explicit weights. The [weighted resource matrix](research/resource-matrix.md) ranks fit for all 62 listed resources. Scores are expert priors, not measured performance or precision.

## 5. Decisions deferred on purpose

1. **Browser proof and hit correctness (Prism Relay):** one seed-based stress room, comparably profiled, with capped effects, real devices, verified fast-shot hits and save/focus behavior. Defer touch parity if it does not pass.
2. **Match authority and return play (Colon.io):** one 2–4-seat scenario, test stale/duplicate actions and a post-commit crash/rejoin; follow with groups who can invite each other. Do not open a ranked queue first.
3. **Rights and scope for either:** collect per-artifact terms, check both working names before public use, verify all platform terms at launch. Keep restricted models and assets out until cleared. No need to block a conventional implementation on Forge or GPU research.

**Next step, once authorized:** choose *one* project risk plus its smallest cohort experiment. For a solo path, validate one room, one relay and one fusion. For groups, validate one board, one invite and one durable reconnect. Only then commit to a vertical slice or choose the other project.
