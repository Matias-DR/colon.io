# Current handoff

## Dark UI migration · 2026-12-12

On `codex/shadcn-dark-ui`, [Harbor at night](dark-ui.md) documents the selected global skills, Lyra preset `b1GM7HHdg` and shared shadcn/Tailwind components. Edit `prototype/palette.css` for the only palette. The board renderers still own their geometry and gameplay. Web and offline builds include Space Grotesk locally.

Working tree: 92 Node, 54 browser, 2 local-room and 1 production-fixture checks passed; normal, offline and production builds passed. No live deployment. **Before publishing**, reconcile the earlier uncommitted game work with its local UI integration (see [task log](../odd/tasks/shadcn-dark-ui.md)). A clean checkout lacks Three Ports: 27/28 browser checks passed there; the same Atlas test timed out on pristine `6447b8e`.

## Start here: deployable private rooms on Vercel

Use `main` as the production branch of `Matias-DR/colon.io`, with the repository root as one Vercel Hobby project. Vite serves the game and one same-origin Function runs the invitation-only rooms, with encrypted, expiring state in free Upstash Redis. The [step-by-step deployment guide in Spanish](vercel-private-rooms.md) covers connecting the free database, Production-only variables, quotas and a two-browser smoke test. No credentials, cloud resources or deployment were created.

**Branch transition:** The GitHub branch [`prod`](https://github.com/Matias-DR/colon.io/tree/prod) was verified at `c9fac6d` and is retained. Local `main` was fast-forwarded to that release. Publishing `main` and selecting it as the GitHub default are separate from selecting it in Vercel; see the guide for the Vercel setting.

**Local proof:** 88/88 Node tests, normal/Production/Preview builds, 2/2 local-room browser tests, and 1/1 production-build browser test. That last test used two profiles, alternating real handlers and a local model of Redis. The broader browser suite passed 24/25; the missing Three Ports button also fails on the clean baseline. A fresh offline install lacked the Vite tarball, so the clean build used installed dependencies matching the lockfile. **Next:** connect the Free integration and confirm a real invite, turn and reconnect on the production domain; neither hosted behavior nor Redis Lua was exercised here. [Verification record](../odd/tasks/vercel-private-rooms.md).

## Private rooms on the local Node server

Run `npm run build`, then `node server/serve.mjs`. Open the [private room](http://127.0.0.1:8787/online?lang=es) in two separate browser profiles to create a lobby, share a single-use code, and play. [Design, privacy boundaries, and hosting instructions](private-online-rooms.md) cover the 2–4 seat limit, server-owned play, and memory-only rooms.

**Evidence:** Node 78/78, production build, existing browser suite 50/50, and new room browser suite 2/2. Independent checks confirmed room isolation, expiry, and HTTPS-origin cookie settings; the Spanish local opening matched the pre-feature build. See the [milestone](../odd/tasks/private-online-rooms.md) for details. **Next:** Configure a dedicated HTTPS origin before testing across devices over the internet. No deployment or live TLS test ran.

## Local and standalone Amber Coast

Open the [Spanish local game](http://127.0.0.1:60230/?lang=es), or open [the standalone HTML](../dist/amber-coast.html) in a browser. If needed, regenerate that file with `npm run build:offline`. The default game now opens on a playable island with three local rivals; the Atlas and its saves are not prerequisites.

The [rules and controls](amber-coast.md) explain settlement, trade, development and victory. **New island** changes the playable coast. **Use suggested site** is a legal opening move, not autoplay.

**Earlier local evidence:** The independent check passed 65 Node tests, the production build and 50 browser tests, including a visible trade and a match ending at ten points. A separate probe started a new island during a rival turn and confirmed the old turn did not affect the new game. The Spanish opening worked at 320 px in Chromium and Firefox; the standalone file played with networking disabled. A comparison against the old Atlas build was inconclusive because the isolated baseline lacked a Vite file. These checks do not establish competitive balance.

### Earlier route prototypes

**Try the animated turns in the [new local preview](http://127.0.0.1:60168/).** Choose **Play solo**, then **Recruit +2** once the dock offers it. Watch the reinforcement, tide rolls, and rivals on the map. **Skip animation** goes straight to the next decision; reduced motion shows the settled state without movement. The [previous preview](http://127.0.0.1:63506/) and open player matches were left untouched.

## Player feedback

On the previous build, the player could deliver but found the interface more like an office board than a game. Having decisions in one place helped when changing plans. The result was not clear. No exact round, tide, or score was reported.

A later screenshot showed the opening mode chooser beside a small, boxed map. The [board-first milestone](../odd/tasks/board-first-match.md) recorded the fix.

The player then reported that completed actions were not visible graphically between turns. They have not yet tested the animation build.

## Verified independently

- `0c4eecc`: cargo moves along the actual route, a detour pauses halfway, reinforcement appears at the base, a resolved contest animates at the crossing, and tide rolls mark route changes. The solo replay shows both rivals in order. The [v0.1 rules](paper-rulebook-v0.1.md) and rival policy are unchanged.
- Independent Chromium confirmed the missing baseline motion, real cargo movement, chronological solo play, no motion or bids before reveal, and no stale completion after Skip. Switching EN/ES did not restart the animation. A completed 12-turn shared match showed the winner only after the last event.
- `npm test` **9/9**, `npm run build` **passed**, and `npm run test:browser` **17/17**. Verified the exact preview at 1334×595 in shared mode and 360×640 in Spanish solo. See the [playback log](../odd/tasks/turn-playback.md) for evidence.

## Next playtest

Play a round in each mode and check whether the route, actor, and outcome are legible at normal speed. Note the first event that is unclear or feels slow. Balance and production comparison were not rerun.
