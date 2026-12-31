# Current handoff

## Player portraits

Occupied lobby seats and desktop standings now show only the portrait. Open seats and compact standings retain their marks. See [roles](dark-ui.md), `prototype/coast-{online,panels}.mjs`, `prototype/coast.css` and `scripts/coast-theme.test.cjs`. Reproduced duplicate marks; build, Node 183/183 and five viewport checks passed. Chromium 171/173: Three Ports cargo and mobile language navigation failed again on retry, then passed on baseline and after rebuilding alongside the portrait test. **Next:** investigate those intermittent tests separately.

## Toy island · playable board

The approved [toy board](../odd/tasks/toy-board.md) now uses felt and miniature atlases, a painted sea and [Blender joinery](../art/coast-joinery.blend) on the interactive SVG. See `prototype/coast-chart.{mjs,css}`, [asset notes](amber-coast.md) and `scripts/coast-browser.test.cjs`. Corrected an obscured port rate in narrow bays. Verified desktop, 390 px, conquest and 155% zoom captures. Vite, Node 183/183 and focused Chromium 11/11 passed. Full Chromium 172/173: the previous Three Ports cargo count failure passed in isolation. Lagoon and the toy board reached `main` at `976bade` (remote SHA verified). **Next:** check physical mobile and grouped Three Ports timing separately.

## Lagoon · toy-inspired interface

The interface uses rounded dark teal panels, inset fields, cream labels, amber main actions, aqua tools and coral exits. See [roles](dark-ui.md), [evidence](../odd/tasks/lagoon-ui.md), `prototype/{materials,theme,coast,coast-online}.css` and `scripts/{coast-theme,dark-ui}.test.cjs`. Build, Node 183/183 and independent viewport checks passed. Chromium 171/172: Three Ports cargo count passed twice on rerun.

## Empty room timeout · 2026-12-31

Lobbies and matches close after 30 seconds without a member poll or accepted change. Background tabs poll every 10 seconds when possible. Explicit closure still works. See [room rules](private-online-rooms.md), [Redis](vercel-private-rooms.md), `server/private-room-*.mjs`, `server/{upstash-room-repository,room-redis-scripts}.mjs` and `prototype/coast-online.mjs`. Reproduced missing timeouts; both builds, Node 183/183, simulated Vercel, 32 baseline comparisons and independent probes passed. Chromium 170/171: the mobile language keyboard timeout also occurred on baseline and passed twice on retry. **Next:** check real Redis expiry and mobile tab suspension after deployment. Existing Redis rooms acquire the new TTL on their next successful poll or write.

## Illustrated menus · 2026-12-31

The entry and waiting room share the selected archipelago behind the panels, with a portrait crop and no board changes. See `prototype/coast-{archipelago.webp,online.css}` and `scripts/private-room-browser.test.mjs`. Reproduced the missing image; build, Node 179/179 and 320–1360 px checks passed. Chromium 154/157 before the final palette adjustment: stopped a stalled room worker; rooms passed 32/32 separately, and the language and audio failures passed on rerun. **Next:** check the crop on a physical phone.

## Last departure · 2026-12-31

Anyone can leave individually; the last departure closes the room. Explicit host closure still works. The next player hosts a remaining lobby; match seats stay fixed. See [room rules](private-online-rooms.md), `server/private-room-{api,store}.mjs`, `server/upstash-room-repository.mjs`, `prototype/coast-{online,app}.mjs` and the Redis/browser room tests. Reproduced the rejected exit. Build, Node 179/179, 40 baseline comparisons and independent memory/Redis checks passed. Chromium stalled after 164 passes; after registering browser cleanup first, rooms passed 31/31 separately. **Next:** try both departure orders on separate devices.

## Army road preview · 2026-12-30

Base transfers highlight one shortest legal road route in gold instead of drawing a chord. See [controls](amber-coast.md), `prototype/coast-{military,chart}.mjs`, `coast-orders.css` and `scripts/coast-{browser.test,room-fixture}.cjs`. Reproduced the missing highlight. Build, Node 175/175, 390/1280 px visuals, 60 baseline comparisons and independent blocked/reverse checks passed. Chromium 151/156 during concurrent edits: four failures passed after rebuilding; stopped a stalled rooms worker and reran rooms 30/30. **Next:** check route contrast on a physical phone.

## Resources during Army orders · 2026-12-30

**Your resources** stays in place from targeting through confirmation. Army controls use the normal hand offset on narrow screens. See [controls](amber-coast.md), `prototype/coast-orders.css` and `scripts/coast-browser.test.cjs`. Reproduced at 390×844. Build, Node 175/175 and focused Chromium 5/5 passed. Chromium 166/168 during concurrent edits; victory animation and discard both passed alongside two Army checks after rebuilding. **Next:** check touch on a physical phone.

## Army back arrow · 2026-12-30

Lucide **←** cancels the entire order while choosing an origin or destination. **×** stays at confirmation. See [controls](amber-coast.md), `prototype/coast-orders.{mjs,css}`, `prototype/ui/primitives.jsx` and `scripts/coast-browser.test.cjs`. Reproduced the missing button. Build, Node 175/175, focused Chromium 5/5 and simulated touch in both orientations passed. Chromium 159/167 during concurrent edits; all eight failures passed on targeted reruns with a fresh build. **Next:** check on a physical phone.

## Discard heading · 2026-12-30

The active player's resource panel now says how many resources to discard in ES/EN, then restores its usual title. See [controls](amber-coast.md), `prototype/coast-{panels,app}.mjs` and `scripts/coast-browser.test.cjs`. Reproduced on mobile; build, Node 175/175 and Coast Chromium 95/95 passed. **Next:** check the heading on a physical phone.

## Pirate placement audio · 2026-12-30

The pirate prompt is now a 1.39-second, voice-only chuckle with a hint of malice. See [audio](amber-coast.md) and `prototype/coast-pirate.wav`. Auditioned the new recording and verified the bundled bytes; build, Node 175/175 and focused Chromium 2/2 passed. Full browser suite not run for this change. **Next:** listen on a phone after rolling seven.

## Host lobby order · 2026-12-30

The invitation and host actions now sit between the seats and match rules, including during editing. Guest order is unchanged. See `prototype/coast-online.mjs` and `scripts/private-room-browser.test.mjs`. Reproduced both layout failures; checked 320, 768 and 1280 px. Build, Node 175/175 and Chromium 165/165 passed, including a dice animation that timed out in the focused run. **Next:** check on a physical phone.

## Mobile language selector · 2026-12-30

The match menu now reuses the desktop shadcn Select beside a language icon, with an accessible name but no visible label. See [controls](amber-coast.md), `prototype/coast-match-menu.jsx`, `prototype/ui/language-picker.jsx` and both Coast browser suites. Build, Node 175/175, focused Chromium 5/5 and simulated touch at 320×568 and 844×390 passed. Full Chromium 164/165 used an earlier nested locator; the corrected keyboard test passed again on published commit `0f5d1f4`. **Next:** check on a physical phone.

## Maritime miniatures · 2026-12-30

Blender now builds a pirate, marine, fishing cottage, beacon fort and painted boardwalk. See [controls and rebuild](amber-coast.md), `scripts/coast-pieces.py`, `prototype/coast-pieces.glb`, five WebPs and the chart/UI fallbacks. Checked desktop and 390px screenshots, owner colors, WebGL loss and independent icon comparisons. Build, Node 175/175 and focused Chromium 8/8 passed. Full Chromium 161/163: paused-clock language test passed after rebuilding with the current menu; stopped a stalled private-room run. Rooms then finished 29/30; the clock timeout passed alone. **Next:** check crowded boards on a physical phone.

## Match header · 2026-12-29

Amber Coast groups desktop actions on the right and uses one shadcn **Match menu** at ≤960 px, with leave confirmation intact. See [controls](amber-coast.md), `prototype/coast-match-menu.jsx`, `coast-{app,panels}.mjs`, `coast.css` and the Coast/private-room browser tests. Two initial regressions reproduced; build, desktop/phone visuals, touch and keyboard checks passed. Node 167/175 and Chromium 157/164 initially; all failures passed on targeted reruns after artwork updates, a rebuild and fixing language selection with a paused clock. **Next:** check touch on a physical phone.

## Panel preferences · 2026-12-29

Removed the toolbar reset, its action, storage deletion and both help strings. Panel folds still survive reloads and language changes. See [controls](amber-coast.md), `prototype/coast-{panels,app,widgets}.mjs` and `scripts/coast-browser.test.cjs`. Reproduced the unwanted button. Build and Node 172/172 passed. Chromium 160/164 during concurrent edits; all four failures and both toolbar tests passed on a fresh build. **Next:** rerun Chromium on a stable checkout.

## Actionable board outlines · 2026-12-29

Legal settlement, upgrade, road, orc and troop targets pulse every 1.6s; reduced motion keeps a steady outline. See [controls](amber-coast.md), `prototype/coast{,-chart}.css` and `scripts/coast-{browser.test,room-fixture}.cjs`. The shared checkout had six browser timeouts. Isolated on `dd29059` with only the marker changes, the build, Node 172/172 and Chromium 7/7 focused checks passed, including the turn clock and both seats. **Next:** check contrast on a physical phone.

