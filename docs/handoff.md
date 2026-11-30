# Current handoff

**Play either mode in the [new local preview](http://127.0.0.1:63506/).** It opens directly on the estuary with the mode chooser over it. The preview serves a separate build; existing previews and player matches were left untouched. If the server stops, [launch a separate HTTP preview](../README.md#play) without overwriting a build you want to keep.

## Player feedback

On the previous build, the player could deliver but found the interface more like an office board than a game. Having decisions in one place helped when changing plans. The result was not clear. No exact round, tide, or score was reported.

A later screenshot showed the opening mode chooser beside a small, boxed map. The player then asked for a next-chat brief to continue through a substantial milestone.

The player has not yet tested this build.

## Verified independently

- `d9e06a3`: the map occupied 16.9% of the 1334×595 baseline and 14.3% at 360×640. The actual SVG and water now fill both viewports before either mode is selected, including on the exact preview URL.
- `589ebdb`: played all 12 turns in both modes from the board. Public totals, route selection, and one action dock stay visible. The winner and deciding rule appear together without scrolling. The solo match exercised the coin tiebreak; the shared paper match ended with A winning on contracts. Further checks covered seat order and the solo contracts result.
- In the shared handoff and solo defense, EN/ES changes kept the turn and public totals intact. Pending commitments stayed private until reveal and route controls did not interrupt the handoff. Independently checked in fresh Chromium; the player's match was not replayed.
- `npm test` **9/9**, `npm run build` **passed**, and `npm run test:browser` **13/13** in both the working snapshot and an archive of the committed code. Vanilla Vite, the [v0.1 rules](paper-rulebook-v0.1.md), and the two automatic rivals are unchanged. The preview uses the separate local Riskon.io naming edits. See the [milestone log](../odd/tasks/board-first-match.md) for evidence.

## Next playtest

Finish one human match and identify the winner and deciding rule from the board. If anything is unclear, note the first turn, tide, route, and what the action dock showed. Balance and the [production comparison](build-comparison.md) were not rerun. Larger maps and a second market remain outside the milestone.
