# Amber Coast match settings

Private rooms keep their settings on the room, not in the match checkpoint or
player projection. The server passes the same settings to `createOnlineMatch`
and `restoreOnlineMatch`. New rooms default to Conquest; older rooms without
settings or with the six pre-mode settings restore as Classic. A checkpoint
whose military state disagrees with the room mode is rejected.

| Setting | Default | Range | Effect |
| --- | --- | --- | --- |
| `mode` | `conquest` | `conquest`, `classic` | Conquest adds public troops, movement, attacks, sieges and Dominion; Classic preserves the original rules. |
| `victoryPoints` | 10 | 5–15 | The active player wins on reaching this score, including hidden victory points. |
| `discardLimit` | 7 | 3–20 | On a seven, each player above the limit discards half their hand, rounded down. |
| `playerTrades` | `true` | Boolean | When disabled, player offers are neither listed nor accepted. Bank and port exchanges remain available. |

The room also controls seat capacity, turn duration and island seed; those are
not engine rules. The room validates settings before creating or restoring a match.

Conquest starts each settlement with two troops. Before rolling, the active
player may place free reinforcements on their buildings; rolling places any
remaining troops automatically. Reinforcements scale with controlled tiles,
up to three per turn. In the main phase, buy two troops for one wheat and one
sheep, or four at a city for two wheat and one ore. Settlements hold six troops;
cities and tiles hold ten. Military movement uses up to two orders per turn,
with at most one attack or siege. Leave one troop on occupied tiles. Adjacent
tiles, touching buildings and tiles, and own buildings linked by up to three
own roads can exchange troops. Attack rolls use up to three dice against two;
ties favor defense. Occupied producing tiles grant their controller one extra
card unless blocked by the pirate. Dominion awards two points for the most
tiles (at least five); ties retain the incumbent. Knights remain separate.
Sieges temporarily suppress an adjacent enemy building without destroying it;
the defender receives a building bonus and can recover. See the engine tests
for exact legality and resolution cases.
