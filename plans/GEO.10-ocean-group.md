# Plan: GEO.10: Ocean group on the map

- **Spec:** #1515
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-04](../docs/requirements.md#pin-04), [EXP-01](../docs/requirements.md#exp-01), [EXP-03](../docs/requirements.md#exp-03), [MAP-04](../docs/requirements.md#map-04), [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

The `/data/pins` answer already holds `unmapped` (GEO.7). No route changes.

1. **Point.** `OCEAN_POINT` (16.5, -34.5) goes in `lib/domain/map/view.mts`, beside `MAX_BOUNDS`. A test checks `inMaxBounds` on it.
2. **Shown days.** `shownDays`, `shownPins` and `nearestShownDay` (`lib/domain/pins/shown.mts`) take an `UnmappedPin`, so an Unmapped pin keeps the date rule of EXP-01 and PIN-04. Only the parameter types change.
3. **Query.** `useUnmappedPins` in `features/pins/query.ts` reads the `['pins']` query with a `select` of `unmapped`. It shares the cache of `usePins`, so it sends no second request.
4. **Component.** `OceanGroup` goes in `CountMarker.tsx`, as `PersonSheet` sits in `PersonPanel.tsx`. It takes `count`, `selected`, `state` and an optional `onClick`:
   - With `onClick`, it is a `button` with the five looks of the draft board.
   - With none, it is a `span` with the D8 role and no hover, focus or pressed look (Spec D4).
   - The name is "No known place · {n} Pins", or "· 1 Pin" for one (Spec D5).

   The halo, focus and ring rules of `.marker` move to one shared class in `CountMarker.module.css`. `OceanGroup` takes them with `composes`. The pill height is a local value (`shape`), as `--disc` is.

5. **Pins layer.** `pinsLayer` takes the Unmapped pins as a fourth argument, with a default of `[]`:
   - `keep` filters them, and `shownPins` gives their days (EXP-03).
   - `markers` adds one `OceanGroup` at `OCEAN_POINT` while the count on the day is above 0. It has no `onClick` (Spec D4) and a fixed key, so a slider drag changes only its count (MAP-04).
   - `description` counts the shown Unmapped pins in both numbers (Spec D3).

   `MapView` draws the markers of a checked row only, so the "Pins" row hides the group. The marker element stops the click and double-click events (`MAP_EVENTS`), so a click opens no popup.

6. **Map route.** `MapWithPins` passes `useUnmappedPins` data to `pinsLayer`. `kept` and `nearest` hold the kept Unmapped pins too. `nearest` exists once the answer holds a Pin or an Unmapped pin. The notice then does not show on a day on which only the group shows. "Jump to" can go to such a day. The group follows the cache as the Pins do (if D9 is the recommended option).
7. **Legend.** `noPlace` joins `LEGEND_ROWS` after `inferred`. `BASE_LEGEND_ROWS` leaves out `inferred` and `noPlace`, so the boards that mount `K.Legend` with no rows do not change. `DRAWN_LEGEND_ROWS` gets the row (Spec D6). The swatch is a `--pin` pill of `size.swatch-wide` × `size.swatch` with a `border.emphasis` white edge.
8. **Dev screens.** `MapNoPlaceScreen` gets the look `ocean` at `/screens/map-no-place/ocean`: the map frame and `OceanGroup` of 3 at 720 × 240, as `Map-ocean-group` draws it. The design check masks the map svg. `/screens/map-no-place/legend` already mounts `LEGEND_ROWS`, so it then draws "No known place". `screens.json` gets `map-ocean-group` and `map-legend-no-place`, blocking.
9. **Draft board.** Card states go in `states.mts`: `OceanGroup` default, hover, focus, pressed, selected, no handler, and 1 Pin. The Components text keeps only the look. Then the local session deletes the draft board and its records.

## Components

| Part           | Component                                                         |
| -------------- | ----------------------------------------------------------------- |
| Ocean group    | missing: `OceanGroup` (`features/map/components/CountMarker.tsx`) |
| Legend row     | `Legend` (`features/map/components/`), a new row                  |
| "Pins" row     | `LayerGroup` (`features/map/components/`), no change              |
| No-pins notice | `NoPinsNotice` (`features/map/components/`), no change            |

Step 7 of Changing the design system swaps the built parts into these boards:

- `Map-pin-count.dc.html`, variants `ocean`, `ocean-list` and `ocean-list-long`: `K.OceanGroup` replaces `groupMarker`.
- `Map-pin-fan-phone.dc.html`, variant `ocean-list`: `K.OceanGroup`, selected.
- `Map.dc.html`, variant `legend-no-place`: `K.Legend` with each row. The ref callback that adds "No known place" goes.

## Decisions

**D8 · The group with no press handler** · Decides: Tech lead

Behaviour 4 gives the accessible name, and Spec D4 makes the group no button until GEO.11. An ARIA name on a `span` with no role does not reach a screen reader. No part of the Spec gives the role.

- **A.** The `span` has `role="img"` and the name as `aria-label`. A screen reader reads the name and "image".
- **B.** The `span` holds the pill text and a hidden " Pins". A screen reader reads the text, with no role. Cost: the group has no name to test, only text.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D9 · The group after a failed reload** · Decides: Tech lead

Behaviour 5 shows no group "after a failed load". After a save, the Pins load again. If that load fails, TanStack Query keeps the last answer, and the map keeps its Pins (`MapWithPins.tsx`).

- **A.** The group follows the last answer that loaded, as the Pins do. A failed first load shows no group. Behaviour 5 then reads "after a failed first load".
- **B.** The group goes after each failed load, and the Pins stay. Cost: the "Pins" row then counts Pins that the map does not draw.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A new file `OceanGroup.tsx`: the Where cell of `docs/patterns/components.md` lists each control file, and that path is a hand-back path.
- A MapLibre symbol layer for the group: the board draws an HTML pill, and a symbol cannot be a button in GEO.11.

## Files that change

| File                                                                                                                                           | Origin     | New / changed | What                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------ |
| `lib/domain/map/view.mts`, `lib/domain/map/__tests__/view.test.ts`                                                                             | planned    | Changed       | `OCEAN_POINT`                                                            |
| `lib/domain/pins/shown.mts`, `lib/domain/pins/__tests__/shown.test.ts`                                                                         | planned    | Changed       | Take an `UnmappedPin`                                                    |
| `features/pins/query.ts`, `features/pins/index.ts`, `features/pins/__tests__/query.test.tsx`                                                   | planned    | Changed       | `useUnmappedPins`                                                        |
| `features/map/components/CountMarker.tsx`, `CountMarker.module.css`, `features/map/components/__tests__/CountMarker.test.tsx`                  | planned    | Changed       | `OceanGroup` (D8)                                                        |
| `features/map/layers/pins.ts`, `features/map/__tests__/layers.test.ts`                                                                         | planned    | Changed       | Group marker, row numbers                                                |
| `app/@map/MapWithPins.tsx`, `app/@map/__tests__/MapWithPins.test.tsx`                                                                          | planned    | Changed       | Unmapped pins to the layer and `nearest` (D9)                            |
| `lib/ui/legend.mts`, `features/map/components/Legend.tsx`, `Legend.module.css`                                                                 | planned    | Changed       | Row `noPlace`                                                            |
| `features/map/components/__tests__/Legend.test.tsx`                                                                                            | planned    | Changed       | `BASE_LEGEND_ROWS` also leaves out `noPlace`                             |
| `features/map/components/__tests__/MapShell.test.tsx`                                                                                          | planned    | Changed       | The live legend has "No known place"                                     |
| `e2e/fixture-inferred-pin.spec.ts`                                                                                                             | planned    | Changed       | Its legend test expects "No known place" on each Map date (Spec D6)      |
| `e2e/gallery-looks.spec.ts`                                                                                                                    | planned    | Changed       | "drawn marks" finds one pill swatch; `OceanGroup` looks                  |
| `e2e/fixture-ocean-group.spec.ts`                                                                                                              | planned    | New           | Count, window, filter, drag, zoom, row, notice, phone, legend            |
| `lib/design/bundle.mts`, `lib/design/__tests__/bundle.test.ts`                                                                                 | planned    | Changed       | `OceanGroup` in `CONTROLS`                                               |
| `lib/design/states.mts`, `lib/design/__tests__/react-18-cases.tsx`                                                                             | planned    | Changed       | `OceanGroup` states                                                      |
| `app/screens/map-no-place/MapNoPlaceScreen.tsx`, `app/screens/map-no-place/ocean/page.tsx`, `app/screens/map-no-place/__tests__/page.test.tsx` | planned    | Changed, new  | Look `ocean`                                                             |
| `design/screens.json`                                                                                                                          | planned    | Changed       | Two blocking entries                                                     |
| `lib/design/__tests__/screens.test.ts`                                                                                                         | planned    | Changed       | `NO_ENTRY` loses three names; the `map-no-place` blocker names the group |
| `design/topics/components.md`                                                                                                                  | planned    | Changed       | Trim the group and legend bullets to the look                            |
| `design/canvas/project/Map-pin-count.dc.html`, `Map-pin-fan-phone.dc.html`, `Map.dc.html`                                                      | planned    | Changed       | Step 7 swaps                                                             |
| `design/canvas/project/Draft-ocean-group.dc.html`, `design/source/draft-ocean-group.html`, `design/draft-ocean-group.jpg`                      | planned    | Deleted       | Draft board                                                              |
| `design/DESIGN.md`, `design/canvas/export.json`, `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts`              | planned    | Changed       | Records of the draft board; 144 snapshots to 143                         |
| `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                      | planned    | Changed       | Steps 3 to 5                                                             |
| `lib/design/__tests__/cards.test.ts`, `scripts/__tests__/design-system.test.ts`                                                                | additional | Changed       | One more card: 19 Map cards and 81 cards                                 |
| `e2e/pin-form.spec.ts`                                                                                                                         | additional | Changed       | The total of the Pins row counts `unmapped` too                          |
| `app/screens/map-frame.tsx`                                                                                                                    | additional | Changed       | `BoardGroups` takes `groups`, so the legend board imports it             |
| `plans/GEO.10-ocean-group.md`                                                                                                                  | planned    | Changed       | This table and Deviations                                                |

## Order of work

1. `view.test.ts` and `shown.test.ts` fail first. Then `OCEAN_POINT` and the types.
2. `CountMarker.test.tsx` fails on the group. Then `OceanGroup` and its CSS.
3. `layers.test.ts` fails on the marker and the row text. Then `pinsLayer`, `useUnmappedPins` and `MapWithPins`, test first.
4. Legend row, then the changed tests of the Files table.
5. Card states, dev screen, `screens.json`, the e2e spec.
6. Step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system): `npm run design-system`.
7. The tech lead's local session runs steps 3 to 5 and 7, and deletes the draft board. The CI build asks in the PR, and leaves the PR a draft.

## Risks

- `OCEAN_POINT` sits west of `FIRST_VIEW`. A phone shows only the right end of the group in the first view (Spec concern). The e2e test pans to the point.
- The shared CSS class changes `CountMarker`. Its card states and `map-pin-count` prove that its looks stay.
- Each dev screen that mounts `Legend` with no rows keeps its look. A screen that mounts `MapShell` draws the new row; no `screens.json` entry mounts it.

## Proof

| Acceptance check                                    | Proven by                                                             |
| --------------------------------------------------- | --------------------------------------------------------------------- |
| 1840–1855 residence: "· 1" at 1850, none at 1860    | `layers.test.ts` (`// PIN-10`), `fixture-ocean-group.spec.ts`         |
| "ABT 1850" counts as a Pin with a Place             | `layers.test.ts` (`// PIN-04`)                                        |
| Window 5: the four edge days                        | `layers.test.ts` (`// EXP-01`)                                        |
| Window 0 removes the group                          | `layers.test.ts` (`// EXP-01`)                                        |
| Two Persons: "· 2"; surname filter: "· 1"           | `MapWithPins.test.tsx` (`// EXP-03`)                                  |
| Drag: group goes, no `/data/pins` request           | `fixture-ocean-group.spec.ts` (`// MAP-04`)                           |
| Point inside `MAX_BOUNDS`; stays on zoom and pan    | `view.test.ts`, `layers.test.ts`, `fixture-ocean-group.spec.ts`       |
| Name "· 3 Pins" and "· 1 Pin"                       | `CountMarker.test.tsx`                                                |
| Row off: no group                                   | `fixture-ocean-group.spec.ts`                                         |
| "2 of 3 shown on this date"                         | `layers.test.ts`                                                      |
| No notice with only an Unmapped pin; "Jump to 1855" | `MapWithPins.test.tsx`, `fixture-ocean-group.spec.ts`                 |
| Live map: no button, no focus, no popup             | `layers.test.ts`, `fixture-ocean-group.spec.ts`                       |
| With a handler: a button that calls it              | `CountMarker.test.tsx`                                                |
| A saved Pin with no Place counts after the reload   | `MapWithPins.test.tsx`                                                |
| Phone: the group shows its count                    | `fixture-ocean-group.spec.ts` (`// NFR-05`)                           |
| Live legend row after "Inferred place"              | `Legend.test.tsx`, `MapShell.test.tsx`, `fixture-ocean-group.spec.ts` |
| `design:check` on the two screens                   | The `design` job                                                      |
| Draft board and records gone                        | `screens.test.ts`, `design.test.ts`                                   |
| Steps 2 to 7 ran; canvas copy sha256                | The PR Evidence; the `gallery` job                                    |
| Checks pass at 100%                                 | CI                                                                    |

## Out of scope

- The list that a click opens, and the selected look on the live map: GEO.11 (#1516).
- The rows of the Person panel: GEO.12 (#1517).

## Deviations

- Big: `lib/design/__tests__/cards.test.ts` and `scripts/__tests__/design-system.test.ts` count one more card, for `OceanGroup`. The approved plan did not list them.
- Big: `e2e/pin-form.spec.ts` counts the Unmapped pins in the total of the Pins row, as Spec D3 does. The approved plan did not list it.
- The halo of the selected ring also insets by the width of the ring's border, so it ends 4px past the ring, as the draft board drew it. `e2e/gallery-looks.spec.ts` checks it.
- The proof of "Window 0" is in `layers.test.ts`, which tests the group at each window.
- `BoardGroups` takes a `groups` prop, so `MapNoPlaceScreen` copies no `LayerGroup` rows.
- The `OceanGroup` card holds no "no handler" state: a card gives each state the same no-op `onClick`. Its Vitest test and `fixture-ocean-group.spec.ts` prove that look.
- The `OceanGroup` card names the bullet "Ocean group marker" (`design:` field).
- `MapNoPlaceScreen` look `legend` now draws the Basemap group and the count 2 on Filters, as the board `map-legend-no-place` does.
- `useFilteredPins` calls `useUnmappedPins` itself, and `useNearest` holds the `nearest` rule, to keep each function under the line limit.
- `pinsLayer` takes `keep` as `(pin: UnmappedPin) => boolean`. `layers.test.ts` types `notBirth` the same way.
- `e2e/pin-form.spec.ts` failed in two local runs (`saves a Pin for a new Person that shows inside its dates`, and a repeat run of `saves a Pin at the point of a Look up pick`). Neither reads the Unmapped pins. A repeat run on one server keeps the saved Pins.
