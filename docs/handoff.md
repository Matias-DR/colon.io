# Current handoff

**Delivered:** Colon.io v0.1 can now be played [solo through the local HTTP preview](../README.md#play). Choose **Play solo**, then select a crossing on the map to see its status, cost, and actions. Two local rivals play automatically.

## What changed

- Routes show tide closures, ownership, and quoted tolls on the map. The human's base is highlighted. **Rival moves** shows the last automated actions on demand.
- Rivals follow simple local rules, not a difficulty or balance model. The driver uses the existing engine for all moves. It rolls the tide at the normal turn boundary and pauses when the human needs to defend, without exposing the rival's bid.
- **Play with three people** keeps the shared-device game. Both modes switch between English and Spanish without a reset. The [paper rulebook](paper-rulebook-v0.1.md), engine, and Vite configuration are unchanged.

## Verified

- `npm test`: 9 passed. `npm run build`: passed. `npm run test:browser`: 5 passed in both headless and headed Chromium, including complete 12-turn matches in each mode, a toll paid from the map, a defense across a language switch, and non-overlapping Spanish route targets at 320 px.
- Independent recheck: a second solo seed finished with the human in seat A; at 320 px, keyboard selection exposed the free delivery action. Shared-mode state, actions, notices and totals matched `eff6921` through setup, recruitment and a live language switch.
- Direct `file://` launches still show bilingual startup instructions rather than an inactive game. The [prior production comparison](build-comparison.md) was not rerun. Nothing was published. Automation did not test usability with a person or with assistive technology.

## Next task

Play one solo match without opening the help. Note the first decision that is unclear, whether the tide or a rival changed the plan, and the final score. This is the next usability check; it does not require recruiting anyone else.
