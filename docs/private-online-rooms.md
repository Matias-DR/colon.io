# Private online Amber Coast

The server runs the existing two-to-four-seat Amber Coast rules. Players open `/` or `/online` on separate browsers, join with a shared room code, and play the same island. The browser submits a move, not a score, a die result, or a state. This document describes the single-process server; see [Vercel Hobby deployment](vercel-private-rooms.md) for the stateless Function and Redis-backed mode.

The lobby opens directly. A pending request dims and disables the action in place. If the server is unavailable, the lobby reports that it is retrying. The turn desk shows activity during a move or reconnect.

Enter an optional **Nickname** before creating a room or joining with a code. Other players see it in the lobby and during play. After you successfully create or join a room, this browser profile remembers your nickname and fills it in next time. You can edit it or leave it blank when entering a room to forget the saved name and use the default seat label. If browser storage is unavailable, the field starts empty.

**Join room** stays disabled until the invitation has 24 characters using letters A–Z, a–z, digits, hyphens or underscores. The server checks availability on submission. If the code has expired, was replaced or the room is full, edit the field before trying again.

The entry card places a horizontal separator below the shared **Nickname** field. The **Create private room** button comes next, followed by **Or join with a code** and the code field.

The host can click the code to copy it or choose **Copy link** to share `/online/<code>` on the current origin. Both buttons show a check for 1.5 seconds after a successful copy. If clipboard access fails, the code or link is selected for manual copying. Instructions and errors use [Sonner toasts](dark-ui.md#action-feedback).

Opening the link replaces the path with `/online` and joins the room automatically using the saved nickname or the default seat label. An existing seat takes priority, even if the link points to a different room. If the server rejects the invitation, the entry form shows the code so you can correct it. The browser won't retry a rejected invitation on its own.

To choose a different nickname before joining, open `/online` without the link, enter the nickname and code, and select **Join room**.

The bar under the code starts full and empties over 15 minutes. At zero the code disappears. **Regenerate code** starts a fresh countdown. **Start match** stays next to it, with **Close room** on the right.

The lobby shows **Match rules** to every seat. The host uses **Edit rules**, then **Save rules** or **Cancel**. **Reset defaults** only changes the draft. Starting is disabled in the editor. A join does not discard the draft, but the limit cannot go below the new seat count. Reusing an island seed reproduces the map, not the dice, deck or thefts.

## Design decision

Use same-origin HTTP and short polling for a turn-based game. A single in-memory Node process owns room membership, match state, revisions, and cryptographic randomness. One synchronous check-and-apply operation per request commits a move only at its expected revision. A retry at the same revision cannot apply twice; the browser refreshes rather than resending an uncertain move. No peer discovery, accounts, database, or third-party backend. WebSockets would reduce polling delay but add a connection and subscription authorization lifecycle; peer-to-peer would put hidden state or authority on a player device.

**Optimistic rendering.** The existing `fetch` controller in `coast-online.mjs` owns the confirmed room and at most one pending move. It cancels a pending read before writing and pauses polling during the write. The board uses imperative DOM rendering with some React controls. A separate TanStack Query cache would duplicate room ownership without removing the need for a seat-specific preview.

`coast-preview.mjs` projects placements, known costs, discards, bank trades, development card use and offer changes onto a copy of the seat view. It does not run the match engine. The clock, legal actions, revision, scores, hidden outcomes, journal, sounds and harvest receipts use confirmed data only. No second move is allowed during the preview. The write's final repaint drops the preview even on a same-revision rejection. A new snapshot replaces it; a lost reply triggers a read, not a retry.

| Data | Who can see it |
| --- | --- |
| Seat numbers and optional nicknames, island seed and layout, roads and buildings, dice, phase, actor, public score, outcome, abbreviated move journal | Current room members |
| Exact resources, development-card holdings, score before public reveal, and available moves | Their seat only; moves only when acting |
| Remaining discards (`match.state.discardRemaining`) | Active discarder only, during the discard phase. The queue is never sent. |
| Pending trade terms | All seated players for open offers; only the two participants for legacy directed offers. Never in the journal |
| Unplayed deck, bank inventory, random source, other players' session credentials, internal engine state | Server only |

A player may infer some information from public play. The server does not promise anonymity from the service operator, end-to-end encryption, or privacy if a participant shares their screen or code.

## Room lifecycle

- The host opens a lobby and shares its code privately with up to three guests, subject to the configured seat limit. Each guest joins with an independent session. Anyone with the code can take a free seat, including a vacancy left by a departing guest. A full lobby refuses new arrivals.
- Nicknames are display text, not credentials. On the server they live only in the room session, including in the encrypted Redis snapshot on Vercel. The browser saves only your own nickname in `localStorage` under `riskon.coast.v1.nickname`, independently of the room and its code.
- A code lasts 15 minutes from issuance, not from the last join. **Regenerate code** invalidates both the old code and its link without affecting seated players. Reloading restores a seat but not the plaintext code; the host can generate a replacement.
- Both entry methods submit the code in the same POST body. A link also sends it in the initial page request, which may appear in hosting or proxy logs even after the browser clears the path. Share links privately. Use manual entry to keep the code out of URLs.
- The room closes immediately when the last person leaves, regardless of who created it. If everyone disconnects instead, the room closes after **30 seconds**, in the lobby or during play. Reopen the game in the same browser before that deadline to resume. One connected member keeps all remaining seats available.
- In the lobby, **Leave room** frees your seat. If the host leaves this way, the first remaining player becomes host. **Close room** still closes the lobby for everyone.
- The host starts when 2–4 people have joined, up to the configured seat limit. Start freezes the settings, revokes any outstanding code and locks membership. Anyone who confirms **Leave match** loses access. Their seat stays in turn order under the normal clock; nobody can take it. Host controls do not transfer during a match. Only the host can confirm **Leave and close room** for everyone. There is no bot substitution or cross-device recovery.
- The server measures presence from the last authenticated member poll or accepted room change. A background tab polls every 10 seconds while the browser allows it; a suspended device can lose contact. Polls do not change the revision or reset a turn.
- Connected matches have no age limit. A lobby still expires after 30 minutes without a successful change or eight hours from creation, whichever comes first. After a win, the result remains available for up to 30 minutes after the last change. Polls do not extend these limits. The local in-memory server loses rooms on restart.
- The app does not retain IP addresses, write access logs, or emit tracking events. This milestone caps the single process at 64 rooms, 4 KiB per API request body, and 24 journal entries per match, with separate bounds on reads, writes, and admissions.

## Local run and deployment boundary

```sh
npm run build
node server/serve.mjs
```

Open `http://127.0.0.1:8787/`. `npm run preview` starts this same room server. Use a second browser profile or private window to join; tabs in the same profile share a seat. Set `RISKON_WEB_ROOT` to serve a build in another directory and `RISKON_PORT` to choose a different loopback port.

For internet play, keep the Node listener on loopback. Set `COLONYWAR_PUBLIC_ORIGIN` to the exact HTTPS origin of a dedicated hostname, and terminate TLS at a reverse proxy on that host. Preserve the original `Host` and `Origin`; the app does not trust forwarding headers. Redirect HTTP to HTTPS at the edge, set HSTS, cap connections and per-client rates, and disable caching and logging of cookies, bodies, and authorization headers. Do not share the origin with untrusted content. Proxy setup and public deployment require a separate authorization and are not part of local verification.

## Conquest commands

Conquest adds public `state.military`: garrisons, tile control, sieges, orders,
reinforcements, Dominion and the last battle. Military journal actions include
their public vertex or source, destination and count. Attack and siege entries
also include resolved battle dice and outcome. Other seats' hands remain
private. `reinforce`, `recruit` and `muster` take a numeric `vertex`.
Only `reinforce` also accepts an optional integer `count` from 1 to 3
(default 1), limited by the remaining grant and free space at the base.
The whole placement produces one journal entry. `march`,
`attack` and `siege` take `from` and `to` IDs (`v0` or `t0` style) and an integer
`count`. Only legal commands for the acting seat are accepted.

## Interface v1

Send `leave` with `individual: true` to leave only your own seat. Without that field, `leave` retains its original behavior: the host closes the room and a guest leaves individually. The final departure removes the room, its invitation and all seat records.

The host may send `configure` in the lobby with the full `settings` object and the current room revision. Guests can read settings but cannot change them. A seat limit below current occupancy is rejected; existing codes remain valid until expiry or replacement, subject to the new limit. Settings cannot change after start.

| Setting | Default | Allowed values |
| --- | --- | --- |
| `mode` | `conquest` | `conquest` or `classic` |
| `maxPlayers` | 4 | Integer 2–4 |
| `turnSeconds` | 90 | Integer 15–300 |
| `victoryPoints` | 10 | Integer 5–15 |
| `discardLimit` | 7 | Integer 3–20 |
| `playerTrades` | true | Boolean |
| `seed` | null | Null for a random island, or integer 0–4294967295 |

Room views include the full settings object. Older stored rooms without settings or with the six pre-mode settings restore as Classic; malformed settings fail restoration. The selected mode freezes at start and must match the restored checkpoint. Match deadlines use the configured duration and survive serverless restores.

`GET /api/v1/private-room` returns `{room:null}` without a valid seat or `{room,csrf}` for the current seat. The API denies cross-origin reads and writes and sends `no-store`. `POST` requires JSON and the exact configured origin. Create takes `{type:'create'}`; join takes `{type:'join',invite}`. Every other request includes `roomId` and the current nonnegative integer `revision`, plus the `X-Riskon-CSRF` header from the seat response. Operations: `invite`, `configure`, `start`, `leave`, and `move` with an additional `action` object. No command accepts a seat or a game state from the browser. The auth cookie is host-only, `HttpOnly` and `SameSite=Strict`; public-origin mode also applies `Secure` and the `__Host-` prefix. Use a dedicated public hostname, not a shared hostname on another port.

Create and join also accept an optional `nickname` string (up to 20 UTF-16 code units, matching the input's `maxlength`). The server trims surrounding whitespace and treats a blank value as absent. Invalid types, excessive length, control characters, bidi controls, line/paragraph separators or unpaired surrogates return `400 invalid_nickname` without taking a seat. When at least one player has a nickname, the room view also includes `nicknames`, an array in seat order with `null` for unnamed seats.

Success is `{room,csrf}` (only `create` and `invite` add the plaintext `invite`; leave returns `{room:null}`). A room view is `{id,revision,status,host,seat,playerCount,settings,inviteRevision,match}`. Only the host sees an active code's issuance revision and the optional `inviteRemainingMs` used to sync the countdown. Otherwise `inviteRevision` is `null` and the remaining time is omitted.

`status` is `lobby` or `match`; `host` indicates the viewer, and `match` is null until start. The match view is `{seed,state,legal,journal}`; `state` contains public engine rendering fields and only the viewer's `resources`, `development`, and `points`. `winnerPoints` is public when the game ends. Legal commands are scoped to the viewer. During an open offer, the turn owner remains the actor while each other seat may reply once. Journal entries contain `{number,actor,a}` and `dice` for a roll; `a` contains a type and a public target seat only when applicable. Offers have no terms in the journal.

A move with `{type:"discard-set",cards:{wood:3,ore:1}}` submits the active player's entire remaining discard in one revision. The server checks each quantity against the hand and the sum against `discardRemaining` before transferring any cards. Only the action type is logged. Single-card `discard` moves remain legal for older clients and automatic turns.

A move with `{type:"offer",give,get}` opens one trade for the table. Each rival can `decline` or, with enough cards, `accept`. No cards move until the author sends `{type:"confirm",player}` for an accepting seat. The author can instead `pass` with that player number or `cancel` the entire offer. No remaining candidates or turn expiry closes it without payment. The usual revision check applies to every reply. Old directed requests and saved offers remain private and also require confirmation.

An active match also includes `turnRemainingMs`, the server's remaining configured turn budget. The deadline survives reconnects and serverless restores; polling does not reset it. A setup settlement and its road share one budget, including when the next setup turn belongs to the same seat. Actor changes, discards, pirate placement, free roads and offers do not restart the clock. At expiry the next authorized poll or mutation resolves only required legal actions, declines pending offers and ends the turn; it never purchases optional items. A late move receives `stale_room`. Concurrent expiry attempts use the same revision/CAS protection as moves. A turn timeout never closes the room.

Errors carry `{error}` only. `invalid_request` (400/413/415), `forbidden` (403), `invite_unavailable` (404), `stale_room` and `action_unavailable` (409), `rate_limited` (429), `capacity` (503), and `server_error` (500) do not include internal state or credential material. An invalid, expired or revoked invitation and an attempt to join a full room return the same response.

Code review focus: [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
