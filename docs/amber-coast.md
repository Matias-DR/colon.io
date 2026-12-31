# Amber Coast

Two to four people settle an island in a [private room](private-online-rooms.md). By default, reach **10 points on your turn**.

**Choose a mode:** new rooms start in **Conquest**. For the original economy-only
game, the host selects **Edit rules → Game mode → Classic → Save rules**.
Everyone sees the choice before starting. It cannot change mid-match.
Rooms saved before modes existed continue in Classic.

**Command troops (Conquest only):** before rolling, select a highlighted
base on the board. Swipe the quantity carousel, tap a number or use the
left and right arrows. Confirm the centered number with **Place**. If troops
remain, choose another highlighted base or roll to place them automatically.
After production,
choose **Recruit** next to the construction cards, then select a highlighted
base. Confirm two troops for grain and wool, or four in a city for two grain
and ore. Only bases with room for an affordable option are highlighted.
To move troops, open **Army**. Select the highlighted origin and destination directly on the
board by tapping, clicking, or pressing Enter or Space on a focused marker.
Between two bases, the connecting roads light up in gold to show the route.
**Your resources** stays in place while you issue orders. On small screens,
the player list and log step aside. The turn timer stays visible.
Choose how many troops to send. The carousel starts at the maximum you can
send and shows any required reserve separately. Check the odds before combat
and press **✓** to confirm.
Press **←** while choosing an origin or destination, **×** at confirmation,
or **Esc** at any step to cancel the entire order without spending it. The voyage log shows
the battle result; expand **Battle rolls** for every comparison. The star next
to a player's troop total marks Dominion. See [Conquest rules](coast-conquest.md).

**Cancel a board action:** tap an unrelated spot on the board to cancel the
whole action, whether you're placing troops, recruiting, issuing an army order
or building during your turn. Dragging the map keeps your selection. Required
moves such as initial setup cannot be canceled.

