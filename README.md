# Riskon.io workspace

Colon.io is the working title of the game. The local v0.1 prototype implements the [paper rulebook](docs/paper-rulebook-v0.1.md): three seats play four rounds. The rules are still playtest hypotheses.

## Play

Use Node 24 (`24.13.1` or later in that release line) and npm. From this folder:

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Open the loopback URL printed by the preview. The build is static (`dist/`) and needs HTTP. If you open the HTML file directly, you get launch instructions instead of the game. No account or game server is required.

**Play solo:** The map shows free crossings, routes that need a passage request, and when a detour is pending. Pick a route to see its actions and the quoted price before paying. Two local rivals take their turns automatically. If a rival contests your crossing, choose how much strength to defend with; neither side's commitment appears until the contest resolves.

**Play with three people:** Choose who is Player 1, 2, and 3 before starting the match. Follow the turn prompts. For a contest, hand over the device and look away until the screen asks everyone to look. The prototype conceals choices in the interface; it is not an anti-cheat system.

Use **Language / Idioma** to switch the whole board between English and Spanish. That does not reset the match or reveal either player's commitment.

The match is held in memory and resets if the page reloads. It ends after 12 turns and shows the winner and why they won. In solo mode the result shows the deciding count when contracts or coins separate the leaders.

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
