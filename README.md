# Riskon.io workspace

Colon.io is the working title of the game. The local v0.1 prototype implements the [paper rulebook](docs/paper-rulebook-v0.1.md): three players share one device and play four rounds. The rules are still playtest hypotheses.

## Play

Use Node 24 (`24.13.1` or later in that release line) and npm. From this folder:

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Open the loopback URL printed by the preview. The build is static (`dist/`) and needs HTTP. If you open the HTML file directly, you get launch instructions instead of the game. No account or game server is required.

1. Choose who is Player 1, 2, and 3. Select **Draw seats and start** and follow the turn prompts.
2. For a contest, hand over the device and look away until the screen asks everyone to look. The prototype conceals choices in the interface; it is not an anti-cheat system.

Use **Language / Idioma** to switch the whole board between English and Spanish. That does not reset the match or reveal either player's commitment.

The match is held in memory and resets if the page reloads. It ends after 12 turns and shows the winner and tiebreaker, if any.

## Verify

```sh
npm test
npx --no-install playwright-core install chromium
npm run build
npm run test:browser
```

The first command checks the rules engine and local opponent driver without starting a browser. The browser check verifies the direct-file instructions, clicks and presses keys to open the actual language list over loopback HTTP, and replays all 12 turns with language changes during a private contest. Set `COLON_HEADED=1` for a visible Chromium window (PowerShell: `$env:COLON_HEADED='1'; npm run test:browser`). This does not replace a three-person playtest.

See the [production comparison](docs/build-comparison.md) for the measurements and why this project uses Vite without a framework.

## Continue in a new chat

Open this local workspace and read [project instructions](AGENTS.md), the [current handoff](docs/handoff.md), and the [design brief](docs/game-design.md) for rule changes. Run the next assigned outcome and verify it before starting another. Use [historical research](docs/research/README.md) only for a specific background question; the current rules are in the paper rulebook.