**Choose the rules:** after creating a room, select **Edit rules** before starting. Set the mode, player limit, seconds per turn, points to win, hand limit on a seven, island seed and whether players can trade. Leave the seed blank for a random island. **Reset defaults** updates the draft; **Save rules** shares it with everyone. **Cancel** keeps the last saved rules. Guests can read the rules, but only the host can edit them. See [limits and defaults](private-online-rooms.md#interface-v1) and [rule effects](coast-match-rules.md). No account is needed.

**Open the game:** create a room on the home page and share its invitation code. Each player joins from a separate browser profile or device. The host can start once a second person joins. The heading above the player cards says **Your turn** or names the active player, for example **Alba’s turn**. A thicker amber border marks that player’s card. On your first turn, choose a highlighted junction and then an adjoining edge for your first settlement and road. Highlights mark legal choices, not recommendations. Open **Rules** for instructions.

**Language:** choose **English** or **Español** from the header's language selector. On small screens during a match, open **Match menu** (☰) to find the same selector beside the language icon. It shows the current language. Changing it keeps your place in the game.

**Board pieces:** a fisherman's cottage on a timber pier marks a settlement. Upgrade it to a coastal fort with a beacon and pennant. Plank walkways mark roads. In Conquest, one marine with a musket and crossed belts represents each occupied base or hex; the number beside it is the troop count. Roofs, walkways, fort stripes and uniforms carry the owner's color. The pirate in a black tricorn blocks production. The chart keeps flat pieces while the models load or if 3D is unavailable.

The browser loads [the Blender miniatures](../prototype/coast-pieces.glb) in a separate [orthographic layer](../prototype/coast-models.mjs). The SVG owns placement, animation timing, zoom and input. To rebuild the five models and render the five transparent WebP icons for construction, recruitment, cards and the [pirate pointer](../prototype/coast-pirate.webp) from the repository root with Blender 5.2, run `blender -b --factory-startup --python-exit-code 1 -P scripts/coast-pieces.py`, then `node --test prototype/coast-models.test.mjs`. Rebuild the web app before browser tests.

**Follow your turn:** the heading above the seats tells you what to do, including where to place pieces, how many cards to discard and when to answer an offer.

**Move the pirate:** the pirate follows your pointer. Click or tap a highlighted tile to place it. That tile produces nothing for anyone until the pirate moves away. Other tiles with the same number still produce normally.

You steal exactly one random resource card from the chosen adjacent rival. Each card in their hand has the same chance of being taken, even if several are the same resource. Rivals without resources are skipped. If only one rival has resources, the theft is automatic. If several do, choose one using the outlined buttons. If none do, the tile stays blocked but nobody loses a card.

**Discard on seven:** when it's your turn to discard, **Your resources** opens even if folded. The heading shows how many resources to discard (for example, **Discard 4 resources**). Tap a resource once per card to set aside. The card shows how many remain available. Tap **−** below it to take one back. When **Selected** reaches the required total, press **Discard** to send the whole set. No cards leave your hand while you choose.

**Roll and build:** after setup, the dice bounce until you hover or roll. Click either die in the same area as the build cards and turn actions (bottom right on wide screens, above your resources on narrow phones), or focus the pair and press **Enter** or **Space**. Both dice turn in the air from their starting positions until they land on the confirmed faces beside your name in the Players list, after 1.5 and 1.62 seconds. With reduced motion, they follow a straight 1.5-second path with a gentler turn and no bounce. Other players’ rolls appear beside their seats without animation. The faces and total stay with the roller until the turn ends, even during a trade. Action cards show the cost below the name. Names stay on one line and end in an ellipsis if space runs out.

**Watch the turn clock:** the bar under the turn heading empties over the configured turn time (default **1:30**). Each starting settlement and its road share that time. Later, rolling, trading, responding to offers and resolving a seven all use the same turn budget. At zero, the game declines pending offers, completes mandatory actions using the first legal choice, then passes. It does not buy anything. In [private rooms](private-online-rooms.md), the server keeps the clock even if you reload.

**Place pieces:** A settlement drops into place, a road draws along its edge, a city grows from its base and the pirate hops onto the chosen tile. Your placement starts immediately. While “Sending move…” is visible, the piece and its cost are provisional. Confirmation unlocks the next action without restarting the 1.4-second animation. With reduced motion, the piece glows in place instead.

**Pending moves:** Only you see the preview. If a move fails, the board returns to its last confirmed state. If the reply is lost, wait for the room to refresh before trying again: the move may already have counted. Dice, stolen cards, trade payments, points and the next turn always come from the server.

**Collect resources:** each paying tile sends its resource icon to your card in the Players list. The icon follows the first die’s 1.5-second path, or glides straight there with reduced motion. On your roll, the icons launch once both dice land. Starting grants and payouts on a rival’s roll fly immediately. When you steal a card, the stolen resource flies from the pirate’s tile to your player card as soon as the theft is confirmed. No card means no flight. Only you see your gains, and reconnecting does not replay past flights.

**Voyage log:** starting settlements and rolls show what you received, even when another player rolled. Each resource appears once with its icon and the total you gained. Other players see only their own gains.

**Trade with the table:** An open offer appears beside its author's seat, to the left of the sidebar. On narrow screens it appears below the sidebar. Rivals can tap the green check to accept if they have the requested cards, or the red X to decline. Acceptance alone moves nothing.

The author taps the green check beside a name to confirm that trade, the gray skip icon to pass on that reply, or the red return arrow to withdraw the entire offer. The first confirmation closes the offer. If everyone declines, the author passes on all remaining replies, or time runs out, nobody pays.

**Explore the chart:** Hold the left mouse button and drag to pan, even before zooming in. Release without dragging to select a site. To play by keyboard, focus a highlighted site and press **Enter** or **Space**. The voyage log appears after the first move.

The painted ocean stays behind the action dock. The island is not a fixed
picture: each cell contributes its own cliff and foam, drawn back to front
beneath all the land. Only the outer coastline remains visible. The decorative
layer ignores pointer events and follows the same zoom and pan as the chart.
The felt and miniature sheets use the same six cells: logs, bricks, sheep,
wheat, ore and the village in the dunes. Match a good to its specialty port.
The [Blender scene](../art/coast-joinery.blend) supplies the rail, peg and
blank counter in one transparent strip. Render from the saved camera and
export at 1152 × 384 as `prototype/coast-joinery.webp`. The chart positions
the pieces from the live edges and keeps the numbers and odds in SVG.
Gold dots appear only where you can place a settlement right now. They
disappear when you choose a site or another player takes over. A pulsing
outline marks available sites, houses you can upgrade, roads, pirate destinations
and troop targets. With reduced motion, the outline stays steady.
Raised number chips keep the roll and probability dots separate from the goods.

**Zoom:** Select the magnifying glass or **Match menu → Map zoom** to see the current percentage and adjust the slider (100–250%). Use the arrow keys for one percentage point at a time. Press **Escape** to close the slider. This browser remembers your zoom, volume and mute settings when local storage is available.

**Island:** The server generates the shared map. Hover over or focus **?** to see its seed, or open **Match menu** and look under **Copy island seed**. Click or tap to copy just the seed. A check mark confirms the copy. Players cannot change the island or restart the match from the board.

**Leaving a match:** **Leave match** gives up your seat permanently, even if you are the host. The room closes when the last person leaves. The host can also choose **Leave and close room** to end it for everyone immediately. Closing the tab lets you reconnect in the same browser, but the room closes after 30 seconds with everyone offline, even in the lobby.

**Find a port:** Follow the two wooden piers to the coast. A settlement or city at either end gives you the displayed trade rate. Only the pier leading to your building lights up, even during another player's turn. Empty sites and rivals' buildings keep their piers dim. Click, tap or tab to a port to highlight both sites without placing a piece.

**Arrange the board:** The fixed header groups all controls on the right, with **Leave room** last. At widths up to 960 px, **Match menu** (☰) holds rules, island seed, sound, map zoom, language and leave controls. The right sidebar shows the turn timer, players and voyage log. Fold each section with its chevron. The log starts folded on compact screens.

**Your resources** stays fixed against the left and bottom edges, even when folded. This browser remembers folded sections across turns, language changes and reloads. If storage is unavailable, changes last only while the game is open.

Choose **Special** to draw a card. Owned special cards line up beneath resources. Look for the sword and shield (Knight), hammer (Road building), harvest basket (Year of plenty), coins (Monopoly) and star medal (Victory point). Each number shows how many you hold. Narrow layouts keep the icons and counts visible even when names do not fit.

| Decision | Rule |
| --- | --- |
| Where to settle | Leave one empty junction between settlements. After setup, build onto your road network. The second setup settlement supplies one starting card per neighboring productive tile. |
| When to build | Roll two dice. Each matching tile pays its neighboring settlements one resource and cities two, except the tile occupied by the pirate. Then trade and build in any order. |
| What to pay | Road: timber + brick. Settlement: timber + brick + wool + grain. City: two grain + three ore. Special: wool + grain + ore. |
| Whom to trade with | When player trades are on, open **Trade** and select the two people to offer to all other players. Tap a card under **You give** or **You ask for** to add one. Tap its selected quantity or right-click the card to remove one. **Have** shows your stock. Check both quantities, then **Send offer**. |
| Bank and ports | Under **Trade with**, each card shows your best rate instead of a quantity, even if you’re short on cards. The anchor (generic port, **3X1**) replaces the bank building (**4X1**). A resource icon with **2X1** means you can give two of that resource for one other card. Select a rate, choose what to give and receive, then confirm with **Make exchange**. Only exchanges you can pay for and the bank can supply are enabled. |
| When seven appears | A hand above the chosen limit (default seven cards) discards half, rounded down. Move the pirate to another tile and, if possible, take one random card from an adjacent rival. |
| What earns points | Settlements count one and cities two. The longest uninterrupted road (at least five) and largest army (at least three played knights) each count two. Victory cards count for their owner without announcing them to rivals during play. |
| Special cards | Play one per turn, not on its purchase turn. Knights move the pirate; Road Building lays two free roads if available; Year of Plenty takes two resources from the bank. For Monopoly, select a resource card and confirm with **Play card**. Every rival gives you all their cards of that type. |

The coast, neighboring hexes, production numbers, ports and legal road network are generated together. The generator checks for eight nonadjacent opening sites with useful production across at least two resources. This is a playability check, not proof of equal win rates.

**Check it:** `npm test` runs Node tests. Build the normal site with `npm run build`; then `npm run test:browser` exercises private rooms, the island controls and the explicitly selected legacy boards. For an isolated normal build, set `COLON_WEB_ROOT` to the output directory before running the browser tests.

The reference for the mechanics is the [Colonist base rules](https://colonist.io/catan-rules/). The engine, chart, interface and text here are independently authored. Expansions are not implemented.

### Sound settings

After your first interaction, dice tumble, paid resources slide into your hand as a single batch, pieces land with different weights, and buying a card sounds like drawing from a deck. Trades, moving the pirate and theft have their own cues.

After a seven, only the player who needs to discard next hears two quick card swishes and a high chime. Selecting cards does not repeat the sound. Only the player placing the pirate hears the placement cue: after the roll if nobody must discard, after the last discard otherwise, or when playing a Knight.

Only you hear your turn's countdown: a double chime at ten seconds, then a tick each second down to one, even if another player is discarding or responding to an offer. A separate chime marks the start of your turn, and a short melody plays if you win.

The [private lobby](private-online-rooms.md) signals arrivals, departures and match start. Panning, zooming, refreshes and reconnects do not replay sounds. The [placement cue](../prototype/coast-pirate.wav) is a short, sly pirate chuckle with no music or other effects. This original Sound recording lasts 1.39 seconds and uses 24 kHz mono PCM. Other cues are synthesized locally. If browser audio is unavailable, play continues silently.

The speaker beside the map zoom controls opens volume and mute settings. The private lobby has the same control in its header. Labels follow the selected language. Volume defaults to 60%; muting preserves the selected level. Preferences are saved in this browser when storage is available, and otherwise last for the current page. Keyboard users can open the settings, adjust the slider with arrow keys, and dismiss the popover with Escape.
