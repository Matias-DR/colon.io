# Amber Coast: play a procedural island
Outcome: replace the default tide-and-delivery game with a locally playable, original implementation of the Colonist base loop, on a new island each match.
Branch: `codex/amber-coast` from `f14aabd`; local only, ask-on-risk on publication. Forecast: ~2,000 authored lines. Runners: Node 24 tests, Vite production build, isolated Playwright browser.

## Specs

- S1 — "podriamos copiar y pegar las reglas y la jugabilidad de colonist?" The accepted target is the [base game](https://colonist.io/catan-rules/), independently written and drawn: initial placements, dice production, voluntary trade, roads, settlements, cities, robber, development cards, awards and victory at ten. Check legal moves and play a match to a real result. No external assets or service from Colonist.
- S2 — "y que los mapas tengan armado procedural para que siempre sean diffs". Generate playable geography, not a background or a single shuffled fixed board. Check repeatable explicit seeds, varied connected coasts, ports and legal opening positions, and the new-island action.
- S3 — "no me importa el atlas ni las partidas guardadas, dale play al cambio en iteracion continua, quiero por favor ver resultado". Make the new game the primary local experience, not another old-mode menu item; verify it in the browser and leave a playable local address. No save migration, online service or publication is required.

Implementation assumptions for this iteration: four seats, one person and three local rivals; one connected 19-hex island per match; English and Spanish as in the existing client. Visible choices beat decoration; the new game should be playable without accounts, another device or a manual. These are implementation choices, not additional user requirements.

**Shared interface for parallel independent units** (IDs are zero-based array indices; no cyclic imports):
- `coast-shared.mjs`: `RESOURCES` in order wood, brick, sheep, wheat, ore; `randomStream(seed)` returns an independent zero-argument random function in [0,1); `shuffled(values, random)` returns a copy. Use these for shared ordering and randomness, not a second implementation.
- `coast-map.mjs`: `generateIsland(seed)` returns `{seed,signature,tiles,vertices,edges,ports}`. Tile: `{id,q,r,x,y,resource,number,vertices,edges}` (clockwise corners; desert/0). Vertex: `{id,x,y,tiles,edges,neighbors}`. Edge: `{id,a,b,tiles}`. Port: `{edge,resource}` (null=3:1). Coordinates are projected SVG units with circumradius 50. Signature identifies at least the coast up to translation, rotation and reflection; the new-game controller avoids previously seen shapes. Generating a specified seed must be stable. Check physical resource/number mix, separated red numbers, disjoint coastal ports, enough nonadjacent useful starting sites.
- `coast-rules.mjs`: `createMatch(board,{players=4,random=Math.random}={})` returns `{board,state,legalActions(),act(action)}`. State is live; rejected actions return false without mutation. `phase`: setup-settlement, setup-road, roll, main, discard, robber, steal, offer, free-road, finished. `turn` = current turn owner; `actor` = required input seat; `turnNumber` starts at 1. `players[]`: id, resources (dictionary of five counts), points (actual), publicPoints, knights, development (dictionary of held counts). `buildings[vertex]` null or {owner,kind:'settlement'|'city'}; `roads[edge]` null or numeric owner. `robber` tile ID; `dice` null or [a,b]; `bank` resource counts, `winner`, `longestRoad`, `largestArmy` null or owner. `offer` null or {from,to,give,get} (give/get resource-count dictionaries from proposer's perspective).
- Exact commands from `legalActions`: settlement {vertex}, city {vertex}, road {edge}, roll, end, buy, knight, road-building, plenty {first,second}, monopoly {resource}, discard {resource} (one card), robber {tile}, steal {player}, bank {give,get} (resource strings), offer {player,give,get} (bundles), accept, decline; the command tag is `type`. Offers can cover arbitrary legal nonoverlapping bundles; representative 1-for-1 legal offers may be enumerated. An opponent decides before any exchange. All UI and AI go through these public commands. Development kinds: knight, road-building, plenty, monopoly, vp.
- `coast-chart.mjs`: `renderIsland(board,state,{lang='en',kind=null,targets=[],hint=null}={})` returns original standalone SVG markup. kind is vertex, edge or tile for the current action; targets are numeric IDs; hint optionally highlights one ID. Interactive choices expose `data-kind` and `data-id` plus accessible labels, roles, and keyboard activation via the controller. No engine or generator import. `coast-chart.css` is scoped to the chart. The chart consumes the same topology and ownership; never derive a second movement graph.
- Rivals and UI: public game commands only; no opponent private hands to score builds or select robber victims. Local one-seat interaction plus stepwise autonomous rivals; a seed is displayed and can be replayed without restoring a save. Visual direction: an engraved nautical board on teal water, ochre and parchment accents, richly illustrated readable terrain and clearly shaped pieces. New UI text belongs to Riskon.

## Tasks

- T1 · S2 · delegated / active · procedural graph + generator tests, independent data output · commit pending.
- T2 · S1 · delegated / active · turn/economy/score rules + rule tests against an independent graph fixture · commit pending.
- T3 · S2,S3 · delegated / active · illustrated interactive map and chart checks against a contract fixture · commit pending.
- T4 · S1,S3 · inline / active · playable local rivals and full-match simulations via legal commands · commit pending.
- T5 · S1–S3 · inline / active · default entry, controls, trade, browser checks, local preview, rules and handoff · commit pending.

## Log

- L1 · "el juego actual no me gusta, podriamos copiar y pegar las reglas y la jugabilidad de colonist?, y que los mapas tengan armado procedural para que siempre sean diffs"
- L2 · 2026-12-07 · "no me importa el atlas ni las partidas guardadas, dale play al cambio en iteracion continua, quiero por favor ver resultado"
- L3 · Public rules and existing startup inspected. The current route game is not a migration target. Preserve unrelated dirty files; no reset, publication, or remote work. The generator, rules and SVG are independently testable from the fixed interface and own disjoint files; the parent owns git, shared contract, bot and browser integration. RDD is globally OFF; ordinary verification still applies.
