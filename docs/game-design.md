# Current game design: Amber Coast

**Modes:** new private rooms default to [Conquest](coast-conquest.md). Troops
occupy land, fight and lay temporary sieges without destroying buildings.
Hosts can choose **Classic** before starting to keep the original economy and
victory rules without troops. Older rooms remain Classic. Both modes use the
same island generator, clock, private hands, trading rules and turn structure.
The [offline test harness](coast-balance.md) compares strategies without
introducing automated players into private rooms.

**Current direction:** Riskon.io opens on [Amber Coast](amber-coast.md): two to four people in a [private room](private-online-rooms.md) trade and build on a different playable hex island each match. Dice produce resources, settlements and cities earn points, and the first seat to reach the target on its turn wins (default ten). Before starting, the host can adjust the [private match settings](private-online-rooms.md#interface-v1). The base-game mechanics follow Colonist; the implementation, interface, artwork and rule text are original. The generator varies the coastline and ports as well as the tiles and numbers. Competitive balance has not been established.

Only people occupy seats. A host must wait for another player before starting. An expired turn follows the clock rules; it does not transfer control of the seat to a computer opponent. A connected match has no time limit. Anyone, including the host, can leave individually without changing anyone else's seat. The last departure or an explicit host closure closes the room immediately. In the lobby and during play, the room also closes after 30 seconds with everyone disconnected.

## Archived design: contested routes

The notes below describe the previous estuary and Atlas games, not the rules of the default game.

- Players share crossings. Control grants a practical power: allow passage, set a toll, or refuse entry. Rivals may negotiate, take a slower route, or contest ownership.
- The tide can rise, fall, or stay unchanged at random between individual turns. It changes which routes are open, not who owns them. A fixed schedule and independent delivery puzzles were rejected.
- Conflict must have a cost. Capturing a crossing may leave the winner weaker elsewhere; losing a crossing should hurt without removing a player's ability to act or recover.
- Completing deliveries is the starting objective for the paper draft. No scoring system, win threshold, or claim of balance has been validated.

## Board-first presentation

The [Tidal Atlas](tidal-atlas.md) is a separate three-seat playtest with 42 junctions across six districts. Unlike the estuary boards, caravans keep their position and plan up to two legs per turn. Tidal shortcuts still give rivals direct control over passage, and there are always dry alternatives. Its 12-round pacing and market-to-market delivery rules are format-specific hypotheses, not changes to the classic rules.

The estuary fills the opening screen behind the mode chooser. On both shared boards, public totals float above the board and selecting a route makes its available actions appear in one dock. Shared-device handoffs and private commitments stay in that dock; only the reveal updates the public result of a contest. At match end, show the winner and the deciding rule over the board with the public totals still visible. The paper rules are unchanged.

The classic estuary uses the fixed `estuary-v1` chart with three bases, the Junction, and one Market. The shared-device [Three Ports board](three-ports.md) adds three real destinations, each with a controlled crossing and a dry two-action trail. Players choose points and routes directly on the board; trail cargo stays marked until delivery. The fixed-seed axial hex layer is cartography, not a movement grid. The rules engine decides which crossing is open. Mark the active base by its letter and keep the controller named on each crossing.

Show resolved events where they happened: cargo follows its route, reinforcements appear at their base, and contest pieces meet at the crossing after reveal. After the first turn, human players have eight seconds to launch the tide die before the game rolls for them. The die travels, tumbles, and rebounds before showing its number and the tide change. Keep the roll readable in match history after playback or Skip. In reduced motion, show the die already on the correct face. The timer never limits the player's choice of action.

## Starting rule hypotheses

| Area | Draft rule |
|---|---|
| Board | Three players, two contested crossings, one slower fallback route. |
| Turn | Reveal the tide result before the next player's decision. Choose one main action: deliver cargo, contest a crossing, or recruit. |
| Strength | Start with 3 strength tokens. Recruit 2 at your base in place of a delivery or attack, even when routes are blocked. Tolls and route ownership do not award strength automatically. |
| Contest | Attacker and defender commit tokens privately, then reveal. Both spend the committed tokens. Higher commitment controls the crossing; the defender keeps it on a tie. |

The [v0.1 rulebook](paper-rulebook-v0.1.md) supplies the map, setup, legal actions, scoring, and tiebreaks. The [local v0.1 verification](../odd/tasks/close-local-v01.md) records historical coverage. General balance remains open.

## Worked-match coverage

The worked match follows the rules from setup to the final score. It shows a tide change and a rival's control forcing a change of plan, includes a contest and a recovery option, and skips repeated routine moves.
