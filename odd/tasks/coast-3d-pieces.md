# Amber Coast · 3D pieces
Local Blender → GLB → orthographic Three.js overlay. Branch: codex/coast-3d-pieces from 9afae37. Delivery: ask-on-risk, forecast ~520 authored lines.
Checks: Blender CLI, Node, Vite, Playwright. Local only.

## Specs
S1. “los objetos del mapa colocables por los jugadores tienen que tener modelado 3D, las casas, casas grandes, caminos, robber, etc” — check four identifiable modeled objects exported from Blender.
S2. “me gusta tu recomendación y quiero que la inicies” — use the accepted orthographic 3D layer on the existing SVG. Check player colors, shadows, placement feedback, input and alignment in the browser. Assumption: keep SVG pieces as fallback.

## Tasks
- T1 [S1] in progress · inline · model, export and test the GLB library. No independent writer: T2 consumes its meshes.
- T2 [S2] pending · inline integration; delegated long checks and independent verification (dependency, item 5).

## Log
L1. los objetos del mapa colocables por los jugadores tienen que tener modelado 3D, las casas, casas grandes, caminos, robber, etc; si usases blender cli que ya está instalado podrías trasportar el resultado a la web? o en la web no se pueden trasportar elementos que salen de blender?
L2. me gusta tu recomendación y quiero que la inicies
L3. Local Blender 5.2.3, cached Three.js 0.177.0. RDD disabled/unmanaged. Binary art and renderer need separate recovery and proof.
