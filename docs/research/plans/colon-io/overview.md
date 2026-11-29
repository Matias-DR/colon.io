# Colon.io — test repeat play with existing groups

**Product hypothesis:** a short competitive convoy game, not a reproduction of Colonist or CATAN. When the tide changes, today's profitable route can become tomorrow's bottleneck. Start with an invitation-only web game for 2–4 people, one original board and roughly 20–30 minutes per match.

[Architecture](architecture.md) · [Roadmap](roadmap.md) · [Commercial rationale and costs](../../research/game-opportunities.md)

## MVP game loop

Read the current and next tide → spend a small action budget to improve a route, deliver cargo or pass → score completed public contracts → repeat for six rounds → show a result and rematch prompt.

The first rule draft assumes one 14–18-cell graph with capacity-limited route edges, three cargo types, a small contract deck and public state. Tides change the useful edges, not resource draws copied from the reference. A submitted shipping action includes the proposed connected route; the server checks legal edges, capacity, cargo and turn. Exact values, presentation and tiebreak order are playtest variables, not specifications already accepted.

## MVP scope and exits

| Included | Product acceptance |
|---|---|
| Start and join through a private invite, seat identity and ready status | 2, 3 and 4 participants can start from separate browsers, including touch devices. Leaving the browser and rejoining the same seat preserves ownership. Duplicate clicks do not create extra seats. |
| Accessible board and public game log | Every essential action can be reached without relying on color, pointer or animation. Display the target, effect and legal reason before/after each move. Show a countdown without assuming client time is authoritative. |
| One playable ruleset with results and rematch | A complete match hits a terminal state exactly once, all seats see the same public result, and rematch starts clean with new state. Closed/expired rooms have explicit recovery screens. |
| Resume, turn deadline and disconnect behavior | Reconnect to authoritative version after a refresh/network drop; grace does not block play indefinitely. Deadline/pass rules are clear and enforced exactly once. Committed moves survive app restart in staging. |
| Cohort feedback | Record aggregate joins, completions and organizer return; no recordings or marketing contact without explicit opt-in. Ask a few groups to replay without staff facilitation. |

**Excluded:** public matchmaking/rating, bots beyond internal test drivers, open chat, spectators, direct negotiation, season passes, accounts/cross-device identity, storefront, complex campaigns, voice, 3D, native app and copies of protected assets. Hidden event/contract types can come later; the server's projection boundary is still tested now. This keeps the beta support load within solo capacity.

**Production:** One palette and original visual language for docks/lanes/tides, a legible icon set, five short audio cues, concise original rules, and clear mobile layouts. D3 helpers and Lottie/Anime.js are optional; native SVG, CSS and the DOM are sufficient in principle. No runtime assets are loaded from Openverse or any AI service.

**What would make this worth building?** An audience with recurring game nights and repeat hosts. Baseline target: at least 75% match completion among recruited groups and at least four of 8–12 groups independently arranging a second session within two weeks. A viable tech slice without this signal is not authorization to build matchmaking.
