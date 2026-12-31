# Plan: C1824: Thin the dotted line of African areas

- **Spec:** #1824
- **Requirement IDs:** [BND-10](../../docs/requirements.md#bnd-10), [NFR-06](../../docs/requirements.md#nfr-06)
- **Status:** draft

## Approach

Change one token value: `map.area.width` goes from 2 to 0.8 in `design/kinscape.tokens.json`. `npm run tokens` writes `design/tokens.generated.ts`. The map and the Legend read the token, so they need no code change:

- `features/map/layers/areas.ts` sets `line-width` to `map.area.width` and `line-dasharray` to `[Number.EPSILON, map.area['dot-gap']]`. MapLibre scales the dash array by the line width, so the dots are 2 px apart.
- `features/map/components/Legend.tsx` sets `--legend-area-width` to `${map.area.width}px`. `Legend.module.css` draws the glyph edge with it.

A new unit test proves the Why of the Chore: the area line is no heavier than a district line (`map.district.width`, 0.8).

The boards hold the old values as literals in `design/canvas/project/board-helpers.js` only (D1):

- The `dot` of `mapParts` (line 269): `stroke-width="2"` becomes `0.8`, and `stroke-dasharray="0 5"` becomes `0 2`. The `areas` and `contested` views both use it.
- The `area-line` row of `MAP_LAYERS` (line 703): `line-width 2` becomes `line-width 0.8`. The sample dots become `0 50% / 2.5% 4.44% repeat-x`. A tile is then 2 px by 1.6 px of the 80 × 36 px box. The `closest-side` circle has a radius of 0.8 px, so the solid dot is 0.8 px wide.

These six base boards read the helper and show the change. Each one gets an export in step 4.3, and no file edit:

| Board                       | Snapshots that change                                                 |
| --------------------------- | --------------------------------------------------------------------- |
| `Map.dc.html`               | `map-areas`, `map-contested`, `map-search-contested`, `map-districts` |
| `Map-pin-fan-phone.dc.html` | `map-areas-phone`, `map-contested-phone`                              |
| `Map-phone-states.dc.html`  | `map-areas-layers-phone`, `map-districts-phone`                       |
| `Map-pin-count.dc.html`     | `pin-popup-contested`                                                 |
| `Map-style.dc.html`         | `map-style`                                                           |
| `Map-style-phone.dc.html`   | `map-style-phone`                                                     |

The wrappers `Map-contested`, `Map-phone-contested`, `Map-pin-contested` and `Map-search-contested` import these boards. They change with them.

## Decisions

**D1 · The boards that the build edits** · Decides: Tech lead

What to change says "Edit each board that draws an area line or shows that row". On `main`, no board file holds the old values. `design/canvas/project/board-helpers.js` holds each literal: the `dot` of `mapParts` (line 269) and the `area-line` row of `MAP_LAYERS` (line 703). Six base boards read these helpers, and four wrapper boards import those six.

- **A.** Edit `board-helpers.js` alone. Export the six base boards in step 4.3. Publish `board-helpers.js` in step 4.4. Edit no `*.dc.html` file. Cost: none.
- **B.** Also edit each of the six base boards. Cost: six edits that do not change the drawing.
- **Other:** your own.

Recommended: A, because the helper is the one home of the values, and each board follows it.

**D2 · The Legend glyph under 1 px** · Decides: Tech lead

The done check says that the Legend draws the edge of its "Approximate area" glyph at the new width. The glyph edge is a CSS `border: var(--legend-area-width) dotted` (`features/map/components/Legend.module.css:55`). Chromium can draw a border under 1 device px as 1 device px. On a screen at a pixel ratio of 1, the edge can then draw 1 px wide. The browser also sets the dot spacing of a `dotted` border, not `map.area.dot-gap`.

- **A.** Keep the CSS border. It reads `0.8px` from the token, and the card image shows the thinner edge. Cost: none. On a screen at a pixel ratio of 1, the edge can draw 1 px wide.
- **B.** Draw the edge as an SVG `rect` with `stroke-width` `map.area.width` and `stroke-dasharray` `0 <dot-gap × width>`, as the map does. Cost: a new SVG in `Legend.tsx`, a CSS change, and new Vitest and gallery checks.
- **Other:** your own.

Recommended: A, because the glyph follows the token already, and a 1 px edge and a 0.8 px edge look the same at swatch size.

## Alternatives considered

- A test that `map.area.width` is 0.8: it types the value again. The test against `map.district.width` derives the limit from its source.
- Change `map.area.dot-gap` too: the Constraints keep it at 2.5 (BND-10).

## Files that change

| File                                     | Origin  | New / changed | What                                                                                                       |
| ---------------------------------------- | ------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `lib/design/__tests__/map-area.test.ts`  | planned | changed       | New test: `map.area.width` is no more than `map.district.width` (BND-10, NFR-06). The `dot-gap` test stays |
| `design/kinscape.tokens.json`            | planned | changed       | `map.area.width` 2 → 0.8                                                                                   |
| `design/tokens.generated.ts`             | planned | changed       | `npm run tokens` writes `map.area.width` 0.8                                                               |
| `design/canvas/project/ds/kinscape/`     | planned | changed       | Step 2: `npm run design-system:copy` writes the Legend in the bundle                                       |
| `design/canvas/project/board-helpers.js` | planned | changed       | Hand-back, local session (D1): the `dot` of `mapParts` and the `area-line` row of `MAP_LAYERS`             |
| `design/canvas/project/canvas.json`      | planned | changed       | Step 4: the sync sets `version` and `copiedAt` of `designSystems`                                          |
| `design/canvas/VERSION`                  | planned | changed       | Step 4: line 2                                                                                             |

The render workflow writes the snapshots and JPGs of the boards above and `design/cards/Legend-1440.png`. No run edits them by hand.

## Order of work

1. CI build, step 1:
   1. Add the new test to `map-area.test.ts`. Run it, and see it fail on 2 > 0.8. Paste the line in Evidence.
   2. Set `map.area.width` to 0.8. Run `npm run tokens`.
   3. Run the checks of a CI build.
2. CI build, step 2: run `npm run design-system`, then `npm run design-system:copy`. Commit the copy.
3. CI build: step 3 does not run, because boards show the change. Push. Ask the tech lead in the PR to run step 4. Leave the PR a draft. Add `hand-back`.
4. Local session, step 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system):
   1. Run [Syncing the canvas](../../design/CANVAS.md#syncing-the-canvas).
   2. Edit `board-helpers.js` as _Approach_ says.
   3. Run `npm run design:export -- --board <file>` for each of the six base boards. If an export fails, stop.
   4. Publish `board-helpers.js` to the canvas.
   5. `list` the canvas. Compare the sha256 of `board-helpers.js` with the repo copy. Set line 2 of `canvas/VERSION`.
   6. Discard the exported `source/` changes. Commit `design/canvas/` alone. Push.
   7. Run the workflow Design: Render snapshots once.
5. Local session: check that each file under `design/canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`, except `assets/`, `design-system.json` and `checksums.json`.

## Risks

- A 0.8 px line with `dot-gap` 2.5 can look solid on a phone at a high zoom of the browser. The tech lead tried the values on the built map, and the line read as dotted. Check the `map-areas-phone` snapshot after the render.
- The sample dots of the `area-line` row are 0.8 px gradients, so the render can draw them faint. Check the `map-style` and `map-style-phone` snapshots.
- A Legend edge under 1 px can draw 1 px wide (D2).

## Proof

| Acceptance check                                                                              | Proven by                                                                                   |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| The token files hold `map.area.width` 0.8 and `map.area.dot-gap` 2.5                          | New test in `map-area.test.ts`; the `dot-gap` test there; the diff of `tokens.generated.ts` |
| `area-lines` has `line-width` 0.8 and `line-dasharray` `[Number.EPSILON, 2.5]`                | `features/map/__tests__/layers.test.ts` (reads the token)                                   |
| The Legend draws the glyph edge at the new width; its card image shows it                     | `design/cards/Legend-1440.png` from the render workflow ("Legend · drawn marks")            |
| Each board draws the area line 0.8 px wide, dots 2 px apart; Map style reads `line-width 0.8` | The snapshots of the six boards, from the render workflow                                   |
| Steps 2 to 4 are done                                                                         | The commits of step 2 and step 4; the `gallery` job compares the copy                       |
| The `ds/kinscape/` files match `.design-system/project/` by sha256                            | Order of work, step 5; the `gallery` job                                                    |

## Out of scope

- `map.area.colour`, `map.area.fill`, the area names, and the Polity, district, river and coast lines.
- The `line-dasharray [0, 2.5]` text of the `area-line` row. The map uses `Number.EPSILON` for 0, and the Chore does not name this text.

## Deviations
