# Costa Táctica — shared game UI, original Lyra colors
Branch: feat/costa-tactica from 3846fd0 · ask-on-risk · ~1,650 authored lines forecast · local commits only.
Checks: npm test, npm run build, npm run test:browser, focused CSS and Chromium probes.

## Specs
S1. 4.- "**Elegiría A como dirección principal**, incorporando la profundidad de las piezas de B y la limpieza visual de C para formularios y configuraciones.  " ok vayamos por esto

S2. 5.- unificar la paleta y los estilos de manera que no se repitan colores ni ningun otor estilo, deben compartirse y poder reutilizarse cada variable

S3. 6.- me parece bien, teniendo en cuenta lo anterior, quisiera que tomes este plan y te definas todas las tareas que creas necesarias y que realices las iteraciones que tambien crea necesarias para llegar a resultados

S4. 7.- agregar esa comprobacion automatica

S5. 1.- "pero sus colores originales fueron reemplazados deliberadamente" esto no debe ocurrir y no debe pasar en adelante tampoco

S6. 7.- "**Conservaría Harbor at Night**  " ya que en (1) tenemos algo como "

- **Jerarquía:** «Salir de la sala» utiliza el mismo ámbar que «Crear sala privada»." entonces fijate si esa paleta puede mejorarse y mejorala

Scope: current web surfaces. Preserve the dark preset b1GM7HHdg as defined by shadcn 4.24.1; improve hierarchy through variants and derived colors, not replacements. Use shared game roles for seats and art; retain shapes, labels and game behavior. Verify source discipline, contrast, interaction and responsive rendering. Art direction, not pixel-for-pixel copies of concepts.

## Tasks
- [x] T1 S2 S5 S6 inline 9200550 — restore and lock original palette, derive shared materials, controls, depth and typography; common dependency, parent owns shared files.
- [x] T2 S1 S2 S5 delegated 23a90e0 — depth, terrain, markers and SVG/WebGL paint on Coast; parallel disjoint board surface.
- [x] T3 S1 S2 S5 delegated 672bb4c — align Atlas, Estuary and Three Ports charts and controls; parallel disjoint legacy surface.
- [x] T4 S1 S2 S6 delegated e03f050 — lobby, HUD, game actions, trade and forms; parallel disjoint Coast controls.
- [x] T5 S1 S2 S3 S4 S5 S6 inline 87b7f8a — integrate original illustrations, automatic source guard, responsive iterations, full checks, docs and handoff; depends on T1–T4.

## Log
L1 4.- "**Elegiría A como dirección principal**, incorporando la profundidad de las piezas de B y la limpieza visual de C para formularios y configuraciones.  " ok vayamos por esto

5.- unificar la paleta y los estilos de manera que no se repitan colores ni ningun otor estilo, deben compartirse y poder reutilizarse cada variable

6.- me parece bien, teniendo en cuenta lo anterior, quisiera que tomes este plan y te definas todas las tareas que creas necesarias y que realices las iteraciones que tambien crea necesarias para llegar a resultados

7.- agregar esa comprobacion automatica

1.- "pero sus colores originales fueron reemplazados deliberadamente" esto no debe ocurrir y no debe pasar en adelante tampoco

7.- "**Conservaría Harbor at Night**  " ya que en (1) tenemos algo como "

- **Jerarquía:** «Salir de la sala» utiliza el mismo ámbar que «Crear sala privada»." entonces fijate si esa paleta puede mejorarse y mejorala

L2. Baseline clean. RDD off globally (disabled/unmanaged). Installed CLI confirmed Lyra/mauve/blue/amber, small, bold; pinned registry themes.ts and config.ts define original colors. Existing 5 browser theme checks passed on prior dist. Shared vocabulary first; disjoint migrations need several minutes each. Art and source guard are integrated last. No game-rule or deployment work.
L3. T1 RED both preset hash and accessible roles failed before implementation; GREEN both passed after Vite build. 264 authored changed lines. T2–4 start together on shared materials; no overlapping edits. RDD disabled/unmanaged. Risk: item 3 (shared primitive presentation across routes); independent integrated check planned.
L4. T4 RED seat colors; isolated build + 3/3 green. Resolved local --edge shadowing; integrated hierarchy probe green. RDD disabled/unmanaged.
L5. T2 RED missing depths and 3D paint. Isolated 3D green; sea awaited T4. Integrated build + 2/2 green after paint caching and T4. RDD disabled/unmanaged.
L6. T3 RED private colors; isolated 4/4 green and integrated browser spot checks passed. RDD disabled/unmanaged.
L7. T5 RED: per-screen fonts, shadowed --inset, duplicate gradients and missing hero. GREEN after consolidating styles, separating depth from input geometry, adding the captain and portraits and moving the coastline behind the hit targets. Browser snapshots: 1280×800, 390×740, small viewport review at 320×568. Source guard runs via npm test. Guard scope and artwork exceptions: docs/dark-ui.md.
L8. Vite passed (564 kB coast-models chunk warning); Node 172/172. Chromium initially 149/156. Aligned controls, changed turn highlight to gold, sampled computed trade colors as sRGB, retained hue checks. All 7 passed together. Second full Chromium run stopped at a private-room stall (133 passing plus a file-level failure). Bounded isolated rooms 28/29; invitation test timed out in group but passed alone. No all-green single browser run, no physical devices. No CLI option or gameplay change; CLI differential not applicable.
L9. Independent item 3 check: S1–S6 verified for implementation, 12/12 focused, rejected injected hex in isolated copy then passed after restoration. Reported test limitations stand. RDD disabled/unmanaged. ~1,380 authored lines through T5, excluding binary artwork. Next: investigate private room teardown separately; verify touch on hardware.
