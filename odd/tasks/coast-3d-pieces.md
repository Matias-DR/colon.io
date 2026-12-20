# Amber Coast · 3D pieces
Local Blender → GLB → orthographic Three.js overlay. Branch: codex/coast-3d-pieces from 9afae37. Delivery: ask-on-risk, forecast ~520 authored lines.
Checks: Blender CLI, Node, Vite, Playwright. Local only.

## Specs
S1. “los objetos del mapa colocables por los jugadores tienen que tener modelado 3D, las casas, casas grandes, caminos, robber, etc” — check four identifiable modeled objects exported from Blender.
S2. “me gusta tu recomendación y quiero que la inicies” — use the accepted orthographic 3D layer on the existing SVG. Check player colors, shadows, placement feedback, input and alignment in the browser. Assumption: keep SVG pieces as fallback.

## Tasks
- T1 [S1] done e12f467 + b591d22 · inline · model, export and test the GLB library. No independent writer: T2 consumes its meshes.
- T2 [S2] done 5562372 · inline integration; delegated long checks and independent verification (dependency, item 5).

## Log
L1. los objetos del mapa colocables por los jugadores tienen que tener modelado 3D, las casas, casas grandes, caminos, robber, etc; si usases blender cli que ya está instalado podrías trasportar el resultado a la web? o en la web no se pueden trasportar elementos que salen de blender?
L2. me gusta tu recomendación y quiero que la inicies
L3. Local Blender 5.2.3, cached Three.js 0.177.0. RDD disabled/unmanaged. Binary art and renderer need separate recovery and proof.
L4. T1 RED missing GLB → Blender CLI export and node --test prototype/coast-models.test.mjs 1/1. 197308 bytes; 161 authored lines. Remove library, source and test together to revert T1. RDD disabled/unmanaged.
L5. First T2 browser inspection: distinct materials all rendered white except runtime paint. Reopen T1 to export actual shader colors, then recheck. T2 baseline build RED missing canvas; initial integrated focus 6/6.
L6. T1 RED 1 vs 6 exported colors → Blender shader inputs and Node 1/1, 210632 bytes. 180 authored lines to date. RDD disabled/unmanaged.
L7. T2: npm run build, npm test (107/107) and npm run test:browser exit 0. Chromium placement and fallback focus 6/6, parent spot check 2/2. Inspected desktop, zoom and phone viewport. Vite warned about lazy JS 563.71 kB (142.86 kB gzip). No physical device or deployment. Shell policy blocked removal of two external temporary screenshot folders.
L8. Independent S1/S2 met: model test, npm ls three --offline, browser 2/2, GLB MIME and asset failure with playable SVG. Risk: items 3/4/5 (shared asset handler, async loading, Three.js). Revert 5562372 to remove the layer and dependency. RDD disabled/unmanaged. 460 authored lines through integration excluding generated lock and GLB. Next: physical phone check.
