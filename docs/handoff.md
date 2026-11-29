# Current handoff

**Delivered:** Colon.io v0.1 runs in English and Spanish through the [local HTTP preview](../README.md#play). Language changes preserve the match and keep commitments private until reveal. The [paper rulebook](paper-rulebook-v0.1.md) and engine are unchanged.

## Language selector

- Reproduced at `fa394ad` in headed Chromium on Windows. Opening `prototype/index.html` or `dist/index.html` via `file://` blocked the entry module (CORS) and left the selector disabled. The same built page opened its native list with a click and with Tab then Space under `npm run preview`.
- Both HTML files now show bilingual launch instructions if the game has not started. The board and selector appear only after initialization. Play still requires HTTP; no browser security settings, dependencies, or Vite configuration changed.

## Verified

- `npm test`: 7 passed. `npm run build`: passed. `npm run test:browser`: 3 passed, both headless and with `COLON_HEADED=1`. The new assertions check `:open` after mouse and keyboard input rather than calling `selectOption()`. The direct-file test failed before the fix and passed after it.
- Headed Chromium 147 on Vite preview confirmed both kinds of opening and EN/ES switches during a duel. Two different commitment pairs produced identical DOM and accessibility snapshots in each locale until reveal. The full browser replay ended after 12 turns: A won with 3 contracts; B and C each had 2.
- Vite 8.4.0 without a framework was retained; the [prior production comparison](build-comparison.md) was not rerun. No remote exists and nothing was published. Automated Chromium checks did not cover real play, assistive technology, or other devices.

## Next task

Run one three-person match using only the [prototype and its instructions](../README.md#play). Record where someone needed help, whether a tide change or a rival forced a change of plan, and the final score. Use those observations to choose the next change.
