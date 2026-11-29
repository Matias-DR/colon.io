# Current handoff

**Ready for a full player test:** A fresh Spanish solo match is open at the [local Vite preview](http://127.0.0.1:4173/), before the first human move. If the server has stopped, see [how to launch the HTTP preview](../README.md#play).

## What changed

- The [solo map](../prototype/app.mjs) distinguishes a free crossing, a passage request, a toll, and a pending detour before selection. Keyboard focus returns to a delivery-ready route, or an open route when none is ready, without taking an action.
- The solo result shows the deciding contract or coin count in the existing outcome line. Full ties still use seat order C → A → B. Vanilla Vite, the [v0.1 rules](paper-rulebook-v0.1.md), two automatic rivals, and shared mode are unchanged. Bigger maps are a future direction; a second market remains a hypothesis.

## Verified

- Visible HTTP preview, help closed: delivered for free, inspected a quote before paying, finished a pending detour, and completed 12-turn solo matches through tide closure, tolls, and changes in crossing ownership.
- `npm test`: 9/9. `npm run build`: passed and served over HTTP. [Browser checks](../scripts/browser-check.cjs): 8/8, including 12 turns in both modes, all three solo result reasons, and locale changes without disclosing pending commitments or resetting play. The closed-route focus and missing deciding counts failed before the fixes and passed after.
- The player's usability trial and balance are unverified. The [production comparison](build-comparison.md) was not rerun. Nothing was published.

## Next milestone

Play one full solo match without opening help. Record the first decision that needed an explanation, whether the map suggested another action when a plan changed, and what decided the result. Reproduce any reported blocker before changing the game; if no player feedback is available, keep the trial pending.
