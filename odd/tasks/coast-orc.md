# Coast orc — replace the hooded piece and placement prompt
Branch feat/coast-orc from c9e689a; ask-on-risk, ~300 authored lines. Node, Blender, Vite and Chromium.
## Specs
S1. “cambiemos el ladrón por un icono de ogro/orco con estilos de warhammer, tiene que ser un orco como los de warhammer” — original dark fantasy miniature and matching icon; inspect rendered piece and GLB.
S2. “su sonido al tener que ubicarlo tiene que ser un grito de orco tambien como los de warhammer” — original nonverbal shout on placement prompt; check PCM, actor and timing.
S3. “cambiar en toda la web su ocurrencia de ladrón simple como lo es hoy a el orco indicado” — check both languages, board, pointer, rules and log.
S4. “desarrollarle e implementarle el icono/3d y audio nuevo” — build and exercise integration, keeping game mechanics intact.
## Tasks
T1 S1,S4 | delegated, parallel independent Blender and icon work | done | 8daeac9
T2 S2,S4 | delegated, parallel independent audio integration | done | 77cfe9f
T3 S3,S4 | inline, localized surfaces and seam checks | done | 8daeac9, 77cfe9f
## Log
L1. cambiemos el ladrón por un icono de ogro/orco con estilos de warhammer, tiene que ser un orco como los de warhammer; su sonido al tener que ubicarlo tiene que ser un grito de orco tambien como los de warhammer; cambiar en toda la web su ocurrencia de ladrón simple como lo es hoy a el orco indicado; desarrollarle e implementarle el icono/3d y audio nuevo
L2. Preserve existing troop UI edits and wire IDs. Sound master saved outside repo in Downloads/Coast-Orc. RDD disabled globally. Parent owns shared docs and browser tests.
L3. 8daeac9: 242 authored lines; RDD disabled/unmanaged. RED missing green skin and Orco label, then Blender export, matching transparent icon, Three preview and 8 model/chart checks passed. Other meshes differ only by float rounding (max 6e-8). Risk: none.
L4. 77cfe9f: 85 authored lines (327 cumulative); RDD disabled/unmanaged. Risk: item 3 (shared clip cache). RED on Knight, then 10 audio checks passed. Trimmed the original Sound shout to 1.19 s, verified by WAV header, listening and Chromium. All 63 other cue variants match the baseline.
L5. Independent verification found no blockers on S1–S4. Node 164/164, isolated Vite build (chunk warning) and Chromium 136/136 passed before further concurrent army UI edits. No game rules or network identifiers changed. Next: listen on phone speakers.
