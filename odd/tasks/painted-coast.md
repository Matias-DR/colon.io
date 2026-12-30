# Painted Coast — match the supplied board reference
Branch: feat/painted-coast from 5bbe508 · ask-on-risk · ~410 authored changed lines, artwork excluded.
Verification: npm run build, Node, Chromium, screenshot comparisons with the same seeded match and alternate layouts.

## Specs
S1. "quisiera que el tablero/mapa se vea igual al diseño ejemplo que diste , que se ve muy bien, ahora es mas rustico/duro, pls acercalo lo mas posible y usá las herramientas que necesites para tal como podria ser blender o cual fuera, quizas la interfaz y los componentes de tal estan dentro de todo acercado, pero al tablero le falta"
S2. "realiza las iteraciones necesarias y enlistate las tareas que creas necesarias para llegaar a un resultado y realiza tambien las pruebas necesarias automaticas y visuales para concretar con precision"

Reference: user attachment codex-clipboard-06078d0d-93d2-4017-a7c0-b7a64a232791.png. Target: ocean and foam, sculpted island rim, tactile tiles, resource marks, gold junctions, number chips and harbors. Keep gameplay geometry, accessible overlays, shared theme and surrounding interface. Review wide, narrow, landscape and zoomed views.

## Tasks
- [x] T1 S1 S2 inline 1274a14 — painted water and coastline from actual exposed island edges, with geometry checks.
- [x] T2 S1 S2 inline 08b4481 — terrain, resource art, illustrated number chips, junctions and ports on the same SVG and CSS layers.
- [x] T3 S1 S2 inline 3acf7d9 — visual refinement, automated control and mobile checks, design notes and handoff.

## Log
L1 quisiera que el tablero/mapa se vea igual al diseño ejemplo que diste , que se ve muy bien, ahora es mas rustico/duro, pls acercalo lo mas posible y usá las herramientas que necesites para tal como podria ser blender o cual fuera, quizas la interfaz y los componentes de tal estan dentro de todo acercado, pero al tablero le falta, realiza las iteraciones necesarias y enlistate las tareas que creas necesarias para llegaar a un resultado y realiza tambien las pruebas necesarias automaticas y visuales para concretar con precision

L2. Saved a 1220×790 baseline in the session visualization directory. CLI review disabled globally. Inline: one art composition with dependent layers, one renderer, same CSS and tests; no independent writer surfaces. Use illustrated textures and SVG following generated geometry rather than a fixed mockup or a second 3D scene. No remote work.
L3. T1 RED missing surf and cliff art, bounds false. GREEN: build, 9 Node chart/style and 2 browser sea/zoom checks. Captures at 1220×790 and 390×740 showed the rock edge only around land. RDD disabled/unmanaged.
L4. T2 RED missing tile artwork and both sheets. GREEN: 9 Node checks, matching atlas cells on desktop and mobile, sea, keyboard and zoom. SVG fallback opacity read was empty once (also reported on base), passed a focused rerun. Captures prompted warmer chips, cooler quarries and stronger separation of pastures. At 320×568 the player panel obscures the northern tile; address in T3. RDD disabled/unmanaged.
L5. T3 RED: the seat panel covered sites 5, 48, 49 and 50 at 320×568. GREEN: default zoom hit tests for every opening site and port at 320×568, 360×640, 390×740, 568×320 and 1220×790. Read WebGL fallback from the current DOM rather than a potentially detached element. Visually checked the same opening before/after, portrait, landscape, 155% zoom and Conquest. Four WebPs total 360,594 bytes. npm run build passed with existing chunk-size warning; 9 focused Node and 7 Chromium checks passed. Full local suites (delegated long runs): Node 172/172, Chromium 159/159, no skips. No physical phones tested. RDD disabled/unmanaged. Risk: none — chart presentation only, unchanged game and input contracts. Local commits only, below delivery threshold.
