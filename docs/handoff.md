# Current handoff

**Delivered:** Colon.io v0.1 runs locally in English and Spanish. A language change preserves the match and does not display locked commitments before reveal. Start with the [local build instructions](../README.md#play). The [paper rulebook](paper-rulebook-v0.1.md) and [design direction](game-design.md) are unchanged.

## Production comparison

| Build | Cold loads | Requests | Transferred bytes | First accepted move, p50 |
|---|---:|---:|---:|---:|
| **Vite 8.4.0, retained** | 12 | 3 | 11,570 | 741.05 ms |
| Astro 7.4.13, static | 12 | 3 | 11,178 | 724.10 ms |

The timing advantage was not clear in paired runs. Vite keeps the existing HTML entry with no framework. See the [full results, method and historical tool assessment](build-comparison.md).

## Verified

- The seven engine tests passed. The rules are unchanged; only the engine's module entry was adapted to the production build.
- A 12-turn Chromium replay completed the paper match (A 3 contracts, B 2, C 2). It exercised tolls, route closures, refusals, the detour and both private commitments, switching languages across handoff and reveal. Two browser tests passed on each production candidate and on the retained build.
- A lockfile install and build from a clean Git archive reproduced the three measured Vite files byte for byte. Loopback preview served all three. An independent browser probe confirmed that different commitments produce the same visible interface until reveal.
- Only Vite is configured. The baseline is commit `a584674` on local `main`; the iteration is on `feat/bilingual-static-build`. No remote exists and nothing was published.

## Pending

No three-person playtest, accessibility session with assistive technology, or cross-device performance test has been run. The browser replay does not establish usability or balance.

## Next task

Run one three-person match using only the [prototype and its instructions](../README.md#play). Record where someone needed help, whether a tide change or a rival forced a change of plan, and the final score. Use those observations to choose the next change.
