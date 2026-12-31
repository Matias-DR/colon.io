# Lagoon UI — clearer game surfaces and action hierarchy
Branch: feat/lagoon-ui from dd7b3ad · ask-on-risk · estimate 340 authored lines.
Checks: Node palette guard and suite, Vite build, Chromium contrast and interaction suites, visual comparison.

## Specs
S1. "podrias definir una paleta de colores mas acercada y alineada a los juegos? la idea es que sea la interfaz y la experiencia mas clara y brevemente mas colorida,"
S2. "podrias ademas mejorar todos los demas estilos que fuiste cambiando y agregar si hace falta para que sea una interfaz más estilada a lo juego pls? buscá referencias si hace falta ,yo a solo modo de ejemplo te dejo 3 captiuras q son del risk"

Use the supplied examples as style references. Preserve the preset, illustrated boards, player identities, navigation and gameplay. Assess action contrast and compare menus and matches on desktop and compact screens.

## Tasks
- [x] T1 S1 S2 inline 1192bb7 — derived palette, shared controls and contrast checks; Risk: item 3 (shared UI across routes).
- [ ] T2 S1 S2 inline active — carry the palette into entry, waiting room, match and related game surfaces; visual refinement.
- [ ] T3 S1 S2 inline pending — check mobile and desktop, suites and shared behavior, document results.

## Log
L1 podrias definir una paleta de colores mas acercada y alineada a los juegos? la idea es que sea la interfaz y la experiencia mas clara y brevemente mas colorida, podrias ademas mejorar todos los demas estilos que fuiste cambiando y agregar si hace falta para que sea una interfaz más estilada a lo juego pls? buscá referencias si hace falta ,yo a solo modo de ejemplo te dejo 3 captiuras q son del risk
L2. Read-only map via color_map for cross-route reach. One coupled visual system: palette and control states first, then short screen-specific adaptations on the same surfaces; no independent large writer units. Full suites and item 3 verification delegated at closure. RDD disabled/unmanaged. No publishing requested.
L3. RED missing derived colors, GREEN build + 4 palette tests and 4 theme checks across both color preferences. Tested both gradient endpoints. Preserved board paints, players and preset fingerprint. RDD disabled/unmanaged.
