# Amber Coast match settings

Private rooms keep their settings on the room, not in the match checkpoint or
player projection. The server passes the same settings to `createOnlineMatch`
and `restoreOnlineMatch`; older rooms without settings use the defaults.

| Setting | Default | Range | Effect |
| --- | --- | --- | --- |
| `victoryPoints` | 10 | 5–15 | The active player wins on reaching this score, including hidden victory points. |
| `discardLimit` | 7 | 3–20 | On a seven, each player above the limit discards half their hand, rounded down. |
| `playerTrades` | `true` | Boolean | When disabled, player offers are neither listed nor accepted. Bank and port exchanges remain available. |

The room also controls seat capacity, turn duration and island seed; those are
not engine rules. The room validates settings before creating or restoring a match.
