# Riskon.io workspace

**[Amber Coast](docs/amber-coast.md)** is the primary game: settle a procedural island, trade with three local rivals, and race to ten points. Play in English or Spanish, without an account.

## Play

Use Node 24 (`24.13.1` or later in that release line) and npm. From this folder:

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Open the loopback URL printed by the preview. Place a settlement and road by clicking the chart or using **Use suggested site**. **New island** deals a different coast; `?seed=COBRE-27&lang=es` replays a particular board in Spanish.

**No server:** run `npm run build:offline` and open `dist/amber-coast.html` in a browser. The normal `dist/index.html` still requires HTTP.

### Historical route games

Open `?board=estuary` for the old mode chooser or `?board=atlas` for the old Atlas. These are not the default game.

**Play solo:** The estuary fills the screen. Your public totals and the two rivals' totals float over the board. Pick a route to see its actions and the quoted price in one action area. Two local rivals take their turns automatically. If a rival contests your crossing, choose how much strength to defend with; neither side's commitment appears until the contest resolves.

**Play with three people:** Choose who is Player 1, 2, and 3 before starting the match. Follow the turn prompts. For a contest, hand over the device and look away until the screen asks everyone to look. The prototype conceals choices in the interface; it is not an anti-cheat system.

Use **Language / Idioma** to switch the whole board between English and Spanish. That does not reset the match or reveal either player's commitment.

The match is held in memory and resets if the page reloads. It ends after 12 turns. In solo mode the result appears over the board, marks the winning seat, and shows what decided the match.

## Verify

```sh
npm test
npx --no-install playwright-core install chromium
npm run build
npm run test:browser
```

The first command checks the rules engine and local opponent driver without starting a browser. The browser checks cover 12-turn replays in both modes, language switches with private commitments, and solo route recovery and final results. They also check direct-file instructions and the native language picker. Set `COLON_HEADED=1` for a visible Chromium window (PowerShell: `$env:COLON_HEADED='1'; npm run test:browser`). Automation does not establish whether a player can learn the game without help.

See the [production comparison](docs/build-comparison.md) for the measurements and why this project uses Vite without a framework.

## Continue in a new chat

Open this local workspace and read [project instructions](AGENTS.md), the [current handoff](docs/handoff.md), and the [design brief](docs/game-design.md) for rule changes. Run the next assigned outcome and verify it before starting another. Use [historical research](docs/research/README.md) only for a specific background question; the current rules are in the paper rulebook.
