# Amber Coast

Two to four people settle an island in a [private room](private-online-rooms.md). Reach **10 points on your turn**. No account is needed.

**Open the game:** create a room on the home page and share its invitation code. Each player joins from a separate browser profile or device. The host can start once a second person joins. The heading above the player cards says **Your turn** or names the active player, for example **Alba’s turn**. A thicker amber border marks that player’s card. On your first turn, choose a highlighted junction and then an adjoining edge for your first settlement and road. Highlights mark legal choices, not recommendations. Open **Rules** for instructions.

**Language:** open the dropdown in the game or private lobby and choose **English** or **Español**. On small screens, **EN** or **ES** shows the current language. Changing it keeps your place in the game.

**Board pieces:** settlements have a pitched roof, cities have a watchtower and roads have brass bands. Roofs and roads use the owner's color. The hooded robber marks the blocked tile. The chart remains playable with flat pieces while the models load or if 3D is unavailable.

The browser loads [the Blender miniatures](../prototype/coast-pieces.glb) in a separate [orthographic layer](../prototype/coast-models.mjs). The SVG owns placement, animation timing, zoom and input. To rebuild the four models from the repository root with Blender 5.2, run `blender -b --factory-startup --python-exit-code 1 -P scripts/coast-pieces.py`, then `node --test prototype/coast-models.test.mjs`. Rebuild the web app before browser tests.

**Follow your turn:** the heading above the seats tells you what to do, including where to place pieces, how many cards to discard and when to answer an offer.

**Move the robber:** the robber follows your pointer. Click or tap a highlighted tile to place it. That tile produces nothing for anyone until the robber moves away. Other tiles with the same number still produce normally.

You steal exactly one random resource card from the chosen adjacent rival. Each card in their hand has the same chance of being taken, even if several are the same resource. Rivals without resources are skipped. If only one rival has resources, the theft is automatic. If several do, choose one using the outlined buttons. If none do, the tile stays blocked but nobody loses a card.

**Discard on seven:** when it's your turn to discard, **Your resources** opens even if folded. Tap a resource once per card to set aside. The card shows how many remain available. Tap **−** below it to take one back. When **Selected** reaches the required total, press **Discard** to send the whole set. No cards leave your hand while you choose.

**Roll and build:** after setup, the dice bounce until you hover or roll. Click either die directly on the chart (bottom right, or above your resources on phones), or focus the pair and press **Enter** or **Space**. The dice tumble across the chart and settle beside your seat after 1.5 and 1.62 seconds. With reduced motion, they wait without bouncing and glide straight to your seat in 1.5 seconds without spinning. Other players’ rolls appear beside their seats without animation. The faces and total stay with the roller until the turn ends, even during a trade. Building and development cards use the same layout as resources, with the cost or number held below the name.

**Watch the turn clock:** the bar under the turn heading empties over **1:30**. Each starting settlement and its road share that time. Later, rolling, trading, responding to offers and resolving a seven all use the same turn budget. At zero, the game declines pending offers, completes mandatory actions using the first legal choice, then passes. It does not buy anything. In [private rooms](private-online-rooms.md), the server keeps the clock even if you reload.

**Place pieces:** A settlement drops into place, a road draws along its edge, a city grows from its base and the robber hops onto the chosen tile. Your placement starts immediately. While “Sending move…” is visible, the piece and its cost are provisional. Confirmation unlocks the next action without restarting the 1.4-second animation. With reduced motion, the piece glows in place instead.

**Pending moves:** Only you see the preview. If a move fails, the board returns to its last confirmed state. If the reply is lost, wait for the room to refresh before trying again: the move may already have counted. Dice, stolen cards, trade payments, points and the next turn always come from the server.

**Collect resources:** each paying tile sends its resource icon to your card in the Players list. The icon follows the first die’s 1.5-second path, or glides straight there with reduced motion. On your roll, the icons launch once both dice land. Starting grants and payouts on a rival’s roll fly immediately. When you steal a card, the stolen resource flies from the robber’s tile to your player card as soon as the theft is confirmed. No card means no flight. Only you see your gains, and reconnecting does not replay past flights.

**Trade with the table:** An open offer appears to the right of its author's seat with the dice, switching sides or moving above or below if space is tight. Rivals can tap the green check to accept if they have the requested cards, or the red X to decline. Acceptance alone moves nothing.

The author taps the green check beside a name to confirm that trade, the gray skip icon to pass on that reply, or the red return arrow to withdraw the entire offer. The first confirmation closes the offer. If everyone declines, the author passes on all remaining replies, or time runs out, nobody pays.

