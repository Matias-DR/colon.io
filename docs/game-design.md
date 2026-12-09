# Current game design: Amber Coast

**Current direction:** Riskon.io opens on [Amber Coast](amber-coast.md): a person and three local rivals trade and build on a different playable hex island each match. Dice produce resources, settlements and cities earn points, and the first seat with ten on its turn wins. The base-game mechanics follow Colonist; the implementation, interface, artwork and rule text are original. The generator varies the coastline and ports as well as the tiles and numbers. Competitive balance has not been established.

## Archived design: contested routes

The notes below describe the previous estuary and Atlas games, not the rules of the default game.

- Players share crossings. Control grants a practical power: allow passage, set a toll, or refuse entry. Rivals may negotiate, take a slower route, or contest ownership.
- The tide can rise, fall, or stay unchanged at random between individual turns. It changes which routes are open, not who owns them. A fixed schedule and independent delivery puzzles were rejected.
- Conflict must have a cost. Capturing a crossing may leave the winner weaker elsewhere; losing a crossing should hurt without removing a player's ability to act or recover.
- Delivery contracts are the starting objective for the paper draft. No scoring system, win threshold, or claim of balance has been validated.

## Board-first presentation

The estuary fills the opening screen behind the mode chooser. In either mode, public totals float above the board and selecting a route makes its available actions appear in one dock. Shared-device handoffs and private commitments stay in that dock; only the reveal updates the public result of a contest. At match end, show the winner and the deciding rule over the board with the public totals still visible. The paper rules are unchanged.

Show resolved events where they happened: cargo follows its route, reinforcements appear at their base, contest pieces meet at the crossing after reveal, and tide rolls mark route changes. Show the two automated rivals in order before returning control. The sequence does not change the rules and can be skipped or omitted with reduced motion.

## Starting hypotheses for the paper test

| Area | Draft rule to test |
|---|---|
| Board | Three players, two contested crossings, one slower fallback route. |
| Turn | Reveal the tide result before the next player's decision. Choose one main action: deliver a contract, contest a crossing, or recruit. |
| Strength | Start with 3 strength tokens. Recruit 2 at your base in place of a delivery or attack, even when routes are blocked. Tolls and route ownership do not award strength automatically. |
| Contest | Attacker and defender commit tokens privately, then reveal. Both spend the committed tokens. Higher commitment controls the crossing; the defender keeps it on a tie. |

The rulebook still needs a map, initial positions and resources, tide rules at the endpoints, passage and payment timing, eligibility for contests, contract completion, match end, scoring, and tiebreakers. Make the smallest assumptions required to play and label them as draft choices.

## Paper-test acceptance

Three people can start, finish, and identify the winner without inventing missing rules. The worked match shows a tide change and a rival's control causing a real change of plan, includes a contest and a recovery option, and skips repeated routine moves. A written walkthrough is not evidence of balance or a physical playtest.
