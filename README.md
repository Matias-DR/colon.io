# Riskon.io workspace

Colon.io is the working title of the game. The local v0.1 prototype implements the [paper rulebook](docs/paper-rulebook-v0.1.md): three players share one device and play four rounds. The rules are still playtest hypotheses.

## Play

1. Open [`prototype/index.html`](prototype/index.html) in a desktop browser. There is no build step, package install, or account.
2. Choose who is Player 1, 2, and 3. Select **Draw seats and start** and follow the turn prompts.
3. For a contest, hand over the device and look away until the screen asks everyone to look. The prototype conceals choices in the interface; it is not an anti-cheat system.

Use **Language / Idioma** to switch the whole board between English and Spanish. That does not reset the match or reveal either player's commitment.

The match is held in memory and resets if the page reloads. It ends after 12 turns and shows the winner and tiebreaker, if any.

## Verify

From this folder, run `node --test prototype/game.test.cjs`. The rules tests include a deterministic replay of the paper match. The browser flow has been tested over local HTTP; the in-app browser does not open `file:` URLs directly.

## Continue in a new chat

Open this local workspace and read [project instructions](AGENTS.md), the [current handoff](docs/handoff.md), and the [design brief](docs/game-design.md) for rule changes. Run the next assigned outcome and verify it before starting another. Use [historical research](docs/research/README.md) only for a specific background question; the current rules are in the paper rulebook.
