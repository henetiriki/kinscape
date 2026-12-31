---
paths:
  - 'design/kinscape.tokens.json'
  - 'app/tokens.css'
  - 'app/layout.tsx'
  - 'app/components/**'
  - 'features/*/components/**'
  - 'lib/ui/**'
---

# Foundations

## Brand

- The icon is `app/icon0.svg`: a white tree on forest green, with a 25% corner radius. Never recolour it.
- Wordmark: the icon, then "KinScape" in Bricolage Grotesque 700.
- Tagline: "Borders move. Places don't."

## Fonts

| Font                | Weights                           | Used for                                                |
| ------------------- | --------------------------------- | ------------------------------------------------------- |
| Bricolage Grotesque | 700                               | Wordmark, page titles, the place name in a popup        |
| Public Sans         | 400, 500, 600, italic 400 and 500 | All UI text and every map label                         |
| JetBrains Mono      | 400, 500                          | Dates, coordinates, keyboard hints, code. Ligatures off |

Components set these styles with `<Text variant>` (`app/components/foundation/Text.tsx`). The Text component card shows them.

All three are OFL fonts. The app and the snapshots load the same `@fontsource` files, pinned in `package-lock.json`. Map labels need Public Sans Regular, SemiBold and Italic as glyph PBFs too (see [Map style](map.md#map-style)).

| Style                           | Font · size / line · weight                | Used for                           |
| ------------------------------- | ------------------------------------------ | ---------------------------------- |
| Display (`display`)             | Bricolage 49 / 60 · 700 · tracking −0.02em | Sign-in headline                   |
| H1 (`h1`)                       | Bricolage 39 / 48 · 700 · −0.02em          | Page title; 31 / 40 on a phone     |
| H2 (`h2`)                       | Bricolage 25 / 32 · 700                    | Dialog and section titles          |
| H3 (`h3`)                       | Bricolage 20 / 24 · 700                    | Place name in a popup, cards       |
| Title (`title`)                 | Public Sans 16 / 24 · 600                  | Notice titles, row titles          |
| Body (`body`)                   | Public Sans 16 / 24 · 400                  | Panels, popups, sign-in, fields    |
| Label (`label`)                 | Public Sans 13 / 20 · 600                  | Field labels, layer rows           |
| Small (`small`)                 | Public Sans 13 / 20 · 400, `--ink-3`       | Helper text, footnotes             |
| Credits (`credits`)             | Public Sans 11 / 16 · 400, `--credits`     | Credits line and scale bar         |
| Overline (`overline`)           | Public Sans 11 / 16 · 600, caps, 0.1em     | Section headings, layer groups     |
| Control (`control`)             | Public Sans 16 / 24 · 600                  | 48px and 40px buttons, controls    |
| Control small (`control-small`) | Public Sans 13 / 20 · 600                  | 28px buttons                       |
| Chip (`chip`)                   | Public Sans 13 / 20 · 600                  | Chip that is on                    |
| Chip off (`chip-off`)           | Public Sans 13 / 20 · 400                  | Chip that is off                   |
| Link (`link`)                   | Public Sans 16 / 24 · 500                  | Links in running text              |
| Link small (`link-small`)       | Public Sans 13 / 20 · 500                  | Links in helper text and footnotes |
| Mono title (`mono-title`)       | JetBrains Mono 20 / 32 · 500               | Map date field                     |
| Mono (`mono`)                   | JetBrains Mono 16 / 24 · 400               | Fuzzy date field                   |
| Mono caption (`mono-caption`)   | JetBrains Mono 13 / 20 · 400               | Dates and coordinates in lists     |

A size is 16px × 1.25ⁿ, rounded to a pixel, and at least 11px. A line height is the size × 1.25 for a heading role and × 1.5 for each other role, rounded to the nearest multiple of 4px. A halfway value takes the larger multiple. Keep running text under 68 characters a line.

## Colours

[`design/kinscape.tokens.json`](../kinscape.tokens.json) holds every value (colours, type, spacing, radii, shadows, focus, motion and the map). The app reads the tokens as CSS custom properties. Colours are `--brand` and `--ink-3`; other groups keep their group name (`--radius-panel`). Use a token, never its value. The usage text of a colour token in the design system gives its role and its contrast ratio. The `$description` of each token says where it is used.

Text colours pass 4.5:1 on `--surface` and `--surface-2`. Each system text colour passes on its own background. Field borders, system borders and icons, and the focus ring pass 3:1. Colour never carries meaning alone: event types have shapes, the map hatches contested claims and dashes approximate borders (NFR-06).

## Shape and depth

The `$description` of each `radius` and `shadow` token says where it goes.

| Token    | Value                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rounding | Steps of 4, 8, 12 and 16px, plus full for pills and circles. A part inside another takes the outer rounding minus the gap, as a `calc()`                |
| Spacing  | Steps of 4, 8, 12 and 16px, then ×√2 on the 4px grid: 24, 32, 44, 64, 92. 16–24 inside panels, 24 between floating elements on desktop                  |
| Touch    | Targets at least 44px. Controls are 28, 40 and 48px tall (small, medium, large). Each under 44px has a 44px hit area                                    |
| Focus    | 2px `--focus-ring` outline, 4px offset, on `:focus-visible` only. Fields: see Text field                                                                |
| Icons    | 24px grid, 2px stroke, round caps and joins, `currentColor`. Draw at 16, 20 or 24px: `size.icon-s`, `-m` and `-l`. An icon-only button carries the name |

## Motion

`design/kinscape.tokens.json` holds the `motion` tokens.

| Token           | Use                                                                     |
| --------------- | ----------------------------------------------------------------------- |
| `press`         | Hover, press: colour and border only                                    |
| `popup`         | Popups, menus: fade and 4px rise                                        |
| `sheet`         | Phone sheet: slides; follows the finger while dragged                   |
| `label`         | Names and Pin glyphs on the map fade in and out                         |
| `read`          | A wait, not a step: a success Toast and the date notice leave after 4 s |
| `loading-delay` | Wait before the loading card                                            |
| `spin`          | One turn of the busy spinner of a Button, with no easing curve          |
| `easing`        | The curve of each motion: write it after the duration                   |
| `press-offset`  | Button press: 1px down                                                  |
| `rise-offset`   | Toast: starts 4px low and rises                                         |
| `autofill-hold` | Field autofill: holds the field colour. Not a UI motion                 |

A map date change redraws at once. Only the names and the Pin glyphs on the map fade. Do not show a loader (NFR-01).

Under `prefers-reduced-motion`, drop every transition except a colour change. Make Play step with no easing curve.