## Troops to send · 2026-12-29

Army now selects troops sent, starting at the legal maximum and showing any reserve separately. See [controls](amber-coast.md), `prototype/coast-orders.mjs`, `prototype/coast-placement.jsx` and `scripts/coast-browser.test.cjs`. Reproduced the inverted count. Build, 5 focused and 172 Node checks passed. Chromium 155/164; after rebuilding, all 9 failures and 5 focused cases passed. **Next:** independently check sending one troop with a reserve; setup errors and a usage limit blocked that probe.

## Settlement dots · 2026-12-29

Gold dots now mark only selectable, empty sites. Reproduced 59 dots for a waiting player with no choices. Verified both seats through setup and road placement in `scripts/private-room-browser.test.mjs`. Build, Node 172/172 and Chromium 159/159 passed. See `prototype/coast-chart.{mjs,css}` and [controls](amber-coast.md). **Next:** check marker readability on a phone.

## Painted Coast · 2026-12-29

The generated island now uses a painted sea, layered cliffs and foam, aligned terrain/goods sheets, raised number chips and gold sites. See [work and evidence](../odd/tasks/painted-coast.md), `prototype/coast-chart.{mjs,css}`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Fixed four obstructed opening sites at 320×568. Build, Node 172/172 and Chromium 159/159 passed; visually compared opening, zoom and Conquest. **Next:** check touch and readability on physical phones. Changes local to `feat/painted-coast`.

## Direct room invitation links · 2026-12-29

Opening `/online/<code>` clears the path and joins automatically with the saved nickname or default label. Existing seats take priority. A rejected link falls back to manual entry. See [rooms](private-online-rooms.md), `prototype/coast-online.mjs` and `scripts/{private-room,vercel-room}-browser.test.mjs`. Reproduced the confirmation requirement. Registered browser cleanup before server shutdown in link tests. Both builds, 4 focused checks including local Vercel, Node 172/172 and independent single-join/seat checks passed. Chromium 155/157; Estuary title and SVG fallback passed on isolated rerun. **Next:** verify direct entry on the deployed site after publication.

## Costa Táctica · 2026-12-29

Restored the original dark shadcn preset and derived reusable game roles, including player paint for SVG and WebGL. Added lobby art, seat portraits, raised terrain, shared controls, distinct exit styling and a source guard. See [visual rules](dark-ui.md), [work units](../odd/tasks/costa-tactica.md) and `prototype/{palette.css,materials.css,palette.test.mjs}`. Build and Node 172/172 passed. Seven initial browser failures passed on focused rerun; the next full run stalled in private rooms. Isolated rooms 28/29, invitation timed out in group but passed alone. Independent 12/12 including a separate injected-color rejection probe. **Next:** investigate grouped invitation teardown and check touch/contrast on physical phones.

## Cancel board actions · 2026-12-29

One unrelated board tap now cancels the entire optional action (Army, troop placement, recruitment or construction). It no longer steps back. Required setup, valid markers and panning remain active. See [controls](amber-coast.md), `prototype/coast-app.mjs` and `scripts/coast-browser.test.cjs`. Reproduced four failures before the fix. Build, 11 focused, 168 Node, independent Army/recruitment and funded road checks passed. Chromium 150/151; the Estuary title assertion passed on isolated rerun. **Next:** check taps on a physical phone.

## Stable island framing · 2026-12-29

First-roll dice and the troop picker overlay the chart instead of resizing it. Reproduced both jumps; verified identical tile positions and sizes after final setup and through placement at 126% zoom. See `prototype/coast-orders.css` and `scripts/coast-{browser.test,room-fixture}.cjs`. Build, Node 168/168 and Chromium 149/149 passed, including marker access at 320×568 and 568×320. **Next:** check edge bases on a physical phone.

## Army orders · 2026-12-29

Choose the origin and destination on the board without prompts. Panning keeps the selection. The carousel excludes the fixed reserve. ✓ submits the order; × or Esc cancels it entirely without spending an order. See [controls](amber-coast.md), `prototype/coast-{orders,panels,app,pan}.mjs`, `prototype/coast-placement.jsx`, `prototype/coast-orders.css` and `scripts/coast-{browser.test,room-fixture}.cjs`. Reproduced × going back just one step. Final build, Node 168/168, Chromium 147/147 and independent cancellation checks passed. **Next:** check swipe and board taps on a physical phone.

## Shared action area · 2026-12-29

Ready dice and troop orders align with the build cards. The sea continues behind compact controls without covering highlighted sites. See [controls](amber-coast.md), `prototype/coast{,-orders}.css` and `scripts/coast-browser.test.cjs`. Reproduced the dark strip and misalignment at 676×594. Build, Node 168/168 and Chromium 144/144 passed. **Next:** check reach on a physical phone in landscape.

## Free placement and Special · 2026-12-29

Conquest highlights legal bases before rolling. Select one and confirm the centered quantity in the shadcn Carousel (Embla 8.6.0). One option keeps both arrows disabled. Rolling still auto-places leftovers. The optional `reinforce.count` defaults to one. The buy card reads **Special** / **Especial**; action labels ellipsize. See [controls](amber-coast.md), [rules](coast-conquest.md), [online actions](private-online-rooms.md), `prototype/coast-placement.jsx`, `prototype/components/ui/carousel.jsx`, `prototype/coast-{orders,chart,panels,app,military,ui-kit}.mjs` and `server/coast-match.mjs`. Build, Node 168/168, Chromium 142/142, independent checks and focused tests after the visible-number assertion passed. Verified simulated touch, keyboard, arrows and language changes. **Next:** test swipe on a physical phone.

## Recruitment card · 2026-12-28

In Conquest after rolling, choose **Recruit** beside the construction cards, then a highlighted base and confirm +2 or city +4. **Army** now handles movement and combat only. See [instructions](amber-coast.md), `prototype/coast-{panels,orders,app,military}.mjs`, `prototype/coast-orders.css` and `scripts/coast-{browser.test,room-fixture}.cjs`. Reproduced the missing card. Build, Node 167/167, Chromium 141/141 and independent checks passed; focused 4/4 after adding a Back prompt assertion. **Next:** check the five-card row on a physical phone.

## 3D troops · 2026-12-28

Conquest uses one armored soldier per nonempty force in the owner's color, with a separate count. Both the GLB and SVG fallback have two angled red lenses instead of a visor. See `scripts/coast-pieces.py`, `prototype/coast-pieces.glb`, `prototype/coast-{chart,models}.mjs`, `prototype/coast-orders.css` and [rebuild notes](amber-coast.md). Verified lens separation, four paints, moves, empty sites, WebGL loss and the other meshes. Blender 5.2, build, Node 167/167 and Chromium 140/140 passed. **Next:** check crowded islands on a low-end phone.

## Private match lifetime · 2026-12-28

