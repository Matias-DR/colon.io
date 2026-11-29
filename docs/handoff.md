# Current handoff

**Ready for a player test:** A fresh Spanish solo match is open at the [local Vite preview](http://127.0.0.1:4173/), before the first human move. If the server has stopped, see [how to launch the HTTP preview](../README.md#play).

## What changed

- Starting a Ridge Road detour could return focus to the tide-closed Stone Ford on the next turn. The [solo map](../prototype/app.mjs) now focuses a route already ready to deliver, or keeps the original first route when none is ready. Focus alone does not select a route or spend a turn.
- No game text or rules changed. Colon.io still uses vanilla Vite and the [v0.1 rules](paper-rulebook-v0.1.md), with two automatic rivals in solo and the original shared-device mode. Larger maps remain a future direction; a second market is only a hypothesis.

## Verified

- Visible HTTP preview, without opening help: a free Stone Ford delivery scored one contract; requesting passage at Harbor Ferry showed a 1-coin toll before payment. After the focus fix, a new detour match returned focus to Ridge Road and two Enter presses selected it and completed the first delivery.
- `npm test`: 9 passed. `npm run build`: passed, and the preview served the rebuilt files. `npm run test:browser`: 6 passed, including both 12-turn matches and language switches that preserved state and kept commitments private. The [new regression test](../scripts/browser-check.cjs) expected Ridge Road, found Stone Ford before the fix, and passed afterwards.
- The [production comparison](build-comparison.md) was not rerun. Nothing was published. The remaining usability check is the player's own first delivery.

## Next task

Make the first delivery in solo without opening help. Report only the first decision that needed an explanation, or that none did.
