# Costa Táctica

The fixed dark [preset](../prototype/palette.css) is the single source of raw
colors. Keep the original shadcn roles intact. [Game materials](../prototype/materials.css)
derive light, depth, surfaces, seat colors and terrain from those roles. Reuse a
role before adding one; keep layout and board geometry local.

| Role | Variable | Use |
| --- | --- | --- |
| Deep teal | `--recess`, `--panel`, `--raised` | Panel foot, body and inset fields |
| Cream | `--cream`, `--hint` | Headings and supporting text |
| Apricot | `--play-face` + `--ink` | Advance play, create, start or confirm |
| Aqua | `--lagoon`, `--tool-face` + `--paper` | Progress, invitation and utility controls |
| Coral | `--warning-text` + `--recess` | Leave or close a room |
| Amber | `--chart-1…5` | Ordered tones, not player identities |
| Focus | `--focus` | Keyboard outline, distinct from selection |
| Crews | `--player-0…3` | Matching marks, pieces and labels across views |

## Visual rules and verification

Use shadcn variants through the existing adapters. Lagoon is a set of roles
derived from the preset, not another theme. Keep aqua for utility actions;
use warm apricot for the main action and brighter gold for an instruction or selection.
Lit top edges and shaded feet make buttons look raised. Use `--keycap` for
tools, `--action-depth` for the primary key, `--pressed` for inset fields
and `--relief` on the outer panel only, not its nested sections.
Check text against both ends of a button gradient, not just its midpoint.
Show a single identifier per seat: a color-ringed portrait for occupied lobby
seats and desktop standings, or a geometric mark for open seats and compact
standings. The [captain banner](../prototype/coast-captain.webp) collapses in
short viewports. The [crew sheet](../prototype/coast-crew.webp) is a 2×2
decorative atlas in seat order.
Tile depth sits behind the playable polygons, not on top of adjacent targets.
The SVG and WebGL renderers read the same player variables; the latter samples
CSS in sRGB before converting to linear material colors.

- Run `npm test` (or `node --test prototype/palette.test.mjs` for the style
  checks alone). It checks the preset fingerprint, shared role ownership, common
  literal paints, Tailwind color utilities, hardcoded font stacks and repeated
  gradients in web sources. Do not update the fingerprint to accommodate a
  screen: derive the needed role instead.
- The source check is a guardrail, not a CSS equivalence engine. It scans styles,
  HTML and JS/TS, including inline SVG. Standalone illustration assets, textures,
  model data and animation files are artwork, not UI variables. System colors
  such as CanvasText remain available in forced-colors mode.
- Run `npm run build` then `npm run test:browser` for the rendered checks:
  keyboard and mobile access, contrast, seat identities, paint and action roles.
  Check both languages and compact landscape before accepting new art.

## Action feedback

Do not insert status rows above or between controls. Indicate waiting on the
existing control. Keep routine move announcements in the game history and
screen-reader live regions. For actionable failures, call `toast.error` from
`sonner`. The shared [shadcn Toaster](../prototype/components/ui/sonner.jsx)
shows messages for eight seconds without intercepting clicks. Keep the same
[`toasterHost()`](../prototype/ui/primitives.jsx) when replacing the body.
Room polls must not replay an unchanged error. Invalid lobby fields keep their
own accessible descriptions after the toast disappears.

## What changed and why

The previous Vite application built its controls in HTML templates and DOM
factories. Coast and its private lobby shared some helpers, but Atlas, Classic
and Three Ports carried independent CSS and control styles. Recoloring those
styles alone would leave four component implementations to maintain.

The [chosen preset](https://ui.shadcn.com/create?preset=b1GM7HHdg) decodes to
Lyra, Space Grotesk, inherited headings, Lucide, small radii, default menu color
and bold menu accent. The dark values follow the [4.24.1 registry](https://github.com/shadcn-ui/ui/blob/shadcn%404.24.1/apps/v4/registry/themes.ts)
and its [theme composition](https://github.com/shadcn-ui/ui/blob/shadcn%404.24.1/apps/v4/registry/config.ts):
mauve base, blue theme, amber chart scale and primary menu accent. The
palette test pins these roles independently of shared game materials.

- [Registry primitives](../prototype/components/ui/) are the shared source
  for buttons, cards, badges, labels, inputs, selects, tables,
  disclosures, dialogs and toasts.
  Use their variants, not a private button stylesheet. In a React view,
  import the primitives directly.
- Use shadcn `Select` for dropdown choices. Keep it mounted in React, as in
  the [language picker](../prototype/ui/language-picker.jsx), so keyboard
  navigation, focus and the popup survive interaction. Do not clone it as HTML.
- On entry, the lobby and boards use the first supported language in the
  browser's preference list. Regional variants such as `es-MX` use Spanish.
  If no language matches, use English. An explicit `?lang=en` or `?lang=es`
  takes precedence over the browser.
- The [DOM adapter](../prototype/ui/primitives.jsx) lets existing game
  controllers render the same stateless components without replacing the game
  engines or mounting React on every board target. It caches empty registry
  variants, not player data. Its HTML arguments are **trusted view markup**:
  escape interpolated text; never pass raw user/network strings.
- The [dialog adapter](../prototype/ui/game-dialog.jsx) keeps the interactive
  shadcn component mounted while open. Focus containment, Escape and accessible
  naming belong to Dialog; each game still owns its confirm/cancel actions.
  Release the dialog and [disclosure](../prototype/ui/game-disclosure.jsx)
  before replacing the whole board. Removing a portal's host alone can leave
  clicks blocked in the lobby. [Trade](../prototype/coast-trade.jsx) uses a
  live Table with labeled numeric inputs, not cloned form state.
- Only the UI surfaces are primitives. Hexes, pieces, dice and voyage paths
  are game content. Their geometry, hit targets and data do not depend on
  React, and seat and route meanings never depend on color alone.
- Edit shared materials, not preset colors or individual screen
  backgrounds. [The Tailwind Vite integration](https://tailwindcss.com/docs/installation/using-vite)
  compiles the semantic utilities for the lobby and boards. The web build serves a same-origin WOFF2 with
  `font-src 'self'`.
  There is no theme toggle,
  preference in storage, runtime font CDN or OS-theme listener.

## Global skills selected

| Installed skill | Decision it informed |
| --- | --- |
| `modern-web-guidance` (Google Chrome) | Retrieved `dark-mode`. Declare the supported scheme in the HTML head and on the root element so native controls, scrollbars and first paint agree. Declare only dark, not the guide's two-theme example. |
| `shadcn` | Decode and initialize the supplied preset with the CLI; generate real registry components; reuse variants and accessible dialog composition. |
| `tailwind-design-system` | Map semantic roles to a single CSS token set shared by the lobby and boards. |
| `frontend-design` and `gamedev-ui-designer` | Keep the map visually dominant. Highlight primary moves, subordinate table chrome, and preserve resource/seat symbols and compact layouts. |

No global skills were installed or updated. A theme switcher and a charting
library would add two features this game does not need: there is one theme,
and the existing board renderers already own their domain geometry.

## Verification

Run `npm test`, `npm run build`, then `npm run test:browser`. The browser
checks exercise both OS color preferences, contrast, chart/seat agreement,
keyboard input, mobile layouts and private rooms. `scripts/vercel-room-browser.test.mjs`
uses a local production fixture, not a live deployment.