Unfinished matches no longer expire. Guest exit revokes only that seat; the host explicitly closes the room. See [room lifecycle](private-online-rooms.md#room-lifecycle), `server/{private-room-store,private-room-api,upstash-room-repository,room-redis-scripts}.mjs` and `prototype/coast-app.mjs`. Reproduced loss at 30 idle minutes (15 is the invite), verified through 24 simulated hours. Build, Node 166/166, Chromium 139/139, local Vercel 1/1 and independent checks passed before unrelated piece edits. **Next:** verify Lua and capacity on an authorized Redis instance; abandoned active rooms retain capacity.

## Incoming trades · 2026-12-28

Only requested resources that exceed the recipient’s stock now dim like empty trade cards. See `prototype/coast-panels.mjs`, `prototype/coast.css` and `scripts/coast-{room-fixture,browser.test}.cjs`. Reproduced full opacity; verified zero, partial and exact stock, incoming goods and the sender’s view. Build, Node 164/164 and Chromium 139/139 passed. **Next:** check contrast on a physical phone.

## Board-only troop orders · 2026-12-27

In Conquest, choose bases and destinations on the board; only the final troop count uses **−/+**. Removed both lists and their event handler. Compact layouts dock the timer and orders outside the map after reproducing covered markers at 320×568 and 568×320. See `prototype/coast-orders.{mjs,css}`, `prototype/coast-app.mjs`, [instructions](amber-coast.md) and `scripts/coast-browser.test.cjs`. Build, Node 164/164 and Chromium 138/138 passed. **Next:** check touch comfort on a physical phone.

## Turn buttons · 2026-12-27

Trade, Army and End turn now truncate only the label, keeping icons and full accessible names. See `prototype/coast-{panels,orders}.mjs` and `scripts/coast-browser.test.cjs`. Reproduced two lines at 320 px; verified one at 320, 390 and 1280 px. Isolated build and 164 Node tests passed. Chromium: the estuary geometry check failed and private rooms stalled; the estuary check and all 27 private-room tests passed separately. **Next:** check readability on a physical phone.

## Coast orc · 2026-12-27

[The orc](amber-coast.md) replaces the hooded pawn in both languages. `scripts/coast-pieces.py` builds the GLB and WebP. Only the player placing it hears `prototype/coast-orc.wav` after a seven, discards or a Knight. [Checks](../odd/tasks/coast-orc.md): Blender, build, Node 164/164 and Chromium 136/136 passed before further parallel army UI edits. **Next:** check the cry on phone speakers.

## Conquest and Classic · 2026-12-27

New rooms default to [Conquest](coast-conquest.md); hosts can select Classic before starting. Old rooms stay Classic. See [work units](../odd/tasks/coast-conquest.md) and [balance evidence](coast-balance.md). Build, Node 161/161, Chromium 134/134, local Vercel fixture 1/1, independent checks, six HTTP replays and 2,240 final simulations passed. Earlier bot stalls and browser teardown were corrected. **Next:** investigate four-seat trading vs military across more policy mixes; real phone and human play are unverified.

## Map frame · 2026-12-27

Removed the 1 px inset border that moved over the sea during zoom. See `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Verified no frame at 150% and 100%, with dragging and hidden scrollbars intact. Build and 129 Node tests passed. Chromium: 131/132 initially; the lobby sound and language outline check timed out and passed separately. **Next:** check touch panning on mobile Safari.

## Map scrollbars · 2026-12-27

The Coast map hides both scrollbars without disabling scrolling. See `prototype/coast-chart.css` and `scripts/coast-browser.test.cjs`. Reproduced visible bars at 150% zoom, then verified both drag axes and the return to 100%. Build and 129 Node tests passed. Chromium stalled in private rooms; 111 passed initially and all 22 checks in the retry group passed separately. **Next:** check dragging on mobile Safari.

## Fold buttons · 2026-12-27

The Coast panel arrows and Atlas log toggle now show a background only on hover. See `prototype/coast-panels.mjs`, `prototype/ui/game-disclosure.jsx` and both boards’ browser tests. Reproduced the expanded-state fill on both boards. Isolated build, 129 Node tests and 131 Chromium tests passed. **Next:** check touch feedback on a phone.

## Map zoom · 2026-12-27

The [map zoom](amber-coast.md) magnifier replaces the percentage and both step buttons. Its panel shows the percentage and uses the same native range styling as volume. Zoom still persists at 100–250% in one-point steps. See `prototype/coast-zoom.jsx`, `prototype/coast-sound-controls.css`, `prototype/coast-panels.mjs` and `scripts/coast-browser.test.cjs`. Checked keyboard and emulated touch at 320–1280 px. Isolated build and 129 Node tests passed. Chromium stalled after 110 passes; all 22 remaining checks passed separately. **Next:** check slider precision on a physical phone.

## Match header · 2026-12-27

The [island seed](amber-coast.md) button copies just the seed and shows a check for 1.5 seconds on success. Language sits at the right end of the map controls. See `prototype/coast-{app,panels}.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Verified both changes at 320–1360 px with a clipboard stub. Build and 129 Node tests passed. Chromium: 126/130 after stopping a stalled lobby browser; the victory, zoom, toolbar and lobby sound cases passed separately after rebuilding. **Next:** check copying on a physical phone.

## Coast trade partners · 2026-12-27

[Trade](amber-coast.md) uses illustrated cards for players, resources (2X1), the anchor (3X1) and the bank (4X1). Localized names remain accessible. See `prototype/coast-trade.jsx`, `prototype/coast.css`, `art/coast-markets.blend`, `prototype/coast-markets.webp` and `scripts/private-room-browser.test.mjs`. Checked 320, 670 and 1280 px. Build and 129 Node tests passed. Chromium: 125/130 initially; four map/header checks passed after rebuilding for concurrent changes, and the trade check passed after replacing the old visible-name assertion. **Next:** check icon recognition on a phone.

## Coast harvest log · 2026-12-27

The [Voyage log](amber-coast.md) groups your starting grants and roll payouts by resource, with counts and inventory icons. It now reads private `harvest` receipts instead of absent `income`. See `prototype/coast-app.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Reproduced all three missing displays; checked 320 and 1280 px. Isolated build and 129 Node tests passed. Chromium stalled after 105 passes; the remaining 22 passed separately after room countdown and teardown timeouts. **Next:** check the spoken gains on a phone.

## Private room entry · 2026-12-26

The entry title is now screen-reader only, without a gap above the card. The waiting room keeps its visible heading. See `prototype/coast-online.mjs`, `prototype/coast-online.css` and `scripts/private-room-browser.test.mjs`. Verified at 320 and 1024 px. Build and 129 Node tests passed. Chromium stalled after 105 passes; all 22 remaining tests passed separately. **Next:** check focus announcements on a phone.

## Room rules scroll · 2026-12-26

Editing, resetting, cancelling and saving [room rules](private-online-rooms.md) keep the viewport in place, up to the shorter page’s scroll limit. See `prototype/coast-online.mjs`, `prototype/coast-online.css` and `scripts/private-room-browser.test.mjs`. Reproduced and verified at 390 and 1024 px. Build and 129 Node tests passed. Chromium: 126/127; the victory seal timeout passed on isolated retry. **Next:** check with a phone keyboard.

## Shared room nickname · 2026-12-26

The [private room](private-online-rooms.md) card separates the shared nickname from both actions. “Or join with a code” introduces the field, which keeps its accessible name in both languages. See `prototype/coast-online.mjs` and `scripts/private-room-browser.test.mjs`. Verified the layout at 320 and 1024 px. Build and 129 Node tests passed. Chromium stalled; the failed and remaining checks passed in groups after rebuilding for concurrent lobby changes. **Next:** check the entry flow with a phone keyboard.

## Sticky lobby header · 2026-12-26

The COLONYWAR lobby header stays visible during scroll. See `prototype/coast-online.css` and `scripts/coast-theme.test.cjs`. Reproduced the header scrolling away; verified its position and language control at 320–1280 px. Isolated build and 129 Node tests passed. Chromium: 126/127 initially; room rules scroll and header checks both passed after rebuilding. **Next:** check keyboard navigation on a phone.

## Coast Monopoly · 2026-12-26

[Monopoly](amber-coast.md) explains the transfer in both languages and lets you choose one of five illustrated resources before confirming. See `prototype/coast-card-choice.jsx`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Reproduced the missing explanation and dropdown. Isolated build and 129 Node tests passed. Chromium: 124/126 initially; the estuary and updated inventory checks passed on retry alongside all three card checks. Verified touch and keyboard at 320–1280 px. **Next:** check readability on a physical phone.

## Coast inventory icons · 2026-12-26

[Development cards](amber-coast.md) now share the resource grid and show five distinct icons at every size. See `art/coast-development.blend`, `prototype/coast-development.webp`, `prototype/coast-panels.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Reproduced hidden icons at 320 px and overlapping names at 670 px. Isolated build and 129 Node tests passed. Chromium: 103 passed initially; the updated purchase check and 22 remaining room checks passed separately after a stall. **Next:** check the compact hand on a physical phone.

## Coast discard sound · 2026-12-26

[Amber Coast](amber-coast.md) plays a double card swish and high chime only when it becomes your turn to discard. See `prototype/coast-{foley,sound-events}.mjs`, their tests and the Coast browser fixture and tests. Reproduced the missing cue. Isolated build, 129 Node and 124 Chromium tests passed. **Next:** check the contrast with the robber prompt on a phone speaker.

## COLONYWAR · 2026-12-26

Web titles and headers now use **COLONYWAR**. The Estuary title scales down on phones. Both `server/serve.mjs` and `server/vercel-private-room.mjs` read `COLONYWAR_PUBLIC_ORIGIN`; the Function also requires `COLONYWAR_ROOM_STATE_KEY`. Builds, 128 Node tests, the local Vercel browser fixture and independent configuration checks passed. Chromium: 109 passed before a stalled room group was stopped; 13 remaining cases and 31 checks including the corrected header passed separately. **Next:** the owner confirms [Production variables](vercel-private-rooms.md) and deploys the matching code. Keep the existing key value. A new origin or key isolates previous rooms.

## Coast turn sounds · 2026-12-26

[Amber Coast](amber-coast.md) now prompts the roller when a seven needs placement, after any discards. Only the turn owner hears seconds ten through one. See `prototype/coast-{app,turn-clock,sound-events,foley}.*` and the Coast browser fixture and tests. Reproduced missing cues; isolated build and 127 Node tests passed. Chromium: 122/123 initially; all three focused cases passed after pausing the test clock during language changes. **Next:** check cue balance on a phone speaker.

## Private match settings · 2026-12-26

After creating a room, the host can [edit six rules](private-online-rooms.md#interface-v1). Guests see the saved values. Starting freezes them. See [verification](../odd/tasks/host-match-settings.md), `prototype/coast-{settings,room-settings,online,rules}.mjs` and `server/private-room-api.mjs`. Isolated build and 126 Node tests passed. Chromium stalled; remaining cases passed in groups, including one timing retry. Independent API, restore and 320 px checks passed. **Next:** try editing and starting on a physical phone.

## Coast match layout · 2026-12-22

[Amber Coast](amber-coast.md) has a fixed header, right sidebar and bottom-center dice. **Your resources** now stays flush with the bottom-left corner, ignoring old drag positions while preserving folds. See `prototype/coast-{panels,widgets}.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Reproduced dragging and stale positioning. Isolated build, 118 Node checks and desktop/phone touch emulation passed. Chromium: 119/120; the shared estuary check passed on isolated retry. **Next:** check folding and rolling on a physical phone in landscape.

## Coast special cards · 2026-12-22

Owned development cards now sit under **Your resources**. Turn actions size to content without scrolling and clear the measured hand on phones. See `prototype/coast-{panels,app,widgets}.mjs`, `prototype/coast.css` and the Coast browser fixture and tests. Reproduced the overflow; build, 118 Node and six final Chromium checks passed. The browser suite stalled after 94 passes during concurrent layout changes; four failures and all 25 private-room checks passed on fresh runs. **Next:** check a full hand on a physical phone.

## Coast robber flights · 2026-12-22

On a confirmed automatic or manual theft, the stolen card [flies from the robber’s tile](amber-coast.md) to the recipient. `prototype/coast-app.mjs` compares the viewer's confirmed hands for a single move, skipping ambiguous batches and empty gains. No journal changes. Both missing flights reproduced in `scripts/coast-browser.test.cjs`; isolated build, 118 Node and 118 Chromium checks passed. **Next:** check the flight on a physical phone.

## Coast bank and port trades · 2026-12-22

[Trade](amber-coast.md) shows the best rates even when the hand is short. Only legal exchanges can be submitted. See `prototype/coast-trade.jsx` and `scripts/private-room-browser.test.mjs`. Build and 115 Node checks passed. Chromium: 113 passed before interruption; the failed player-offer check and both remaining checks passed separately. Touch emulation confirmed four ore for one timber. **Next:** check a mixed-port hand on a physical phone.

## Coast player list · 2026-12-22

Standings keep one row per player before and after a roll. Phone map tools follow the measured panel height. See `prototype/coast.css`, `prototype/coast-widgets.mjs` and `scripts/coast-browser.test.cjs`. Isolated build, 115 Node and 115 Chromium tests passed. Verified two players at 320 and 840 px through a roll and four players across five layouts. **Next:** check the list and dice on a physical phone.

## Browser language · 2026-12-22

The lobby and boards now follow the [browser language order](dark-ui.md) unless the URL specifies English or Spanish. See `prototype/{coast-language,board-entry,app,atlas-view}.mjs`, `prototype/index.html` and `scripts/private-room-browser.test.mjs`. Isolated build and 115 Node checks passed. Chromium: 81/112 initially; all 35 Atlas and legacy checks passed on rerun after fixing the English fixtures, including all 31 failures. **Next:** verify the default language on a multilingual phone.

## Coast resource flights · 2026-12-22

[Amber Coast](amber-coast.md) sends paid icons from each hex to the recipient’s player card using the first die’s 1.5-second throw or reduced-motion glide. Only the receiving seat sees them. See `prototype/coast-{app,harvest}.mjs`, `coast{,-harvest}.css` and the Coast and private-room browser tests. Build and 115 Node checks passed. Browser: 108/113 initially; all five failures passed on rerun after updating the private flight test to observe tokens rather than JavaScript animation calls. **Next:** check simultaneous payouts on a physical phone.

## Coast discard selection · 2026-12-22

[Amber Coast](amber-coast.md) opens **Your resources** to select, undo and confirm the exact set in one [room move](private-online-rooms.md). See `prototype/coast-{app,panels,rules}.mjs` and `server/coast-match.mjs`. Build, 115 Node checks, independent atomicity probes and touch emulation passed. Browser: 107/110 initially; the chart, piers and leave dialog passed with both discard checks on a fresh build. **Next:** try rotating a physical phone mid-selection.

## Coast leave dialog · 2026-12-22

The destructive leave action and outlined Close now share one row in `prototype/coast-app.mjs` and `prototype/coast.css`. Verified English and Spanish at 320, 390 and 1280 px in Chromium, including dismissal. Build and 115 Node checks passed. Browser: 109/110 including the new `scripts/private-room-browser.test.mjs` case; the sound settings timeout passed on isolated retry. **Next:** check touch spacing on a physical phone.

## Coast robber targets · 2026-12-22

[Rules](amber-coast.md) verified in `prototype/coast-rules.test.mjs`: one random card per theft, no theft from empty hands, and no payouts to any owner on the occupied tile until the robber moves. Other matching tiles still pay. No engine change needed. All 118 Node tests passed; three in-memory negative controls failed as intended. No new browser run (tests and docs only).

[Amber Coast](amber-coast.md) now steals a random resource immediately from a sole eligible rival. Multiple rivals keep the choice with Trade's outline and shadow. See `prototype/coast-{rules,panels}.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Build and 115 Node checks passed. The recorded match reached the same final state with five fewer actions. The browser run was interrupted; all three failures and the two remaining cases passed in focused reruns. **Next:** check long rival names on a narrow phone.

## Coast dice speed · 2026-12-22

Own rolls now take half the time: 1.5/1.62 s for the tumble, 1.5 s for both reduced-motion glides. See [Amber Coast](amber-coast.md), `prototype/coast.css` and `scripts/coast-browser.test.cjs`. Build, both timing tests and 112 Node checks passed. Browser run: 86 passed before stopping a stalled private-room group; all 21 in that group passed separately. **Next:** check the pace on a phone.

## shadcn Select · 2026-12-22

All language pickers, Coast development cards and Atlas commitments now use live shadcn `Select` instead of native dropdowns. See [UI guidance](dark-ui.md), `prototype/ui/language-picker.jsx`, `coast-card-choice.jsx` and `atlas-commitment.jsx`. Build and 112 Node checks passed. Browser: 103/106 initially; corrected the legacy tests for popup timing and the paused clock. All 29 legacy tests passed together on rerun, including a transient terrain failure. Independent keyboard/mouse checks and 320 px touch emulation passed. **Next:** check on a physical phone.

## Optimistic board actions · 2026-12-22

[Amber Coast](amber-coast.md) now previews one local move at a time without changing the confirmed room. See [design](private-online-rooms.md), [evidence](../odd/tasks/coast-optimistic-actions.md) and `prototype/coast-{online,app,preview}.mjs`. Build, 112 Node tests, five delayed-response browser tests and independent rollback/duplicate checks passed. The combined browser run stalled during private rooms; isolated retries passed. **Next:** isolate the browser runner stall before release. Local only.

## Coast 3D pieces · 2026-12-20

[Amber Coast](amber-coast.md) renders settlements, cities, roads and the robber from `scripts/coast-pieces.py` → `prototype/coast-pieces.glb`. The [orthographic layer](../prototype/coast-models.mjs) follows the SVG; failed loading or WebGL loss leaves flat pieces playable. [Evidence](../odd/tasks/coast-3d-pieces.md): build, 107 Node tests, browser suite and independent checks passed. Vite flagged the lazy 564 kB JS chunk (143 kB gzip). **Next:** check readability and frame pacing on a physical phone. Local branch only.

## Coast piece placement · 2026-12-20

[Amber Coast](amber-coast.md) animates confirmed settlements, roads, cities and robber moves for 1.4 seconds without delaying play. Reduced motion uses a stationary glow. See `prototype/coast-app.mjs`, `prototype/coast-chart.{mjs,css}` and `scripts/coast-browser.test.cjs`. On the trade integration branch, build, 108 Node and 98 browser checks passed. Inspected each placement at three points in Chromium. **Next:** check the pacing on a physical phone. No deployment.

## Coast trade icons · 2026-12-20

The [trade callout](amber-coast.md) uses Lucide React only: green Check for accept/confirm, gray SkipForward for pass, red X for decline and red Undo2 for withdrawal. Removed the hand-drawn paths. The five actions keep localized tooltips and accessible names. See `prototype/ui/primitives.jsx`, `prototype/coast-panels.mjs`, `prototype/coast.css` and `scripts/coast-browser.test.cjs` in the `codex/coast-table-trades` worktree. Build, 108 Node and 94 browser checks passed, including Lucide icon assertions. **Next:** check on a physical phone. No deployment.

## Coast table trades · 2026-12-19

[Amber Coast](amber-coast.md) now sends one offer to every rival. Accepting is provisional; only the author's confirmation transfers cards. Tap a resource to add it, tap its count or right-click to subtract. See [trade checks](../odd/tasks/coast-open-trades.md) and [room protocol](private-online-rooms.md). On `codex/coast-table-trades`, build, 108 Node and 94 browser checks passed, plus independent 2–4 seat checks. **Next:** try simultaneous replies on separate phones; stale revisions still require retry. No deployment.

## Lobby controls · 2026-12-19

The lobby's shadcn sound button now uses the same outline and 36px height as the language picker, including on phones. The board keeps its compact controls. See `prototype/coast-{online,sound-controls}.{mjs,css}`, `prototype/coast.css` and `scripts/private-room-browser.test.mjs`. Passed 106 Node, 93 browser and 4 independent focused checks. **Next:** check the header on a physical phone. No deployment.

## Coast dice flight · 2026-12-18

Own rolls previously skipped the path under reduced motion. They now glide from the clicked pair to the seat in three seconds without bouncing or spinning. Normal throws and rival results are unchanged. See `prototype/coast.css`, `scripts/coast-browser.test.cjs` and [Amber Coast](amber-coast.md). Verified with two simulated room clients, 106 Node and 92/93 browser checks; the concurrent lobby outline test passed after rebuilding. **Next:** confirm on the affected browser after publication.

## Multiplayer only · 2026-12-18

Both `/` and `/online` now open [private rooms](private-online-rooms.md) for 2–4 people. Coast bots, offline builds and Estuary solo play were removed. Estuary still reads shared saves and leaves old individual data untouched. See [scope and commits](../odd/tasks/multiplayer-only.md). Independent checks passed 16/16 plus player-count and save probes. **Next:** try joining from a second device.

## Coast turn feedback · 2026-12-18

On the existing multiplayer-only worktree, [Amber Coast](amber-coast.md) now shows the next action, a pointer-following robber, bouncing idle dice, 3× slower dice and harvest flights, and legal trade partners with separate 2:1 resources. See `prototype/coast-{panels,app,harvest,sound-events}.mjs`, `coast-trade.jsx`, `coast{,-chart}.css` and [private views](private-online-rooms.md): `server/coast-match.mjs` sends remaining discards only to the active discarder.

Passed 106 Node, 92 browser, 1 simulated production and 7 independent focused checks. Fixed a 320px dice overlap; an Estuary timeout passed on retry and in the full rerun. Baseline projections and checkpoints matched apart from the new count. Shell policy blocked cleanup of the external temporary build folder. **Next:** check motion readability on a physical phone. No deployment.

## Coast tabletop sound · 2026-12-17

[Amber Coast](amber-coast.md) has 17 original sounds for confirmed moves, card receipts, trades, turns, the ten-second warning, rooms and victory. Mute and volume persist between the lobby and board. See `prototype/coast-{foley,audio,sound-events,sound-controls}.mjs` and [verification](../odd/tasks/coast-tabletop-audio.md). Firefox can start its device after the first move, so the mixer holds new cues for up to 500 ms and drops them on mute.

Passed 111 Node, 87 browser (including offline), 18 room and 1 simulated production check. Independent Chromium probes confirmed playback and silence. Windows WebKit had no audio API; verified silent fallback. Harvest, the clock and audio reached `origin/main` together at `c19abb4`. **Next:** try headphones and phone speakers on physical devices. No hosted testing.

## Coast trade cards · 2026-12-17

[Amber Coast](amber-coast.md) now uses a bordered action row for **Trade**, **End turn** and placement **Back**. Pick a rival and tap cards in **You give** and **You ask for**; use **−** to reduce quantities. Bank and port choices use the same rows and legal rates. See `prototype/coast-trade.jsx`, `coast-{panels,app}.mjs`, `coast.css` and both Coast and private-room browser tests.

Passed 104 Node, 83 browser (including offline), 16 room and 1 simulated production check (initially run against the wrong build; passed in Vercel mode). Checked seven sizes in Chromium, Firefox and WebKit. Offer response and placement cancellation matched the baseline. **Next:** check touch targets on a physical phone. No hosted testing.

## Coast harvest and turn clock · 2026-12-17

[Amber Coast](amber-coast.md) now flies paid setup and production icons from their tiles to the viewer’s cards. [Private rooms](private-online-rooms.md) filter receipts by seat. A 90-second turn uses the invitation progress bar. Setup pairs share a budget; mandatory moves finish at zero, offers are declined and the turn passes. Private expiry takes effect on the next authorized request. See `prototype/coast-{harvest,turn}.mjs`, `coast-turn-clock.jsx`, `server/private-room-store.mjs` and [verification](../odd/tasks/coast-turn-feedback.md).

Passed 104 Node, 81 browser (including offline), 16 private-room and one simulated production check. Chromium, WebKit and Firefox verified timer geometry and mid-flight icons. No hosted or physical-device tests. **Next:** try the timing on a phone.

## Loose Coast dice · 2026-12-16

Removed the **Actions** widget in [Amber Coast](amber-coast.md). The dice sit directly on the chart in the same spot. Click either die or use Enter/Space to throw the pair. Other turn controls keep the same mount without a folding panel. See `prototype/coast-panels.mjs`, `coast.css` and the Coast and private-room browser tests.

Two concurrent animation tests initially ran against an older build. After rebuilding, all 78 browser and 14 room checks passed; 97 Node and 1 simulated production check also passed. In Chromium, WebKit and Firefox the dice stayed within 1 px of the original position at seven sizes. **Next:** check tap feel on a physical phone if available.

## Coast island menu · 2026-12-16

In local [Amber Coast](amber-coast.md), **Island** now shows the editable seed. **Apply seed** (or Enter) and **New island** restart the match without closing the dropdown. Private rooms keep the read-only tooltip. See `prototype/coast-island-menu.jsx`, `components/ui/dropdown-menu.jsx`, `coast-app.mjs`, `coast-panels.mjs` and the Coast browser tests.

Prepared for `main` separately from the language picker. The isolated build on `c9ac7ff` passed 97 Node and 12 focused browser checks, including offline play and private rooms. Chromium, Firefox and WebKit kept the menu open. Independent Chromium checks included seed `0` and repeated clicks. **Next:** check the on-screen keyboard on a physical phone if available.

## Guest lobby exit · 2026-12-16

[Private rooms](private-online-rooms.md) show guests a secondary **Leave room** button without a reload reminder. Reload keeps the seat; leaving frees it. See `prototype/coast-online.mjs` and `scripts/private-room-browser.test.mjs`.

The new checks passed at 320 px. Isolated on `1f607b5` with the original language switch: web build, 97 Node and 14 room checks passed; 69/71 browser checks passed and both timeouts passed on retry. Concurrent menu changes had 9 browser and 2 room failures, including a blocked in-match exit. **Next:** recheck integration after the menu changes settle. Batch discards and clearer robber placement are proposals only.

## Coast action cards and dice · 2026-12-16

[Amber Coast](amber-coast.md) uses resource-style cards for building and development. Click either die on the chart (no **Actions** heading) to throw two six-sided dice from their displayed positions. Reduced motion uses a short hop beside the seat instead of crossing the chart. Rivals’ rolls stay still. Results follow the roller (`state.turn`, not the responding actor) and share the trade callout. See `prototype/coast-{panels,widgets,ui-kit,app}.mjs`, `coast.css` and the Coast and private-room browser tests.

Passed web, offline and simulated production builds, 97 Node, 74 browser, 11 room and 1 simulated production tests before concurrent menu edits. Checked seven sizes in Chromium, Firefox and WebKit. Trade acceptance matched the baseline. With the menu edits, the four focused checks and private dice assertions passed, but a heading blocked **Leave room** at 320 px, also reproduced without the cards/dice patch. **Next:** recheck mobile room exit with the menu work.

Recheck with the loose dice and menu edits: web build, 97 Node, 78 browser and 14 room checks passed. Chromium, Firefox and WebKit confirmed two animations per roll and the same faces and total with click, Enter and Space. **Next:** check throw visibility on a physical phone.

## Coast incoming trades · 2026-12-15

Local rivals advance automatically without a manual button. [Incoming trades](amber-coast.md) now point to the sender's seat, with resource icons, amounts and response buttons. The card switches sides as the table moves and fits above or below on phones. See `prototype/coast-{panels,widgets,app}.mjs`, `coast.css` and `scripts/coast-browser.test.cjs`.

Passed web, offline and simulated production builds, 97 Node, 71 browser, 11 private-room and 1 simulated production tests. Checked placement and rejection in Chromium, Firefox and WebKit, plus a multi-resource private-room fixture in Chromium. **Next:** check touch use on a physical phone if available.

## Saved room nickname · 2026-12-15

[Private multiplayer](private-online-rooms.md) remembers only your own nickname in this browser profile after a successful create or join. Enter with a blank field to forget it. The server still keeps nicknames only for the life of the seat. See `prototype/coast-online.mjs` and `scripts/private-room-browser.test.mjs`.

Passed 97 Node, 70 browser, 11 private-room and 1 simulated production tests. The production check needed the Vercel build rather than the standard web build. Chromium also verified blocked storage and rejected invitations. **Next:** hosted verification only if requested.

## Coast pier visibility · 2026-12-15

Only the pier ending at the viewer's own settlement or city stays bright. The other piers remain visible at 48% opacity. Inspection still highlights both endpoints. See `prototype/coast-app.mjs`, `coast-chart.mjs`, `coast-chart.css` and [Amber Coast](amber-coast.md).

Verified 320 chart comparisons, both seats in a private room and desktop/mobile layouts in Chromium, Firefox and WebKit. Passed 97 Node, 70 browser, 11 private-room and 1 simulated production tests. Two concurrent nickname tests needed a fresh room build. **Next:** check contrast on a physical phone if available.

## Coast port access · 2026-12-15

[Amber Coast](amber-coast.md) shows two wooden piers from each port to its coastal sites. Click, tap or focus the badge to highlight both. Piers shorten in narrow bays; trade rules and building targets are unchanged. See `prototype/coast-chart.mjs`, `coast-chart.css`, `coast-chart.test.mjs` and `scripts/coast-offline.test.mjs`.

Checked 500 layouts and desktop/mobile interactions in Chromium, Firefox and WebKit. Web, offline and simulated production builds passed, with 97 Node, 70 browser, 9 private-room and 1 simulated production tests. **Next:** check the small port badges on a physical phone if available.

## Saved Coast layout · 2026-12-15

[Amber Coast](amber-coast.md) remembers folded panels in this browser's `riskon.coast.v1.layout` key. Docked panels ignore legacy positions but preserve them on save. See `prototype/coast-widgets.mjs`, `coast-panels.mjs`, `coast-app.mjs`, `coast.css` and `scripts/coast-browser.test.cjs`.

Web, offline and local production builds passed, with 96 Node, 70 browser, 9 private-room and 1 simulated production checks. An isolated Chromium profile retained changes over a restart and defaults over a second restart after reset. Blocked and malformed storage also passed. **Next:** check on a physical phone if available.

## Coast board miniatures · 2026-12-15

`prototype/coast-chart.mjs` and `coast-chart.css` reuse eight interface icons for terrain, specialty ports and buildings. The [Blender board sheet](../art/coast-board.blend) adds only the anchor and robber in `prototype/coast-board.webp`. Seat-colored bases distinguish buildings. Ports sit closer to their own edges to avoid overlaps in narrow bays such as `COBRE-27`.

Verified the chart and offline regression tests, 500 island layouts, and desktop, zoom and mobile views in Chromium, Firefox and WebKit. Web, offline and simulated production builds passed with 96 Node, 69 browser, 9 private-room and 1 simulated production tests. **Next:** check on a physical phone if available.

## Full-screen Coast board · 2026-12-15

[Amber Coast](amber-coast.md) fills the viewport in local, private and offline matches. See the saved layout notes above for panel preferences.

Web, offline and simulated production builds passed, with 95 Node, 69 browser, 9 room and 1 simulated production checks. Chromium verified touch dragging and all 57 opening sites on `COBRE-27` at seven viewport sizes. **Next:** check on a physical phone if available.

## Shared notifications · 2026-12-14

[Sonner toasts](dark-ui.md#action-feedback) replace the custom notifications in private rooms, Coast trades, Atlas, Estuary and Three Ports. The [shadcn Toaster](../prototype/components/ui/sonner.jsx) shares one host across lobby and match changes. Polls do not repeat an unchanged error.

Web, offline and local production builds passed, as did 95 Node, 66 browser, 9 room and 1 simulated production checks. Confirmed Spanish room expiry at 320 px and no replay after reconnect. [Verification notes](../odd/tasks/shadcn-sonner.md). **Next:** hosted verification only if requested.

## Instant room codes · 2026-12-14

[Private room](private-online-rooms.md) creation now issues the shared code in the same request. The host clicks the code to copy it. A single ES/EN instruction and a shadcn Progress bar show how to copy and how much of the 15-minute window remains. The server returns the remaining time only to the host, never the plaintext on reload. See `server/private-room-{api,store}.mjs`, `prototype/coast-online.{mjs,css}` and `prototype/components/ui/progress.jsx`.

Passed 95 Node, 66 browser, 9 private-room and 1 simulated production tests. Independent probes checked copying, expiry, replacement and guest privacy. **Next:** verify the hosted lobby only if requested.

## Coast icons · 2026-12-14

The 20 custom interface icons are editable in [Blender](../art/coast-icons.blend). Render the orthographic camera to [the transparent 5 × 4 WebP](../prototype/coast-icons.webp) in the row order in `prototype/coast-ui-kit.mjs`. The game adds the die pips. `prototype/coast.css` embeds the sheet for both web and offline play. Lucide and the board illustrations are unchanged.

Checked all icons, six die faces, and desktop and 320 px layouts. Web, offline and production-mode builds passed, as did 95 Node, 66 browser, 8 private-room and 1 simulated production tests. **Next:** retain the transparent margins when editing the models.

## Coast turn cards · 2026-12-14

[Amber Coast](amber-coast.md) marks the current player's card with a 2 px primary border and `aria-current`. The heading above the cards now says **Your turn** or names the active player. The action panel disappears when empty. See `prototype/coast-panels.mjs`, `coast-app.mjs`, `coast.css` and `coast-online.css`.

Verified both languages, local and private turn changes, and long nicknames at 320 px.

## Room entry and trade controls · 2026-12-14

[Private rooms](private-online-rooms.md) gate Join on code format and disable rejected codes until edited. [Amber Coast](amber-coast.md) drops turn hints but keeps offer terms and scores. **Trade with** includes players, bank and ports. **Have** shows the player's stock. See `prototype/coast-online.mjs`, `coast-panels.mjs`, `coast-trade.jsx` and `coast.css`.

Web, offline and Vercel builds passed with 95 Node, 65 browser, 8 private-room and 1 simulated production tests. The browser checks cover the shared code in four profiles, literal nickname text after reload, and trade amounts at 320 px. **Next:** check a hosted room only if requested.

## Shared room codes · 2026-12-13

The host can send one [room code](private-online-rooms.md#room-lifecycle) to three guests. Each gets an independent seat. Regenerating, starting or closing invalidates the code, and joining does not extend the 15-minute window. A full lobby rejects joins until a seat opens. See `server/private-room-store.mjs`, `server/upstash-room-repository.mjs` and `prototype/coast-online.mjs`.

Web, offline and Vercel builds passed with 94 Node, 60 browser, 5 private-room and 1 simulated production tests. **Next:** check the hosted room separately if requested.

## Stable action feedback · 2026-12-13

**Copy code** shows a Lucide check for 1.5 seconds only after the clipboard write succeeds, without a separate notification. Verified unchanged button bounds at 320 and 1024 px. See `prototype/coast-online.mjs`, `coast-online.css`, `ui/primitives.jsx` and `scripts/private-room-browser.test.mjs`.

Routine receipts stay in history and live regions. See [action feedback](dark-ui.md#action-feedback) for current error notifications.

Stable feedback shipped in `1e95c34`; the copy check shipped in `2204eaa`. Passed web, offline and production builds, 92 Node, 60 browser, 4 private-room and 1 simulated production tests.

## Private room layout · 2026-12-13

Simplified both [private room screens](private-online-rooms.md) in `prototype/coast-online.mjs` and `coast-online.css`. One card stacks create and join around a shadcn Separator. Host actions stay in a row with Close room at the right. Chromium confirmed the layout at 320 and 1024 px; `scripts/private-room-browser.test.mjs` covers it.

Prepared for `main` on 2026-12-13. Web, offline and production builds passed, along with 92 Node, 59 browser, 3 room and 1 simulated production tests. The production test needs the Vercel-mode build, not the default build. **Next:** check the hosted layout separately if requested.

## Coast manual controls · 2026-12-13

Removed the hand count, standings flag, chart title, guide and scale. The **?** tooltip shows the seed. Human moves, trades and resource picks have no suggested defaults. See [chart controls](amber-coast.md), `prototype/coast-panels.mjs`, `coast-app.mjs`, `coast-trade.jsx` and `coast-chart.mjs`. Horizontal road paths had zero-height bounds; all legal roads now use rounded rectangular targets.

Web, offline and production builds passed, as did 92 Node, 59 browser, 3 private-room tests and one local production fixture. Independent Chromium check at 320 px confirmed manual setup and tooltip fit. **Next:** check the hosted build separately if requested.

## Coast interface · 2026-12-12

Prepared for `main` on 2026-12-13: `46065c3` and `10b24c6` include the earlier local game work described below; `1cf61a6` includes the interface changes. The RISKON header now groups **Private multiplayer** and **New island** on room-enabled hosts. Removed the extra shell copy, table tag and footer. Increased the shared type scale to 112.5%, adjusted compact boards, and replaced transient wait text with in-place indicators. See [chart controls](amber-coast.md), [room feedback](private-online-rooms.md), `prototype/coast-pan.mjs`, `coast-panels.mjs`, `coast-online.mjs` and `theme.css`.

Verified web and standalone builds, 92 Node, 56 browser, 3 local room and 1 simulated production checks. Independent local Chromium probes confirmed drag vs. click, room controls, stable delayed start and 320 px fit. No remote deployment. **Next:** preview with `node server/serve.mjs` for multiplayer; the standalone edition is local only.

## Dark UI migration · 2026-12-12

On `codex/shadcn-dark-ui`, [Harbor at night](dark-ui.md) documents the selected global skills, Lyra preset `b1GM7HHdg` and shared shadcn/Tailwind components. Edit `prototype/palette.css` for the only palette. The board renderers still own their geometry and gameplay. Web and offline builds include Space Grotesk locally.

Published the six migration commits to [GitHub main](https://github.com/Matias-DR/colon.io/commit/065587724f0abaabddadeed4a357d2afd1f7fdf0) by fast-forward on 2026-12-12. Verified the production-mode build and private-room fixture against the published source. Vercel deployment of this revision was not checked.

The earlier uncommitted game changes and their overlapping UI integration remain local (see [task log](../odd/tasks/shadcn-dark-ui.md)). Clean checkout: 90 Node and 27/28 browser checks passed. The Atlas case expects the Three Ports entry that is absent from both the clean checkout and pristine `6447b8e`. Full working tree before publication: 92 Node, 54 browser, 2 local-room and 1 production-fixture checks passed.

## Start here: deployable private rooms on Vercel

Use `main` as the production branch of `Matias-DR/colon.io`, with the repository root as one Vercel Hobby project. Vite serves the game and one same-origin Function runs the invitation-only rooms, with encrypted, expiring state in free Upstash Redis. The [step-by-step deployment guide in Spanish](vercel-private-rooms.md) covers connecting the free database, Production-only variables, quotas and a two-browser smoke test. No credentials, cloud resources or deployment were created.

**GitHub:** [`main`](https://github.com/Matias-DR/colon.io/tree/main) is the verified default at `c28c284`. The obsolete `prod` branch was removed after confirming its tip `c9fac6d` is contained in `main`. Vercel settings were not changed; use the guide to select `main` for Production and validate the hosted game.

**Hosted room incident:** The user reported an anonymous `503` before Redis. GitHub `main` advanced to `6447b8e` with static, sanitized Function warnings; the public HTTP contract is unchanged. The clean Node suite passed 90/90, and independent verification passed public-response parity plus a local production build and browser smoke. **Next:** When `6447b8e` is Ready in Vercel, reproduce and read only the `[private-room]` log code under **Production**. The live deployment and the cause of the hosted error have not been verified.

**Local proof:** 88/88 Node tests, normal/Production/Preview builds, 2/2 local-room browser tests, and 1/1 production-build browser test. That last test used two profiles, alternating real handlers and a local model of Redis. The broader browser suite passed 24/25; the missing Three Ports button also fails on the clean baseline. A fresh offline install lacked the Vite tarball, so the clean build used installed dependencies matching the lockfile. **Next:** connect the Free integration and confirm a real invite, turn and reconnect on the production domain; neither hosted behavior nor Redis Lua was exercised here. [Verification record](../odd/tasks/vercel-private-rooms.md).

## Private rooms on the local Node server

Run `npm run build`, then `node server/serve.mjs`. Open the [private room](http://127.0.0.1:8787/online?lang=es) in separate browser profiles to create a lobby, share one code, and play. [Design, privacy boundaries, and hosting instructions](private-online-rooms.md) cover the 2–4 seat limit, server-owned play, and memory-only rooms.

**Evidence:** Node 78/78, production build, existing browser suite 50/50, and new room browser suite 2/2. Independent checks confirmed room isolation, expiry, and HTTPS-origin cookie settings; the Spanish local opening matched the pre-feature build. See the [milestone](../odd/tasks/private-online-rooms.md) for details. **Next:** Configure a dedicated HTTPS origin before testing across devices over the internet. No deployment or live TLS test ran.

## Local and standalone Amber Coast

Open the [Spanish local game](http://127.0.0.1:60230/?lang=es), or open [the standalone HTML](../dist/amber-coast.html) in a browser. If needed, regenerate that file with `npm run build:offline`. The default game now opens on a playable island with three local rivals; the Atlas and its saves are not prerequisites.

The [rules and controls](amber-coast.md) explain settlement, trade, development and victory. **New island** changes the playable coast. Choose a legal site directly on the chart.

**Earlier local evidence:** The independent check passed 65 Node tests, the production build and 50 browser tests, including a visible trade and a match ending at ten points. A separate probe started a new island during a rival turn and confirmed the old turn did not affect the new game. The Spanish opening worked at 320 px in Chromium and Firefox; the standalone file played with networking disabled. A comparison against the old Atlas build was inconclusive because the isolated baseline lacked a Vite file. These checks do not establish competitive balance.

### Earlier route prototypes

## The Tidal Atlas: 69 playable routes

Open the [isolated Atlas preview](http://127.0.0.1:57262/?board=atlas&lang=es), or choose **The Tidal Atlas · 3 players** from the setup screen. The [Atlas rules](tidal-atlas.md) cover 42 sites across six districts, two-leg caravans, tidal shortcuts and dry alternatives, three markets, and a separate local save. The older preview was left running.

**Verified:** 11 Atlas Node and 4 Atlas Chromium checks (including a full 36-turn match and reload), plus 320 px zoom/keyboard travel in Firefox and WebKit. Legacy Node passed 22/22. Legacy Chromium passed 42/42 on the isolated repeat after an initial 39/42 run. A matched comparison saw no differences in old game state or save bytes. The [milestone](../odd/tasks/tidal-atlas.md) records commits and evidence.

**Next:** Play with three people rotating seats. Measure whether open crossings earn useful tolls, whether any ferry dominates, and whether twelve rounds feel right. The dry-vs-shortcut replay was a pacing signal, not competitive balance evidence. Online play was not added.

## Three Ports: playable shared board

Open the [local Three Ports preview](http://127.0.0.1:51533/) and choose **Three Ports · 3 players**. The [new board](three-ports.md) has three delivery points, each with a contested crossing and a dry two-action trail. Choose a port or click a path on the map. The token follows that path, trail cargo stays marked, and arrivals increment the selected port's total. The classic board and its saves are unchanged.

**Verified:** Node **22/22**, independent Chromium **42/42**, and an independent save probe: v1 bytes matched; a v2 paid delivery restored without losing the destination or paying twice. The live preview was tested in Spanish with a delivery to Grain Market and cargo still traveling toward Lock Wharf.

**Next:** Test with three people rotating seats and opening tides. The board is complete for local play; competitive balance and online play are not verified. Rules and toll coverage are committed; the UI stays in the working tree because integrating it depends on previously uncommitted changes.

## Classic estuary artwork

The [versioned chart](../prototype/estuary-terrain.mjs) adds a seeded hex landscape with tidal flats, a ferry channel, and a dry ridge. Tide changes the terrain palette and crossing availability; the active base and revealed crossing controllers are marked on the board. The route topology, rules, and saved matches are unchanged.

**Try it:** Rebuild on a separate loopback port using the [preview instructions](../README.md#play). Choose **3 players on one device**, select a crossing, and roll into high tide to see the Ford close without changing hands.

**Verified:** Node **18/18**, production build, and Chromium **40/40**. Chromium, Firefox, and WebKit drew identical terrain and passed the 320 px high-tide check. In 12 paired cold starts against the pre-map build, transfer grew from 38,861 to 40,560 bytes, and time to the first accepted move went from 963 to 1,030 ms p50. No dependency, preview, or publication changed.

**Next:** Play with three people rotating through A/B/C before making competitive balance claims. The opening disadvantage for C remains a rules question; the chart does not add online play.

## Local match recovery

The local v0.1 game now saves confirmed state automatically in both modes. Reload the same preview URL in the same browser, then choose **Continue / Continuar**. A match keeps its seat order, public totals, tide and history through the final result. A contest interrupted before reveal goes back to the last public state; its private choices are not saved. Starting another match asks before replacing a valid save.

**Try it:** Use the [local preview instructions](../README.md#play) on a separate loopback port to leave an existing save alone. Resolve a move and a tide roll, reload, Continue, compare the current turn and history, and play to the 12-turn result. For an isolated automated run, use `npm test`, build with `npm run build -- --outDir <directory>`, and set `COLON_WEB_ROOT` to that directory for `npm run test:browser`.

**Verified:** Node **16/16**, isolated production build, and independently run Chromium **39/39**. Both reloaded matches finished all 12 turns with no duplicate events. The six focused checks also passed after adding the independent probes for unchanged save bytes and an oversized invalid record. See the [milestone log](../odd/tasks/local-match-recovery.md) for commands and evidence. The engine/codec is committed as `d05519d`; the UI and browser checks remain in the working tree with the previous local history and playback changes. Nothing was published.

**Next decision:** Whether to adopt the tested Ridge Road escort in both local modes. The experiment does not change a regular match or a save.

## Opening competitiveness: one trial qualifies; v0.1 unchanged

The [Ridge Road escort](../odd/tasks/opening-competitiveness.md#l13--escort-passes-the-paired-screen-not-an-approval) allows the player who started without a crossing to deliver fresh cargo in one action for 1 strength while they control neither crossing. It does not grant coins or control. Starting strength covers at most three escorts without recruiting, so a fourth delivery still needs another route.

Run `node scripts/opening-balance.mjs escort`. Across 19,601 paired tide paths per policy, the crossing-first profile raised C from 2 to 4 mean deliveries and from 0% to **6.17% outright wins** (10,923/177,147). Delivery-first raised C from 3 to 4 deliveries but still produced no wins. A/B kept their mean deliveries; paid passage was still used in every modeled match. The previous strength, toll waiver, and one-turn detour trials remain out. The candidate is isolated in the replay harness, not the local game.

**Verified:** Opening harness **12/12**, unchanged prior CLI results, Node **16/16**, isolated Vite build and independent Chromium **39/39** across both modes. The independent refusal probe confirmed that three escorts use up starting strength and a fourth is rejected without changing state. No current preview or save was touched.

## Tide die

After the first turn, the current human player can throw the tide die or wait eight seconds for it to roll automatically. This works in solo and shared-device modes. The [one-shot timer](../prototype/tide-roll-window.mjs) doesn't run during earlier playback, and the deadline never applies to choosing a move. Solo rivals still roll automatically.

The [six-faced die](../prototype/turn-playback.mjs) travels across the board, tumbles, and bounces rather than spinning in place. The numeral appears when it lands; the tide and gates follow. The standard build shows a stationary final face with reduced motion. Playback and Skip preserve the same engine roll in the localized history. No dependency, draw rule, or scoring rule changed.

The original throw passed an independent check of both [specs](../odd/tasks/tide-die-throw.md). Commit `8bebaf2` holds the timer and backward-compatible solo seam; the verified UI integration remains in the working tree to keep prior local UI changes out of the commit.

The demo preview uses the explicit [tide-die demo build](../README.md#verify), so the throw still plays when the Codex browser requests reduced motion. The two prior live previews (51295 and 60364) were stopped at the user's request. The new regression failed on the previous rendering (all four animation tracks missing), then verified travel, tumble, rebounds, and the landed face and numeral. Both builds, Node 12/12, and Chromium 33/33 passed.

## Current bilingual copy

The [English and Spanish copy](../prototype/i18n.mjs) uses **Deliveries / Entregas** and **+1 Delivery / +1 Entrega** on the scoreboard and reward. The goal, help, event history, and results use the same terms. A Ridge Road trip counts only when cargo reaches the Market. The [paper rulebook](paper-rulebook-v0.1.md) uses the same language; the rename did not change scoring or rival behavior.

The isolated build passed all 122 English/Spanish message checks, engine 9/9, and [Chromium 28/28](../scripts/browser-check.cjs). The four focused checks failed on the old text and passed on the new copy. Fresh Chromium verified the tally and reward in both languages at 320 px. The [pre-rename preview](http://127.0.0.1:63977/) and any open matches there were left intact.

For a current preview, rebuild the working tree using the [README](../README.md#play) and serve it from a separate port.

## Previous v0.1 preview

The [previously verified local v0.1 preview](http://127.0.0.1:51401/) predates this copy pass.

## Solo balance: C trails

The current [engine](../prototype/game.mjs) and [rivals](../prototype/solo.mjs) were run headlessly from `0206a59`, with no game changes. For each seat driven by the comparison policy, 19,601 distinct tide paths cover all 177,147 equally likely sequences of 11 fall/stay/rise rolls. Equivalent paths at the tide limits count with their full probability.

| Evaluated seat | Wins | Avg. contracts | Avg. coins | Wins by contracts / coins / order |
|---|---:|---:|---:|---:|
| A | 59.1% | 3.12 | 2.16 | 70,914 / 0 / 33,799 |
| B | 69.6% | 3.37 | 1.84 | 123,270 / 0 / 0 |
| C | 0% | 2.99 | 0.46 | 0 / 0 / 0 |

C starts without a crossing, pays for immediate delivery, and receives no tolls because rivals never ask. C tied for most contracts and lost on coins in 84.4% of the delivery-first scenarios. Capturing the Ford instead of paying on turn one lifted C to 22.8%; prioritizing the Ferry instead yielded 22.2%. With the Ford, 30,717 of 40,443 wins came down to turn order. This covers all tides under the tested policies, not all possible strategies.

**Replay.** Inject the same rolls with `createGame({ rollDie })` for each `createSoloMatch(game, seat)` and let `solo.advance()` run the rivals. Finish any pending Ridge Road load, otherwise use an open owned crossing, then try an affordable rival passage (Ford before Ferry), then start Ridge Road or recruit if it is the last round. Defend with up to 2 strength. For `1,3,5,5,3,1,3,1,5,3,5`, the delivery-first run for C ends A **3/5**, B **2/3**, C **3/1** (contracts/coins): A wins on coins. Under the same rolls, a turn-one Ford capture with 3 strength instead gives all seats **2/3**: C wins on order.

`npm test` passed 9/9. Browser and performance checks were not repeated for this headless diagnosis.

Both scripted solo openings also passed the 12-turn [Chromium replay](../scripts/browser-check.cjs).

## First-passage experiment: keep v0.1

The experiment waived the first accepted toll only on completed delivery for the seat starting without a crossing. Refusal and unused quotes did not spend it. The same 19,601 paths per seat and policy reproduced the baseline exactly; results for A and B were unchanged.

| C opening strategy | v0.1 win rate | Waiver win rate | Additional wins decided by |
|---|---:|---:|---|
| Deliver first | 0% | 1.95% | 3,454 contracts |
| Capture the Ford on turn one | 22.83% | 39.14% | 28,887 turn-order tiebreaks |

Delivery-first C still tied for most contracts and lost on coins in 93.5% of weighted cases. The extra wins after capture were entirely due to the last tiebreak, not more contracts. Do not adopt the waiver on this evidence. The engine, rivals, UI, and official rules are unchanged. For a winning delivery-first replay with the waiver, use `1,1,1,1,1,1,1,5,3,5,1`: C goes from **3/0** to **4/0** (contracts/coins), while A stays **3/6** and B **3/3**.

## What changed

- The [board-first milestone](../odd/tasks/board-first-match.md) places the mode chooser over the full map. Playback uses stable seat colors and labels such as **+2 fuerza**. History sits to the right of the action dock on wide layouts.
- The bilingual log uses chronological public receipts in both modes: passage replies, deliveries, detours, recruits, tides, and revealed contests. It does not expose future solo actions or pending bids. **Skip animation** shows the resolved entries without duplicating them.
- [Board playback](../prototype/turn-playback.mjs) still takes about 1.1 seconds to reach the Market, then keeps the contract label fully visible for about 1.2 seconds. Other notices also linger. Reduced motion keeps route travel and uses stationary fades for decorative cues. The [v0.1 rules](paper-rulebook-v0.1.md) and rival policy are unchanged.
- Animation badges use larger, bolder type and larger seat and cargo icons. **?** opens the same bilingual rules text in a modal; **Close** and **Esc** both dismiss it.

## Verification

- Chromium verified the modal and the Spanish delivery badge at 320×640 and 1334×595. The mobile help control stays above the player cards, the reward fits within the chart, and keyboard dismissal returns focus to **?**.
- Fresh isolated production build: `npm test` **9/9**, `npm run build` **passed**, and `npm run test:browser` **27/27**. The suite covers both paired solo replays, complete matches, the opening board at desktop and mobile sizes, history order, privacy, language changes, and match reset.
- The cold-load probe had timed out on the current start screen. The [updated benchmark](build-comparison.md#current-prototype--5-december-2026) now works on both layouts, with independent verification of the accepted recruit and legacy output. The current board transfers **34,415 bytes** and reaches its first accepted move at **888 ms p50** under the lab profile. No preview or live game was replaced.

## Local v0.1 close

The [local v0.1 verification](../odd/tasks/close-local-v01.md) recorded identical builds, Node 9/9, Chromium 27/27, cold-load probe 12/12, and passing diff checks. General balance is still unproven; publication and online play remain out of scope.

- [x] Test one toll-free authorized passage. Keep v0.1; the experiment does not support adopting the waiver.
- [x] Re-verify the current static build and browser acceptance and refresh the production comparison.
- [x] Add both paired solo browser replays and verify the isolated previews.
- [x] Verify the final local build and record the closure evidence.

## Local tooling

Installed the 46 [Game Studio skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e) with `npx` in Codex's user-level `~/.agents/skills`. All 178 files matched the pinned source, and the local skill index includes all 46. No game behavior or next task changed.

Installed [`build-procedural-hex-world`](https://github.com/clingsz/hexmap/tree/20b76b22faea2b6c9af4b5a2a46d59b30a0cd653/skills/build-procedural-hex-world) and [`design-procedural-gen`](https://github.com/fcsouza/agent-skills/tree/a06a4d1201b5c6f9e718d6d37f0e7c53f863248a/plugins/game-dev/design/procedural-gen) in the same user-level directory. All 86 files matched the pinned Git blobs, and both entries appear in the refreshed 87-skill index. The second pin preserves the name requested from Skills.sh; upstream now publishes `procedural-gen`. No bundled scripts or game checks ran; the next game task is unchanged.
