# Current handoff

**Delivered:** [Colon.io local v0.1 prototype](../prototype/index.html) for three people on one device. Follow [the play instructions](../README.md#play). The [paper rules](paper-rulebook-v0.1.md) and [design direction](game-design.md) are unchanged and the rules remain provisional.

## Verified

- `node --test prototype/game.test.cjs` passed seven rules tests, including the paper replay (A 3 contracts, B 2, C 2) and a scoreless finish.
- A separate 12-turn browser match exercised toll payment, a High-tide route closure, a rival refusal, hidden commitments until reveal, and a completed detour. A and C tied on contracts; A won on coins (4 vs 2). No browser console errors. Verification used temporary local HTTP; the in-app browser does not allow direct `file:` navigation.
- The [iteration log](../odd/tasks/local-playtest-prototype.md) is mirrored in the `riskon.io` Engram project (#4035). The accepted direction is still observation #4034. No packages were installed into the project, no Git was initialized, and nothing was published.

## Pending

- No three-person playtest, balance assessment, or assistive-technology session has been run. The software replays do not establish whether people can play without help or whether the seat advantage and tolls are balanced. Direct file startup in a desktop browser was not exercised by the in-app browser.

## Next recommended task

Run one three-person match using only the prototype and its instructions. Record any point where someone needed help, one plan change forced by the tide or a rival (or its absence), and the final score and winner. Use those observations to choose the next change.
