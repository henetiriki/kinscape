---
paths:
  - 'features/map/**'
  - 'lib/ui/EventGlyph.tsx'
  - 'design/source/kse-*.svg'
  - 'data/sources.json'
---

# Map

## Event glyphs

Each Event type is one 24 × 24 path. It uses `currentColor` (`--pin`) as its fill and is 1em square. The order is the same everywhere.

| Event      | SVG                           |
| ---------- | ----------------------------- |
| Birth      | `kse-birth.svg`               |
| Baptism    | `kse-baptism-christening.svg` |
| Residence  | `kse-residence.svg`           |
| Marriage   | `kse-marriage.svg`            |
| Divorce    | `kse-divorce.svg`             |
| Death      | `kse-death.svg`               |
| Burial     | `kse-burial.svg`              |
| Land       | `kse-land.svg`                |
| Occupation | `kse-occupation.svg`          |
| Other      | `kse-other.svg`               |

On the map these are SDF icons with a 2px white halo.

## Map style

MapLibre GL draws every map visual: flat fills, solid or dashed lines, `fill-pattern` hatch and land texture, circles and SDF symbols. [map-style.jpg](../map-style.jpg) shows the full layer stack. The map colours:

| Use                     | Value                                                                                                                                                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sea (background)        | `map.sea`                                                                                                                                                                                                                              |
| Land                    | `map.land`                                                                                                                                                                                                                             |
| Coastline               | `map.coastline`                                                                                                                                                                                                                        |
| Rivers                  | `map.river`, wider with zoom                                                                                                                                                                                                           |
| Polity border           | `map.border`; dashed when confidence is low; no line on the coast                                                                                                                                                                      |
| District border         | `map.district`; dashed like a polity border; no coast line; under the borders                                                                                                                                                          |
| District name           | SemiBold, `map.district-label`; halo; from zoom 6; over the district and area lines, under the area names and colony borders; moves above or below its point by `map.area.label-offset` if a name takes it; hidden if no place is free |
| Changed border (MAP-11) | `map.changed` (`--brand`), fades out                                                                                                                                                                                                   |
| Polity fills            | `map.polity`, keyed by Polity id; `default` for any other (muted tints of similar lightness)                                                                                                                                           |
| Approximate area        | `map.area.fill`, `map.area.colour` dots, `map.area.width`, `map.area.dot-gap`; label `map.area.label`, wrap `map.area.max-width`                                                                                                       |
| Contested hatch         | 45° stripes, 3px in 9px, `map.hatch`                                                                                                                                                                                                   |
| Land texture            | `map.texture.opacity`; under the borders                                                                                                                                                                                               |
| Polity label            | Public Sans SemiBold, uppercase; `map.polity-label`; contested note in italic `map.contested-label`                                                                                                                                    |
| Place label             | Public Sans Medium; `map.place-label`; dot `map.place-dot`                                                                                                                                                                             |
| Water and river labels  | Public Sans Italic; `map.water-label`, `map.river-label`; sizes in tokens                                                                                                                                                              |
| Context labels          | Public Sans Italic, uppercase, `map.context-label`                                                                                                                                                                                     |
| Quiet labels            | `map.muted-label`                                                                                                                                                                                                                      |
| Label halo              | `map.label-halo`                                                                                                                                                                                                                       |
| Pins                    | `map.pin`, with its `halo` ring; `map.pin.fuzzy-opacity` when the date is uncertain                                                                                                                                                    |
| Uncertainty halo        | `map.pin-halo`; radius grows with date uncertainty                                                                                                                                                                                     |
| Selected point          | `map.selected` (`--brand`)                                                                                                                                                                                                             |
| Inferred Place          | `map.inferred`: a dashed ring of 14 dashes under the glyph, drawn as an image                                                                                                                                                          |

Avoid what MapLibre can't do: shadows, glows or gradients on polygons, dashed circle outlines, and boxes behind labels. Anything you click or type into is HTML over the map.

Each paint and layout size in `features/map/` reads a `map` token. `lib/design/map-sizes.mts` fails a number literal in a key that `SIZE_KEY` matches, or in a zoom stop. A test file passes.

## Attributions

The design fixes the format of each credit (NFR-08). The licence checks (BND-06) supply the text.

- One sources file lists each source: layer, title, author, licence, licence link, attribution text and check date. Check its licence. Then add it.
- **Credits line** under the date dock is one line at every width: a "Credits" button with the `info` icon, " · " and an "Attributions" link. `type.credits`, `--credits`.
- **Credits card:** The "Credits" button sets `aria-expanded`. It opens a card above the line with the attribution text of the sources shown, joined with " · ". The card covers the dock's corner and moves nothing. A second press, a press outside it or Esc closes it. A dialog on top keeps the card open.
- The scale bar sits under the Layers panel: left at the gutter, bottom at `credits-bottom`. It uses `type.credits` in `--credits` on `--white-60`, with a 1px `--credits` rule on the left, bottom and right. MapLibre sets the distance and width. A phone hides it.
- **Sources and attributions dialog** opens from the "Attributions" link or the account menu. It lists each source's layer, name, detail, licence and check date.
- The boards show a fixed source sample. Their credits line shows the layer and attribution of each `data/sources.json` row. `sources-boards.test.ts` checks both.
