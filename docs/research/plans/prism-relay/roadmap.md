# Prism Relay delivery plan

**Critical path:** movement and shooting → correctness at speed → one clear fusion/relay decision → finished room → constrained content. Do not build an item database or GPU pipeline before this works.

**Estimate basis:** one dev with TS/web experience and 24 focused hours/week, modest asset budget, basic 2D production, no online features. Time includes test and polish passes; real-device access may extend the calendar.

| Stage / epic | Effort | Depends on / deliverable | Exit gate |
|---|---:|---|---|
| 1. Technical proofs | 15–25 h | Scratch prototype for swept collision, fixed-loop/renderer controls, asset load and input focus; no persistent game repo presumed. | Fast crossing hits once; seeded trace stable under render cadence; initial desktop/mobile signals recorded. Compare a second renderer only if the first measurement exposes a real seam. |
| 2. Core prototype | 30–55 h | Move/aim/shoot/dodge, three enemy behaviors, one relay, one room and one fusion, fail/restart. | One complete encounter with the relay, ricochets and failure/restart behavior. Prototype cumulative **45–80 h (2–4 wk)**. |
| 3. Vertical slice | 45–75 h | Original art/audio cues, two rooms, path choice, reward UI, checkpoint, low-effects menu and deployment preview. | Real-device performance and save/restore gates recorded. |
| 4. MVP / playable demo | 95–155 h | Content budget in [overview](overview.md), all recipes and enemies, boss, onboarding and controls, accessibility/performance polish. | [MVP exits](overview.md#mvp-scope-and-exits) met, or document the failing condition before widening. Cumulative **185–310 h (8–13 wk)**. |
| 5. Alpha | +35–65 h | Fix game-feel and balance issues; verify varied seeds and input styles. | Replay succeeds across the selected seeds without increasing content scope. |
| 6. Beta | +45–90 h | Stabilize save migration, device smoke/benchmarks, low-effects/rebinding, materials and feedback. | Device/load/save budgets passed; rights ledger audited; make native decision separately. |
| 7. Launch | +20–45 h | Store/page materials from actual gameplay, release build/rollback and bug policy, decide web demo vs. paid download. | Stable distribution, clear supported-browser statement and recovery instructions; published only after explicit approval. |
| 8. After launch | Re-estimate per outcome | New rooms/biomes, richer recipes, accessibility and controller; local co-op before any online plan. | Add content or platform only if engagement and production cost support it. |

### Dependencies and validation priority

1. Freeze the collision contract and small stress case before building VFX. Effects must never fix an incorrect collision or hide enemy windups.
2. Room topology and reward grammar precede broad content. New data must pass seed, schema and rule tests without engine install in the pure sim suite.
3. Record a clear distinction between full-run save and room checkpoint. Validate migration and fallback before broad beta.
4. Prioritize the relay/fusion interaction before adding rooms, audio systems or a different renderer.

**Effort check:** 15–25 + 30–55 + 45–75 + 95–155 = 185–310 hours. Initial modeled cash USD 100–800 and USD 0–20/month for a low-traffic web pilot. Optional paid art/native release, referral or store costs are separate; no charge was incurred.
