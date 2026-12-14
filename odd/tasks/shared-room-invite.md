# One active invitation code per private room
Branch: `codex/shared-room-invite` from `2204eaa`, isolated from pending nickname edits. Delivery: single direct push to `main` as requested, no PR (ask-on-risk; forecast ~220 authored lines).
Runner: Node 24 tests, Chromium through the project scripts, Vite web/offline and local production fixture. RDD: disabled/unmanaged.

## Specs

- S1. “el codigo sea unico por sala” — “un código único por sala, reutilizable por los tres invitados”. “El anfitrión crea la sala y genera un código.” “Comparte ese mismo código con sus tres amigos.” Verify one shared code via real browser profiles and the local API.
- S2. “Cada jugador entra con su propia sesión independiente.” “Al completar los cuatro jugadores, se bloquean nuevos ingresos.” “Protección ante ingresos simultáneos.” Verify independent seats and the last-seat race across handlers using the local Redis fixture.
- S3. “Caducidad de 15 minutos.” “Posibilidad de regenerar el código, invalidando el anterior.” “Al iniciar la partida o cerrar la sala, se invalida el código.” “Reconexión, privacidad y permisos del anfitrión.” Preserve the original deadline and check revocation, reconnect and permissions. Assumption: while full, reject joins; if a guest leaves the lobby before expiry, the same room code can fill the vacancy.
- S4. “subilos directo a main pls” — push only the reviewed scope without force and verify the remote SHA.

## Tasks

- [x] T1 · S1–S4 · inline (one shared room admission path, no independent writer units) · published in `6c1b04c`. Risk: items 2 and 4 (room admission and concurrent joins). Independent verification passed.

## Log

- L1. entonces por favor aplicá esos cambios para q el codigo sea unico por sala y subilos directo a main pls
- L2. The original checkout has concurrent unrelated changes in the same files. Keep that work untouched. A diff alone cannot capture the agreed prior rules or the integration boundary. No auth, gameplay, storage format or provider changes outside room admission. Use a fresh read only after a confirmed failed conditional commit, never on an unknown result.
- L3. RED on 2204eaa: second local join returned 404, concurrent invitations gave [200,404,404,404], two guests timed out reaching the lobby. GREEN: 16/16 focused Node tests (private-room-server, upstash-private-rooms), web build and Chromium host plus three independent guests. Rechecking the updated regeneration flow in the full suite. No change to session issuance, room snapshots or the Redis script.
- L4. User: “continue”
- L5. Standard, offline and Vercel builds passed. 94 Node, 60 browser and 1 simulated production tests passed. One private browser run stalled after three tests. The four-profile case passed separately and all 5 passed with a 60s timeout. Bound the new test and register client cleanup before server shutdown. Real hosted services not touched.
- L6. The final private browser suite passed 5/5. Independent API verification and parent recheck passed 16/16. Five simultaneous local requests yielded three distinct guest seats and two rejections. Confirmed full-room rejection, vacancy reuse, rotation, host-only permissions, original deadline, reconnect, start and close. No product blockers.
- L7. Pushed `6c1b04c` (231 authored lines) directly to GitHub main from the isolated branch. Verified remote SHA `6c1b04cb1c94010d7d7a621d8bbfe946167edafa`. Review disabled/unmanaged. No hosted deployment checked.