**Explore the chart:** Hold the left mouse button and drag to pan, even before zooming in. Release without dragging to select a site. Use **+** and **−** for zoom. To play by keyboard, focus a highlighted site and press **Enter** or **Space**. The voyage log appears after the first move.

**Island:** The server generates the shared map. Choose **?** to see its seed. Players cannot change the island or restart the match from the board. Leaving the match ends it for everyone; close the tab instead if you plan to reconnect.

**Find a port:** Follow the two wooden piers to the coast. A settlement or city at either end gives you the displayed trade rate. Only the pier leading to your building lights up, even during another player's turn. Empty sites and rivals' buildings keep their piers dim. Click, tap or tab to a port to highlight both sites without placing a piece.

**Arrange the panels:** The chart fills the screen. Drag a dotted grip with a mouse or touch, or focus it and use the arrow keys (**Shift** for finer movement). Panels stay inside the window and keep their positions through turns and language changes. Fold a panel with its chevron to uncover a site. The log starts folded on small screens.

This browser saves panel positions and which panels you fold, even across reloads and new islands. Without a saved layout, the panels use the defaults for the current screen. If browser storage is unavailable, changes last only while the game is open.

**Reset layout:** Use the circular arrow next to **+** to delete the saved layout and immediately restore the defaults without changing the match or zoom. To reset just the positions, press **Home** on one grip or double-click any grip for all panels.

| Decision | Rule |
| --- | --- |
| Where to settle | Leave one empty junction between settlements. After setup, build onto your road network. The second setup settlement supplies one starting card per neighboring productive tile. |
| When to build | Roll two dice. Each matching tile pays its neighboring settlements one resource and cities two, except the tile occupied by the robber. Then trade and build in any order. |
| What to pay | Road: timber + brick. Settlement: timber + brick + wool + grain. City: two grain + three ore. Development card: wool + grain + ore. |
| Whom to trade with | Open **Trade** to offer to all other players. Tap a card under **You give** or **You ask for** to add one. Tap its selected quantity or right-click the card to remove one. **Have** shows your stock. Check both quantities, then **Send offer**. |
| Bank and ports | Open **Trade** to see your best rate for each resource, even if you’re short on cards. A generic port (3:1) replaces the bank (4:1). Each specialized port adds a separate 2:1 choice, such as **Timber 2:1**. Select a rate, choose what to give and receive, then confirm with **Make exchange**. Only exchanges you can pay for and the bank can supply are enabled. |
| When seven appears | A hand over seven cards discards half, rounded down. Move the robber to another tile and, if possible, take one random card from an adjacent rival. |
| What earns points | Settlements count one and cities two. The longest uninterrupted road (at least five) and largest army (at least three played knights) each count two. Victory cards count for their owner without announcing them to rivals during play. |
| Development cards | Play one per turn, not on its purchase turn. Knights move the robber; Road Building lays two free roads if available; Year of Plenty takes two resources from the bank; Monopoly collects one resource type from rivals. |

The coast, neighboring hexes, production numbers, ports and legal road network are generated together. The generator checks for eight nonadjacent opening sites with useful production across at least two resources. This is a playability check, not proof of equal win rates.

**Check it:** `npm test` runs Node tests. Build the normal site with `npm run build`; then `npm run test:browser` exercises private rooms, the island controls and the explicitly selected legacy boards. For an isolated normal build, set `COLON_WEB_ROOT` to the output directory before running the browser tests.

The reference for the mechanics is the [Colonist base rules](https://colonist.io/catan-rules/). The engine, chart, interface and text here are independently authored. Expansions are not implemented.

### Sound settings

After your first interaction, dice tumble, paid resources slide into your hand as a single batch, pieces land with different weights, and buying a card sounds like drawing from a deck. Trades, moving the robber and theft have their own cues. Listen for a chime when your turn starts, a single warning in the last ten seconds and a short melody if you win. The [private lobby](private-online-rooms.md) signals arrivals, departures and match start. Panning, zooming, refreshes and reconnects do not replay sounds. All cues are synthesized locally. If browser audio is unavailable, play continues silently.

The speaker beside the map zoom controls opens volume and mute settings. The private lobby has the same control in its header. Labels follow the selected language. Volume defaults to 60%; muting preserves the selected level. Preferences are saved in this browser when storage is available, and otherwise last for the current page. Keyboard users can open the settings, adjust the slider with arrow keys, and dismiss the popover with Escape.
