# Riskon.io

**[Amber Coast](docs/amber-coast.md)** is the primary game: settle a procedural island, trade with three local rivals, and race to ten points. Play in English or Spanish, without an account.

## Play

Use Node 24 (`24.13.1` or later in that release line) and npm. From this folder:

```sh
npm ci --ignore-scripts
npm run build
npm run preview
```

Open the loopback URL printed by the preview. Choose a junction and an adjoining road on the chart with a click, **Enter** or **Space**. Open **Island** to see the current seed, apply a specific seed, or choose **New island** for a different coast. The URL `?seed=COBRE-27&lang=es` replays a particular board in Spanish.

**No server:** run `npm run build:offline` and open `dist/amber-coast.html` in a browser. The normal `dist/index.html` still requires HTTP.

### Historical route games

Open `?board=estuary` for the old mode chooser or `?board=atlas` for the old Atlas. These are not the default game.

**Play solo:** The estuary fills the screen. Your public totals and the two rivals' totals float over the board. Pick a route to see its actions and the quoted price in one action area. Two local rivals take their turns automatically. If a rival contests your crossing, choose how much strength to defend with; neither side's commitment appears until the contest resolves.

**Three Ports · 3 players:** Pick a delivery point or route directly on the new board. Each port has a contested crossing and a slower dry trail. See the [Three Ports board rules](docs/three-ports.md).

**The Tidal Atlas · 3 players:** Explore 42 sites across six districts and choose between 69 connected routes. Play 12 rounds on one device and use a separate Atlas save. See the [Atlas rules and checks](docs/tidal-atlas.md).

**3 players on one device:** This option opens the classic estuary. In either shared board, decide who is Player 1, 2, and 3 before starting; the game draws letters. During a contest, hand over the device and look away until the reveal. The interface hides choices; it is not an anti-cheat system.

Use **Language / Idioma** to switch the whole board between English and Spanish. That does not reset the match or reveal either player's commitment.

On the estuary and Three Ports boards, each human player can click **Roll tide** after the first turn or wait eight seconds for an automatic roll. The clock applies only to rolling, not to choosing an action. Solo rivals roll without waiting. The Atlas rolls between turns automatically and never times the choice of action.

The estuary boards share one local match slot in the current browser and at the current preview URL. The Atlas has its own slot. Reload the same preview and choose **Continue / Continuar** in the relevant mode. The game restores the last confirmed moves and tide roll with their history; if a contest wasn't revealed, its private choices are not restored. Starting a new match asks before replacing a valid save. If browser storage is blocked, the game still plays without saving.

An estuary or Three Ports match ends after 12 turns. The result appears over the board, marks the winning seat, and shows what decided the match. Continue can reopen the finished result.

## Verify

```sh
npm test
npx --no-install playwright-core install chromium
npm run build
npm run test:browser
```

The first command checks the rules engine, local opponent driver, and save codec without starting a browser. The browser checks complete both modes after a real reload, cover interrupted disputes and invalid saves, and exercise the bilingual interface and final results. They also check direct-file instructions and the native language picker. Set `COLON_HEADED=1` for a visible Chromium window (PowerShell: `$env:COLON_HEADED='1'; npm run test:browser`).

For a local 3D die demonstration, build with `npm run build -- --mode tide-die-preview --outDir <separate-directory>` and serve that output on loopback. Only this opt-in build shows the full throw when the browser requests reduced motion. The browser suite builds it separately and checks travel, tumble, rebounds, and the correct face and number at rest.

See the [production comparison](docs/build-comparison.md) for the measurements and why this project uses Vite without a framework.

## Continue in a new chat

Open this local workspace and read [project instructions](AGENTS.md), the [current handoff](docs/handoff.md), and the [design brief](docs/game-design.md) for rule changes. Run the next assigned outcome and verify it before starting another. Use [historical research](docs/research/README.md) only for a specific background question; the current rules are in the paper rulebook.
