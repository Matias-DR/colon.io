# Current handoff

**Retest the Riskon.io solo board.** Choose **Play solo** in the [separate local preview](http://127.0.0.1:64353/) or [launch a new HTTP preview](../README.md#play) if it has stopped. The [previous preview](http://127.0.0.1:4173/) was left unchanged; do not reload any match you want to keep.

## Player feedback

On the previous build, the player could deliver but found the interface more like an office board than a game. Having decisions in one place helped when changing plans. The result was not clear. No exact round, tide, or score was reported.

## Verified independently

- `da4d000`: the estuary fills the solo stage, public stats float above it, and actions remain in one dock. The final result centers the winner and reason over the board and marks the winning card.
- In a separate 360×640 Spanish replay, the previous build put the reason and public scores below the first viewport. On the new build the winner and reason were within y=332–388 and the public scores were above them. The player's exact match was not replayed.
- `npm test` 9/9, isolated Vite build, and [browser checks](../scripts/browser-check.cjs) 9/9 passed. Both modes completed 12 turns; switching language kept state and commitments private. All three solo win reasons passed. The existing Riskon.io naming change remains separate from the board commit.
- No change to vanilla Vite, the [v0.1 rules](paper-rulebook-v0.1.md), the two automatic rivals, or shared mode. Larger maps and a second market are outside this change. Balance and the [production comparison](build-comparison.md) were not rerun.

## Next playtest

Finish one solo match without opening help. Check whether you can read the public scores and act from the board, then name the winner and the deciding reason without scrolling. If something still needs explanation, note the first moment and what the board showed.
