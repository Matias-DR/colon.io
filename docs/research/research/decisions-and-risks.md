# Evidence, decisions and remaining gates

**Status on 28 November 2026:** documentary investigation complete for the available public corpus. Source/config and representative tests were inspected where relevant. No games, model weights, third-party scripts or dependencies were executed; no original repository was modified. Working performance, security, licensing clearance, and demand remain unverified.

## Iteration log

| Pass | Evidence and reconciliation | Effect on recommendations |
|---|---|---|
| 1. Discovery and classification | Reconciled 64 pasted lines to 62 IDs; removed escaping, retained input identities, deduplicated two repos; [R04/R05](resource-inventory.md#input-reconciliations) resolved to Immich and Sure via public redirects. Read all destinations or public metadata. | No missing entry is silently replaced. Two apparent game links are unrelated projects. |
| 2. Source, releases and terms | Read pinned repos, licenses/manifests and representative source/docs/test layouts. Focused reads of collision, renderer detection, prototype examples, compositing, play paths and model-specific terms. Checked Phaser/Pixi and others' release tags and boardgame.io issue/PR history. | Separated engine, reusable subsystem, offline production, references and research. Fast-moving bullets are a design risk, not a promise made by a physics engine. |
| 3. Challenge contradictions and compare | Confirmed reanimate's pinned MIT file despite an unavailable browser license view. Forge's HTML returned 200 with title/count but no constituent contents/terms. Matrix v4 license/README resolve misleading root MIT classification. Compared exact-version Phaser/Pixi sources, Colyseus reconnection/privacy docs, Godot export, browser storage and product signals. | Optional tooling only where rights and value are clear; WebGPU/GPU generation not required; durable authority remains game-owned. |
| 4. Synthesize and reopen decision gates | Built weighted criteria, staged plans and explicit validation budgets; compared reference mechanics and distribution from official shops/publishers. | The two options remain open. Remaining measurements require a chosen slice, consent, a target device or an actual cohort; more library lists won't answer them. |

**Validation labels:** **Observed** = retrieved terms/source/listing/official product page; **inferred** = architectural or operational implication; **hypothesis** = design or market premise and a test; **recommendation** = cut/choice given the evidence, not implementation approval. Tests were not run just because test source or CI was visible. Provider examples and vendor FPS are not independent benchmarks.

## Decisions and rejected hypotheses

| ID | Recommendation and rationale | Reopen when |
|---|---|---|
| D1 | Native DOM/SVG is the board default. A room reducer and server-owned commands solve more risk than a general engine. | The target board can't meet keyboard/touch/load gates, or a radically denser board changes the workload. |
| D2 | Phaser 4 plus a pure TS action simulation is the fastest plausible slice. Keep a narrow renderer adapter; don't add Matter to the fast-hit loop preemptively. | Comparable profiling shows engine overhead rather than art/sim dominates, or native-first materially changes distribution. |
| D3 | No web GPU model, AI synthesis or service in the hot path. Matrix-Game demonstrates presentation separation, not a commercial indie substitute. | An offline artifact outperforms authored alternatives on cost, rights and visual quality, and is decoupled from rules. |
| D4 | Avoid framework adoption on API claims alone. Cold restart, replay and private per-seat projection are acceptance gates even with Colyseus/boardgame.io. | A version-pinned focused proof shows equal or better implementation/maintenance against these exact cases. |
| D5 | Avoid cloning the commercial references or trusting a repository's one-line license badge. Prefer original art/rules/names; license exact inputs and outputs separately. | Name and release territories are cleared and every shipped dependency/asset is recorded. |
| D6 | Share conventions, asset manifest patterns and QA utilities, not cross-title design abstractions. | Two working slices reveal an actually stable common contract worth extracting. |

## Risks, uncertainties and scope of validation

| Risk | Impact / signal | Next validation or mitigation |
|---|---|---|
| Match drift, lost or duplicate commands (C) | High. Same move committed twice, opponent sees illegal data, or a turn stalls after process restart. | Durable transaction + ACK after commit, scoped action receipts/schema, rejoin test on new process, multi-client deadline race. Design snapshot limit before optimizing transport. |
| Audience liquidity and organizer burden (C) | High. Successful code but no repeat games without staff facilitation. | Private cohort before queue/ranked; measure start, completion, repeat host and reconnect outcomes. No chat, moderation-heavy UGC or monetization in MVP. |
| Action readability, projectile tunneling or performance (R) | High. First replay wrong, confusing projectile ownership, or frame spikes during fusion. | Fixed-seed trace, high-speed crossing and hit-order tests, stress scene with capped particles, desktop and real mobile measurements. Low-effects mode with readable warnings. |
| Content art and balance (R) | High. Production time scales faster than usable fusions. | Budget six room templates, six curated fusions and a visual language. Treat each new recipe as a playtest cell. Cut scope before changing engine. |
| Accessibility, context loss, storage eviction (both) | High when relying on unverified switches. | Establish supported browsers/device matrix, keyboard and readable low-effects route, explicit save/export fallback; no 'all browsers' claim. |
| Licensing of user collection (both) | Open. Forge constituents, selected music/images/models, exact build flags, third-party fonts, and Remotion skill redistribution are not cleared. | No vendor import until per-item rights confirmed. [FFmpeg licensing](https://ffmpeg.org/legal.html) can change by build, [AudioCraft weights](https://github.com/facebookresearch/audiocraft/blob/main/LICENSE_weights) are noncommercial, and [Spine](https://en.esotericsoftware.com/spine-runtimes-license) has separate application terms. Read Pixelfx notices and exclude the Patch Pixel font unless separately licensed. |
| IP/name/trade dress (both) | High. Provisional names are not screened. Market access differs by jurisdiction. | Plan an original expression audit and a trademark clearance search before public branding. [U.S. Copyright Office on games](https://www.copyright.gov/register/tx-games.html) and [USPTO on confusion](https://www.uspto.gov/trademarks/search/likelihood-confusion) illustrate distinctions, not legal advice or worldwide clearance. |
| Service cost, abuse/privacy (C) | Capacity/traffic not measured; tags and access logs can expose session metadata. | Rate-limit joins, no secrets in logs, explicit retention and deployment runbook; measure CPU/memory/email/support/egress at pilot load. Threat model before public rooms. |
| Forecasting commercial conversion (both) | No price/retention benchmarks from the supplied set. Retail wins do not predict either launch. | Compare cohorts and no-incentive repeat play; test paid offer only after audience signal. Re-evaluate weights with measured time-to-fun and retention. |

## Open only when the next stage needs it

1. **Audience:** Is there a reliable set of Colon.io hosts to recruit? If not, the solo slice gives a cleaner and faster demand test.
2. **Browser priorities:** Does launch require mobile action gameplay and touch controls, or just mobile-compatible menus? The plan assumes desktop action first and mobile testing, not committed mobile parity.
3. **Art/time/cost:** Are original art and audio produced in-house or purchased? Set a hard spending cap and original-IP requirements before the first commercial build.
4. **Per-item provenance:** If the specific Forge collection or restricted model matters later, obtain the applicable license and exact artifacts. No need to block current choices.
5. **Go/no-go evidence:** There is no implemented slice yet. No vendor, engine, service or project has been authorized by this report.

**Continuity:** Stable resource IDs are in the [inventory](resource-inventory.md), scores in the [resource matrix](resource-matrix.md) and project gates in the two plans. No workspace skill registry was present; the research used the applicable skills provided by the environment.
