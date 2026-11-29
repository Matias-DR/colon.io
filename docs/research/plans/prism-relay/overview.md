# Prism Relay — one readable projectile/defense loop

**Product hypothesis:** a player who can see what the relay will do to a returning projectile can make a meaningful routing decision under pressure. Aim for an 18–25 minute, solo, top-down browser roguelite. Prism Relay is a working title, not a cleared brand.

[Architecture](architecture.md) · [Roadmap](roadmap.md) · [Commercial rationale and costs](../../research/game-opportunities.md)

## MVP game loop

Pick a route → enter a room → shoot and dodge while powering or moving the relay → read the reward/fusion preview → decide whether the next room rewards that build → reach the exit or fail the run.

- **The interaction:** a returning shot changes behavior when it passes a charged relay; the placement decision competes with safely defending it. Dangerous lanes and projectile ownership must remain legible without expensive postprocessing.
- **A bounded content set:** one avatar and biome, six hand-built room templates used in four encounters per run plus a boss arena, four enemy archetypes, three projectile families, two upgrade levels per family and up to six curated fusion recipes (including optional same-family pairs). Curate a finite set, do not implement an unrestricted combination generator.
- **Seeded play:** start/end and room constraints guarantee a route; the seed selects valid geometry/wave/loot options. At most two next-room choices and a clear, small unlock list for the MVP; unlocks broaden options rather than permanently raising starting power.
- **Art direction:** readable silhouettes, distinct warning cues and shapes for shots, a small animated sprite set, muted backgrounds. Budget four reliable cues (shot, hit, danger, fusion) first; extra variants and media creation are optional.

## MVP scope and exits

| Included | Product acceptance |
|---|---|
| Onboarding and input | First encounter is playable with keyboard/mouse on target desktop browsers. Guided start, remappable inputs, audio mute and low-effects mode. Browser focus loss stops game time safely. |
| A complete run | Seed selects only compatible templates; reachable exit and reward choices, no soft lock after swapping a build. Win/lose and restart work without reloading the page. |
| Fast shots and fusions | Valid high-speed shots do not pass through closer valid colliders; a hit applies once per defined interaction. All recipes have an auditable outcome and before/after description. |
| Saves, content and performance | Reload restores a room checkpoint if available; corrupt or evicted storage still allows a new run. Content/bundle and frame budgets pass on declared devices or supported scope is narrowed before release. |
| Gameplay cohort | At least half of 15–25 first-time players finish the guided encounter without live help, and at least a third voluntarily start another run. Ask whether the chosen fusion influenced the next route. |

**Excluded:** online/local multiplayer, cloud saves, public score authority, procedural artwork or arbitrary room geometry, commercial soundtrack synthesis, town/base-building, large equipment catalog, 3D art runtime, paid randomness, accounts and a required mobile control scheme. Touch gameplay is a follow-up unless it passes a separate UX and device gate during the slice.

**Reuse:** pixelfx sheets for a handful of exported effects (check notices), own physics/procedural/combat rules, Phaser scenes and sound. Use Tweakpane only for developer tuning, and Tone.js only if adaptive music is a tested product feature. Assets are packaged locally; no external service is required to advance a run.
