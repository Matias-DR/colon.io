# Three Ports: the playable multiplayer board

Three local players can deliver to any of the three ports. Tap a port to highlight its approaches, or select a route directly. A usable crossing takes one action. A dry trail takes two actions and keeps its destination even if the tide changes.

| Delivery point | Controlled crossing | Closed at | Dry approach |
|---|---|---|---|
| Grain Market | Upper Ford (A) | High tide | Market Trail |
| Harbor Depot | Harbor Ferry (B) | Low tide | Harbor Trail |
| Lock Wharf | Lock Bridge (C) | Middle tide | Lock Trail |

The Lock Bridge lifts for boat traffic at middle tide. Each seat begins with one crossing. An opening die sets Low on 1–2, Middle on 3–4, or High on 5–6. Later tide rolls work as in the [classic rules](paper-rulebook-v0.1.md). Opening access is symmetric across the three possible tide states; this is not a claim about win rates.

## Use the board

1. Each seat can reach the common Junction without spending an action. Pick the port and a starting route.
2. Deliver free on an open crossing you control. For an open rival crossing, ask for passage or contest control in the same way as the classic game.
3. If using a dry trail, start the load now and finish it on the **same trail** on a later turn. Contesting or recruiting does not cancel it. Only the arrival counts as a delivery.

The match still lasts four rounds with turn order C, A, B. Win by total completed deliveries, then coins, then turn order. The per-port counters show where the deliveries arrived, not a separate score.

## Compatibility

The map is a fixed graph, not a terrain-generated movement grid. The same versioned route data provides each route's identity, endpoints, controller, and closed tide. A saved Three Ports game records its layout version and replays confirmed events when loading. It does not change the classic board or any v1 save.
