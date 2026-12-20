# Coast open trades
Branch codex/coast-table-trades · ask-on-risk · estimate 540 changed lines · Node and Playwright.
Initially isolated to preserve concurrent staged and unstaged HUD work on main.
## Specs
S1. “el comercio tiene que funcionar como el de colonist, el jugador de turno ofrece a los jugadores un comercio y estos pueden aceptarlo o rechazarlo, y a su vez qiuen oferta puede aceptar o dejar pasar la oferta aceptada por alguien.” Check multiple replies, provisional consent, final selection, pass and expiry in Node.
S2. “la oferta q el jugador de turno da debe mostrarse a su derecha asi como lo hacen en  ejemplo los dados” Check the proposer anchor in browser.
S3. “a su vez, el dialog que muestra el comercio mas bien tiene que permitir sumar o restar recursos clickeandolos, igual q en el colonist” Check both click directions and stock limits in browser.
## Tasks
- [x] T1 S1 inline (one authoritative flow): e5685db, Risk: items 2/3 (seat permissions, command/checkpoint format).
- [x] T2 S1–S3 inline (depends on T1): ca4aa7f, build and integration checks passed. Risk: item 3 (shared HUD controls).
## Log
L1. el comercio tiene que funcionar como el de colonist, el jugador de turno ofrece a los jugadores un comercio y estos pueden aceptarlo o rechazarlo, y a su vez qiuen oferta puede aceptar o dejar pasar la oferta aceptada por alguien. la oferta q el jugador de turno da debe mostrarse a su derecha asi como lo hacen en  ejemplo los dados; a su vez, el dialog que muestra el comercio mas bien tiene que permitir sumar o restar recursos clickeandolos, igual q en el colonist
L2. Base bd10f30. Keep existing directed checkpoints readable. RDD disabled globally.
L3. T1 217 lines. Two RED cases rejected the broadcast. Node rules/turn/online 33 passed, independent 12 passed plus 2–4 seat probes, 12 passed again. Revert the server unit together with dependent client changes.
L4. Three browser failures and one sound failure before UI work. After changes 9 browser and 4 sound checks passed. Verified screenshots at 320 and 1280px; moved the offer below the header to keep controls accessible. T2 245 lines, total 462. Roll back HUD and server together.
L5. Once main was clean at 8ca3307, applied isolated commits 39d7ef2/76a0be3 to a new feature branch there as e5685db/ca4aa7f, preserving the concurrent updates. No publication.
L6. Build, 108/108 Node and 94/94 browser passed. Independent browser 3/3 and parent repeat 3/3. A fixture probe raced a pending refresh; after waiting for the new revision, the 360px stock-limit right-click, accept, decline and author withdrawal probe passed without payment. Differential against 8ca3307 matched stdout, stderr and exit 0 for rejected non-actor commands, directed decline and end-turn checkpoint. No physical device tests. RDD disabled/unmanaged. Next: check simultaneous replies on two phones.
