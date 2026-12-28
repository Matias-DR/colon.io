# Amber Coast offline balance harness

Run from the repository root with Node:

~~~sh
npm run test:game
npm run test:balance -- --seeds 20 --start 100
node --test prototype/coast-balance.test.mjs
node scripts/coast-balance.mjs --seeds 1 --start 0
node scripts/coast-balance.mjs --seeds 20 --start 0
~~~

`test:game` runs the Node suite, builds the normal site, runs the Chromium suite,
then runs 1,120 simulated games. A failure stops the sequence. For isolated
builds run the steps separately, setting `COLON_WEB_ROOT` to the build output.

The default is one seed starting at zero. Each seed plays 56 matches: Classic
and Conquest, with 2, 3 and 4 seats. Every distinct policy roster rotates through
each seat. The same generated island is shared across those matches; match and
bot random streams are separate and reproducible. Cyclic rotations balance
seat assignment but do not enumerate every possible opponent ordering.
The CLI prints JSON; an invariant violation, missing result or unfinished
match makes the exit status nonzero. Incomplete entries include replay inputs.
Use `runMatch({ seed, mode, policies })` from the script for an individual
replay and its action fingerprint.

## What is measured

The harness calls the real island generator, match constructor, legal-action
enumerator and action handler. It checks resource conservation and military
state after every action. It stops at 220 individual turns or an action limit;
an unfinished game is reported, not counted as a win. Tests include a pinned
Classic replay from the pre-Conquest rules and negative controls for rejected
actions and missing Conquest support.

Policies use their own hand and public board information, not opponents' hands
or hidden development cards. Military prioritizes favorable attacks, economy
prioritizes production and cities, trading seeks useful exchanges, and mixed
balances construction and military opportunities. Combat decisions use the
engine's odds. These are simple heuristic opponents, not optimal players.

Each summary row groups by mode, player count and policy:

- `games`, `finished`, `wins`, `winRate`: policy appearances and wins;
  rates exclude unfinished games.
- `firstSeatGames`, `firstSeatWins`: appearances and wins in seat zero.
- `meanTurns`, `stalledTurns`, `maxStall`: duration in individual turns;
  a stall is a turn with no change to buildings, roads, public points or tile
  ownership. It is a pacing signal, not necessarily a deadlock.
- `attacks`, `battleWins`, `sieges`, `orders`, `trades`: actions by that
  policy; trades count confirmations by the proposer.
- `losses`, `recoveries`: lost tiles and subsequent public-point improvement
  above the pre-loss score. A player with multiple outstanding losses has one
  recovery tracked; this is a conservative proxy, not proof of strategic recovery.
- `holdoutGames`, `holdoutWins`: appearances and wins for seeds where
  `seed % 5 === 4`. Keep these seeds out of tuning and inspect them separately.

The JSON `signals` section counts wins after losing the first attack or siege,
including defeats on defense. With at least 60 finished games, flag seat zero
if its win share differs from 1 / players by over eight percentage points.
Flag policies with at least 60 appearances that differ by over ten points.
These are investigation thresholds, not pass/fail criteria. The same
seed appears in many rotated matches, so results are correlated. Inspect
multiple seed ranges and the holdout before drawing conclusions. This does not
replace human playtesting, browser tests or multiplayer/reconnect tests.
