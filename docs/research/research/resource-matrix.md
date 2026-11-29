# Weighted resource-fit matrix

Scores are expert estimates for these two MVPs, not upstream quality or benchmarks. Read alongside the source findings in the [inventory](resource-inventory.md).

| Criterion | Weight | Anchors |
|---|---:|---|
| Project fit (C or R) | 45% | 0 unrelated; 2 optional production use; 3 useful component; 5 directly solves a hot-path or product need. |
| Integration / reuse ease | 15% | 1 major adaptation; 3 bounded adapter/workflow; 5 small drop-in or offline export. |
| Cost efficiency | 10% | 1 disproportionate GPU/cost; 3 tool/services/time to budget; 5 negligible cash/running cost for this use. |
| Maintenance readiness | 15% | 1 unverified; 3 credible docs/examples/activity; 5 established with evidence of long-lived adoption or tooling. |
| Rights clarity / risk | 15% | 0 noncommercial/unverified per-item terms for proposed use; 2 scope/build/checkpoint uncertainty; 4 clear core license with notices to verify; 5 cleared exact dependency/assets (not awarded here). |

Score = `(45 × fit + 15 × ease + 10 × cost + 15 × maturity + 15 × rights) / 5`. All inputs use 0–5. **Fit ≥3 and rights ≥3** is a shortlist gate for the relevant project; no score overrides actual license or browser constraints. Shared scores reflect comparable use (offline vs. shipped as specified in the inventory). Differences of a few points should be treated as ties.

## Shortlists (both gates applied)

- **Colon.io:** R41 anime (79), R18 tweakpane (76), R42 react-spring (76), R46 d3 (76), R50 lottie-web (70).
- **Prism Relay:** R43 pixijs (91), R57 pixelfx (91), R18 tweakpane (85), R48 blender (82), R53 Tone.js (82), R24 FFmpeg (73), R45 matter-js (70), R38 awesome-gamedev-agent-skills (65), R06 reference-to-game (57).

Shortlisted does not mean required. Colon.io can ship without any of its optional listed libraries; Prism Relay can ship with Phaser and its own simulation, plus selected offline pixelfx exports. Core recommendations and alternatives outside the supplied list are [separately compared](comparison-matrix.md).

## Full matrix

