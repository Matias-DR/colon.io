# The Tidal Atlas

The Atlas is an independent, three-player board for Riskon.io. Its six districts connect 42 sites by 69 playable routes: 60 dry roads, six tidal causeways, and three ferries across the basin. Market and base locations are fixed; the tide and control of the crossings change during the match.

Choose **The Tidal Atlas · 3 players** from the [local preview](../README.md#play), then start or continue an Atlas match. Plan a journey by clicking highlighted sites or using the turn panel. On a narrow screen, zoom and pan the map, use **Center caravan**, or choose a junction from the same panel.

## Why take a crossing?

Every district has two dry routes to the next district. A nearby market is five road legs from a base, or three legs via an open causeway. Across the basin, a ferry links two market approaches directly instead of taking the coast. Every site remains reachable even when all crossings are closed or refused.

Each seat starts with three crossings, one of each tide restriction. At each opening tide, every seat can plan a three-leg trip to a nearby market without paying a rival. The tide can change before the caravan arrives. This measures access, not competitive win rates.

## Play a turn

1. Read the tide. The game rolls at setup and again between turns. The tide can fall, stay, or rise one level; it never changes the owner of a crossing.
2. Travel one or two connected legs, using at most one open crossing. Roads are always free. The controller of an open rival crossing can authorize free passage, ask for one or two coins, or refuse; coins move only if the caravan travels. Stop at a market other than the last one you served to earn a delivery.
3. Instead of traveling, contest an adjacent open rival crossing or recruit two strength (maximum six). Both players spend the strength they commit privately. The defender retains control on a tie; neither caravan moves in a contest.

After twelve rounds, compare deliveries, then coins, then controlled crossings. If still tied, share the win. The [Atlas engine](../prototype/atlas-game.mjs) stores its opening roll and confirmed actions under a separate local key; pending toll quotes and private selections are not saved.

The [versioned map data](../prototype/atlas-map.mjs) is shared by the rules and the chart. The map was inspired by the route networks of [Colonist: Seafarers](https://colonist.io/catan-rules/seafarers) and the connected regions of [Risk](https://instructions.hasbro.com/en-gb/instruction/risk-game), not their scoring or combat systems.

## Verify

Run the Atlas rules checks with `node --test prototype/atlas-map.test.mjs prototype/atlas-game.test.mjs`. After `npm run build`, run `node --test scripts/atlas-browser.test.cjs` with the project's Chromium installation. To check a separate build, set `COLON_WEB_ROOT` to its output directory.
