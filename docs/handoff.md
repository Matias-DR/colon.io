# Current handoff

**Try the animated turns in the [new local preview](http://127.0.0.1:60168/).** Choose **Play solo**, then **Recruit +2** once the dock offers it. Watch the reinforcement, tide rolls, and rivals on the map. **Skip animation** goes straight to the next decision; reduced motion shows the settled state without movement. The [previous preview](http://127.0.0.1:63506/) and open player matches were left untouched.

## Player feedback

On the previous build, the player could deliver but found the interface more like an office board than a game. Having decisions in one place helped when changing plans. The result was not clear. No exact round, tide, or score was reported.

A later screenshot showed the opening mode chooser beside a small, boxed map. The [board-first milestone](../odd/tasks/board-first-match.md) recorded the fix.

The player then reported that completed actions were not visible graphically between turns. They have not yet tested the animation build.

## Verified independently

- `0c4eecc`: cargo moves along the actual route, a detour pauses halfway, reinforcement appears at the base, a resolved contest animates at the crossing, and tide rolls mark route changes. The solo replay shows both rivals in order. The [v0.1 rules](paper-rulebook-v0.1.md) and rival policy are unchanged.
- Independent Chromium confirmed the missing baseline motion, real cargo movement, chronological solo play, no motion or bids before reveal, and no stale completion after Skip. Switching EN/ES did not restart the animation. A completed 12-turn shared match showed the winner only after the last event.
- `npm test` **9/9**, `npm run build` **passed**, and `npm run test:browser` **17/17**. Verified the exact preview at 1334×595 in shared mode and 360×640 in Spanish solo. See the [playback log](../odd/tasks/turn-playback.md) for evidence.

## Next playtest

Play a round in each mode and check whether the route, actor, and outcome are legible at normal speed. Note the first event that is unclear or feels slow. Balance and production comparison were not rerun.