| ID / resource | Fit C | Fit R | Ease | Cost | Ready | Rights | C / 100 | R / 100 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| R01 Obscura | 0 | 0 | 2 | 2 | 2 | 1 | 19 | 19 |
| R02 rust-anything | 0 | 0 | 2 | 4 | 2 | 4 | 32 | 32 |
| R03 raea | 1 | 2 | 2 | 3 | 2 | 2 | 33 | 42 |
| R04 Immich | 0 | 0 | 1 | 3 | 5 | 2 | 30 | 30 |
| R05 Sure | 0 | 0 | 1 | 3 | 4 | 2 | 27 | 27 |
| R06 reference-to-game | 2 | 3 | 3 | 3 | 2 | 3 | 48 | 57 |
| R07 reanimate | 1 | 1 | 2 | 3 | 2 | 4 | 39 | 39 |
| R08 motion-design-skill | 2 | 2 | 5 | 4 | 3 | 4 | 62 | 62 |
| R09 mg-styles-15 | 1 | 2 | 3 | 4 | 2 | 3 | 41 | 50 |
| R10 huashu-art-motion | 1 | 2 | 3 | 4 | 3 | 3 | 44 | 53 |
| R11 anidoodle | 1 | 2 | 3 | 3 | 2 | 3 | 39 | 48 |
| R12 cinetic | 1 | 2 | 3 | 3 | 3 | 3 | 42 | 51 |
| R13 motionmaxxing | 1 | 2 | 3 | 3 | 2 | 3 | 39 | 48 |
| R14 manim | 1 | 1 | 3 | 4 | 5 | 4 | 53 | 53 |
| R15 blender-skills | 1 | 2 | 3 | 4 | 2 | 4 | 44 | 53 |
| R16 three.quarks | 0 | 1 | 2 | 4 | 3 | 4 | 35 | 44 |
| R17 react-postprocessing | 0 | 1 | 2 | 4 | 4 | 4 | 38 | 47 |
| R18 tweakpane | 3 | 4 | 5 | 5 | 4 | 4 | 76 | 85 |
| R19 effectcraft | 1 | 2 | 2 | 4 | 2 | 3 | 38 | 47 |
| R20 Openverse API | 3 | 3 | 4 | 4 | 4 | 2 | 65 | 65 |
| R21 librosa | 0 | 2 | 3 | 5 | 5 | 4 | 46 | 64 |
| R22 whisperX | 1 | 2 | 2 | 3 | 4 | 3 | 42 | 51 |
| R23 skills | 1 | 2 | 3 | 3 | 4 | 1 | 39 | 48 |
| R24 FFmpeg | 2 | 3 | 4 | 5 | 5 | 3 | 64 | 73 |
| R25 openreel-video | 1 | 2 | 4 | 4 | 3 | 3 | 47 | 56 |
| R26 Matrix-Game | 0 | 1 | 1 | 1 | 3 | 3 | 23 | 32 |
| R27 lingbot-world-v2 | 0 | 1 | 1 | 1 | 2 | 0 | 11 | 20 |
| R28 HY-WorldPlay | 0 | 1 | 1 | 1 | 3 | 1 | 17 | 26 |
| R29 HunyuanWorld-1.0 | 0 | 1 | 1 | 2 | 2 | 1 | 16 | 25 |
| R30 diamond | 0 | 0 | 1 | 1 | 2 | 3 | 20 | 20 |
| R31 Helios | 0 | 1 | 1 | 1 | 3 | 2 | 20 | 29 |
| R32 YUME | 0 | 1 | 1 | 1 | 2 | 2 | 17 | 26 |
| R33 LongLive | 0 | 1 | 1 | 1 | 3 | 2 | 20 | 29 |
| R34 lyra | 0 | 1 | 1 | 1 | 3 | 1 | 17 | 26 |
| R35 Hunyuan-GameCraft-1.0 | 0 | 1 | 1 | 1 | 2 | 1 | 14 | 23 |
| R36 SceneAI landing pages | 2 | 1 | 4 | 3 | 3 | 2 | 51 | 42 |
| R37 Forge: Parametric Sprite Stacking | 1 | 3 | 2 | 2 | 2 | 0 | 25 | 43 |
| R38 awesome-gamedev-agent-skills | 2 | 3 | 4 | 4 | 3 | 3 | 56 | 65 |
| R39 MoneyPrinterTurbo | 1 | 1 | 2 | 2 | 4 | 3 | 40 | 40 |
| R40 stickman-video-director | 1 | 1 | 3 | 3 | 3 | 3 | 42 | 42 |
| R41 anime | 3 | 2 | 5 | 5 | 5 | 4 | 79 | 70 |
| R42 react-spring | 3 | 2 | 4 | 5 | 5 | 4 | 76 | 67 |
| R43 pixijs | 2 | 5 | 3 | 5 | 5 | 4 | 64 | 91 |
| R44 p5.js | 1 | 2 | 4 | 5 | 5 | 3 | 55 | 64 |
| R45 matter-js | 0 | 3 | 3 | 5 | 4 | 4 | 43 | 70 |
| R46 d3 | 3 | 1 | 4 | 5 | 5 | 4 | 76 | 58 |
| R47 motion-canvas | 1 | 2 | 3 | 4 | 4 | 4 | 50 | 59 |
| R48 blender | 2 | 4 | 3 | 5 | 5 | 4 | 64 | 82 |
| R49 three.js | 1 | 2 | 2 | 5 | 5 | 4 | 52 | 61 |
| R50 lottie-web | 3 | 2 | 4 | 5 | 3 | 4 | 70 | 61 |
| R51 ECCV2022-RIFE | 0 | 1 | 2 | 2 | 2 | 2 | 22 | 31 |
| R52 audiocraft | 0 | 1 | 1 | 1 | 3 | 0 | 14 | 23 |
| R53 Tone.js | 2 | 4 | 4 | 5 | 4 | 4 | 64 | 82 |
| R54 faster-whisper | 1 | 2 | 3 | 4 | 5 | 3 | 50 | 59 |
| R55 silero-vad | 0 | 1 | 3 | 5 | 5 | 4 | 46 | 55 |
| R56 ai-pose-gallery-zh | 0 | 2 | 3 | 3 | 2 | 1 | 24 | 42 |
| R57 pixelfx | 2 | 5 | 5 | 5 | 3 | 4 | 64 | 91 |
| R58 spine-animation-ai | 0 | 2 | 1 | 3 | 2 | 0 | 15 | 33 |
| R59 Audio8_TTS | 0 | 1 | 2 | 2 | 3 | 2 | 25 | 34 |
| R60 youtube-agent-skill | 1 | 1 | 4 | 4 | 2 | 4 | 47 | 47 |
| R61 no-ai-slop | 1 | 1 | 5 | 5 | 2 | 4 | 52 | 52 |
| R62 NVIDIA SimReady Assets | 0 | 1 | 2 | 3 | 3 | 3 | 30 | 39 |
