# Amber Coast

One person and three local rivals settle an island. Reach **10 points on your turn**. No account, remote service, save, or second device is needed.

**Open the game:** use the root of the local preview. The heading above the player cards says **Your turn** or names the active player, for example **Alba’s turn**. A thicker amber border marks that player’s card. On your first turn, choose a highlighted junction and then an adjoining edge for your first settlement and road. Highlights mark legal choices, not recommendations. Local rivals play automatically. Open **Rules** for instructions.

**Language:** open the dropdown in the game or private lobby and choose **English** or **Español**. On small screens, **EN** or **ES** shows the current language. Changing it keeps your place in the game.

**Roll and build:** after setup, click either die directly on the chart (bottom right, or above your resources on phones), or focus the pair and press **Enter** or **Space**. Both dice tumble across the chart and bounce to a stop beside your seat. With reduced motion, they make a small hop at your seat instead. Other players’ rolls appear beside their seats without animation. The faces and total stay with the roller until the turn ends, even during a trade. Building and development cards use the same layout as resources, with the cost or number held below the name.

**Watch the turn clock:** the bar under the turn heading empties over **1:30**. Each starting settlement and its road share that time. Later, rolling, trading, responding to offers and resolving a seven all use the same turn budget. At zero, the game declines pending offers, completes mandatory actions using the first legal choice, then passes. It does not buy anything. In [private rooms](private-online-rooms.md), the server keeps the clock even if you reload.

**Collect resources:** when a tile pays your hand, its resource icon flies from that tile to the matching resource card. Starting grants use the same effect. Other players cannot see your individual gains; reconnecting does not replay old flights. Reduced-motion settings show the updated hand without flights.

**Respond to a trade:** An offer points to the player who sent it. Compare the resources and quantities under **You receive** and **You give**, then choose **Accept offer** or **Decline**. You can only accept if you have the requested resources. The offer follows the player panel, switching sides to stay on screen or moving above or below when neither side fits.

**Explore the chart:** Hold the left mouse button and drag to pan, even before zooming in. Release without dragging to select a site. Use **+** and **−** for zoom. To play by keyboard, focus a highlighted site and press **Enter** or **Space**. The voyage log appears after the first move.

**Island:** In a local game, open **Island** in the header to see the current seed. Enter a seed (up to 70 characters) and choose **Apply seed** or press **Enter** to replay that board. Choose **New island** for a random coast. Both actions start a fresh match, reset pan and zoom, clear the log and leave the menu open with the active seed. Press **Escape** or tap outside to close it. In private rooms, **?** still shows the shared seed without letting anyone change it.

**Find a port:** Follow the two wooden piers to the coast. A settlement or city at either end gives you the displayed trade rate. Only the pier leading to your building lights up, even during another player's turn. Empty sites and rivals' buildings keep their piers dim. Click, tap or tab to a port to highlight both sites without placing a piece.

**Arrange the panels:** The chart fills the screen. Drag a dotted grip with a mouse or touch, or focus it and use the arrow keys (**Shift** for finer movement). Panels stay inside the window and keep their positions through turns and language changes. Fold a panel with its chevron to uncover a site. The log starts folded on small screens.

This browser saves panel positions and which panels you fold, even across reloads and new islands. Without a saved layout, the panels use the defaults for the current screen. If browser storage is unavailable, changes last only while the game is open.

**Reset layout:** Use the circular arrow next to **+** to delete the saved layout and immediately restore the defaults without changing the match or zoom. To reset just the positions, press **Home** on one grip or double-click any grip for all panels.

| Decision | Rule |
| --- | --- |
| Where to settle | Leave one empty junction between settlements. After setup, build onto your road network. The second setup settlement supplies one starting card per neighboring productive tile. |
| When to build | Roll two dice. Each matching tile pays its neighboring settlements one resource and cities two, except the tile occupied by the robber. Then trade and build in any order. |
| What to pay | Road: timber + brick. Settlement: timber + brick + wool + grain. City: two grain + three ore. Development card: wool + grain + ore. |
| Whom to trade with | Open **Trade** and pick a rival. Tap a card under **You give** or **You ask for** to add one, or use **−** to remove one. **Have** shows your stock. Check the quantities beside each heading, then **Send offer**. The rival can accept or decline. |
| Bank and ports | **Trade with** shows only available exchanges at your best rate. Look for the bank (4:1), a generic port (3:1) or a separate 2:1 choice for each eligible resource, such as **Timber 2:1**. Select what you give, then what you receive, and confirm with **Make exchange**. |
| When seven appears | A hand over seven cards discards half, rounded down. Move the robber to another tile and, if possible, take one random card from an adjacent rival. |
| What earns points | Settlements count one and cities two. The longest uninterrupted road (at least five) and largest army (at least three played knights) each count two. Victory cards count for their owner without announcing them to rivals during play. |
| Development cards | Play one per turn, not on its purchase turn. Knights move the robber; Road Building lays two free roads if available; Year of Plenty takes two resources from the bank; Monopoly collects one resource type from rivals. |

**New island** starts a fresh match. The coast, neighboring hexes, production numbers, ports and legal road network are generated together. The generator checks for eight nonadjacent opening sites with useful production across at least two resources. This is a playability check, not proof of equal win rates. Generated coastlines are compared up to rotation and reflection; the current tab avoids shapes it has already dealt. A specified `?seed=COBRE-27&lang=es` intentionally reproduces the board, not a saved turn.

**Play offline:** `npm run build:offline` creates `dist/amber-coast.html`. Open that file directly in a browser. It contains the same game, artwork and local opponents as the web entry.

**Check it:** `npm test` runs Node tests. Build the normal site with `npm run build`; then `npm run test:browser` exercises the new primary game, the standalone file, and the explicitly selected legacy boards. For an isolated normal build, set `COLON_WEB_ROOT` to the output directory before running the browser tests.

The reference for the mechanics is the [Colonist base rules](https://colonist.io/catan-rules/). The engine, chart, interface and text here are independently authored. Online play and expansions are not implemented.

### Sound settings

After your first interaction, dice tumble, paid resources slide into your hand as a single batch, pieces land with different weights, and buying a card sounds like drawing from a deck. Trades, moving the robber and theft have their own cues. Listen for a chime when your turn starts, a single warning in the last ten seconds and a short melody if you win. The [private lobby](private-online-rooms.md) signals arrivals, departures and match start. Panning, zooming, refreshes and reconnects do not replay sounds. All cues are synthesized locally, including in the offline edition. If browser audio is unavailable, play continues silently.

The speaker beside the map zoom controls opens volume and mute settings. The private lobby has the same control in its header. Labels follow the selected language. Volume defaults to 60%; muting preserves the selected level. Preferences are saved in this browser when storage is available, and otherwise last for the current page. Keyboard users can open the settings, adjust the slider with arrow keys, and dismiss the popover with Escape.
