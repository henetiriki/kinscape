# Plan: GEO.9: The look of a Pin with an inferred Place

- **Spec:** #1514
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-05](../docs/requirements.md#pin-05), [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

The map, popup and legend read `MapPin.inferredFrom` (GEO.7). No route changes.

1. **Tokens.** `map.inferred` gets `radius` 13, `width` 2, `dashes` 14 and `halo-width` 4.5, from the notes of `Draft-inferred-pin.dc.html`. Its colours refer to `map.pin`. `npm run tokens` writes the outputs. `design/topics/map.md` gets a row for it.
2. **Ring image.** `dashedRing` in a new `lib/domain/map/ring.mts` gives the path of the dashed ring from the tokens: one arc segment for each dash, around the centre of the 24 × 24 box. The ring draws at `icon-size` 1, so its outer edge sits 14px from the centre, inside the 16px of `iconImage` (`features/map/icons.ts`).
3. **Pins layer.** `featureOf` adds `inferred: true` for a Pin with `inferredFrom`. Two style layers go after `pins-selected` and before `pins`:
   - `pins-inferred-halo`: a circle with a white stroke of `halo-width` at the ring radius;
   - `pins-inferred`: a symbol with the ring image in `map.pin.colour`, at full opacity (if D8 is the recommended option).

   Their filter is the span filter and `inferred`. The halos layer stays `before: 'pins-halo'`, so it draws under the ring. The selected ring (16px) draws outside the dashed ring. The fan and the count marker do not change (Spec D1): `groupByPlace` already groups the Pin at the position of its Place.

4. **Name helper.** `fanPinName` moves from `PinFan.tsx` to `lib/ui/EventGlyph.tsx`, beside `eventLabel`. It takes `{ event, reading }`. `PinFan`, `PinRow` and `PinPopup` import it.
5. **Popup.** `PinPopup` gets `inferred?: { from: string; onGive?: () => void }`. With it:
   - The loaded state draws the Place line as "Place inferred from {from}", with no span and no `onOpen`, as the board note says.
   - A floating popup with `onGive` adds a `TextLink` "Give a place" under the line. Its name is "Give a place, " and the `fanPinName` of the Pin.
   - No state draws "Add a pin here" or "Edit" (Spec D2). The failed state keeps "Try again".
6. **Map route.** `pinProp` finds the Pin that gave the Place in the `usePins` data, once for each open popup. `OpenPinPopup` passes `inferred`, with `from` from `fanPinName` of that Pin. It passes no chain, no `onAddHere`, no `onEdit` and no Place names target (if D7 is the recommended option). On a desktop, `onGive` calls `edit(pin.id, pin.placeId)` and closes the popup. The edit fields of a Pin with no Place have no point, so `atPinPoint` treats the inferred Place as not the Pin's own (Spec D4).
7. **Legend.** `inferred` joins `LEGEND_ROWS` after `uncertain`, as `map-legend-no-place` orders it. A new `BASE_LEGEND_ROWS` holds each row but `inferred`, and `Legend` takes it as the default. The boards mount `K.Legend` with no rows, so they do not change. `DRAWN_LEGEND_ROWS` derives from `LEGEND_ROWS` with no `contested` (Spec D5). The swatch is the disc of "Uncertain date" inside a dashed circle. Its sizes are local values with the reason `drawing`.
8. **Dev screens.** `MapPinPopupScreen` gets the look `inferred` at `/screens/map-pin-popup/inferred`, for `pin-popup-inferred` and `pin-popup-inferred-phone`. A new folder `app/screens/map-no-place/` gives two screens:
   - `map-pin-inferred`: the map frame alone. The design check masks the map svg, which draws the ring on the board.
   - `legend/`: `map-legend-no-place`, with no Boundaries group and the Legend with `LEGEND_ROWS`. It stays non-blocking (Spec D3).
9. **Draft board.** Card states `PinPopup · inferred` and `PinPopup · inferred sheet` go in `states.mts`. The Components text keeps only the look. Then the local session deletes the draft board and its records.

## Components

| Part                   | Component                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| Dashed ring on the map | missing: Pins layer images (`features/map/layers/`), from `Draft-inferred-pin.dc.html`            |
| Popup line and link    | `PinPopup`, `PlacedPinPopup` (`app/components/overlays/`), `TextLink` (`app/components/actions/`) |
| Legend row             | `Legend` (`features/map/components/`), a new row                                                  |
| Fan and count marker   | `PinFan`, `CountMarker` (`features/map/components/`), no change                                   |

Step 7 of Changing the design system swaps the built parts into these boards:

- `Map-pin-count.dc.html`, variant `popup-inferred`: `PlacedPinPopup` with `inferred`.
- `Map-pin-fan-phone.dc.html`, variant `popup-inferred`: `PinPopup` with `inferred`.
- `Map.dc.html`, variant `legend-no-place`: `Legend` with `LEGEND_ROWS`. Its ref callback then adds only "No known place" (GEO.10).

The `inferred` variant keeps its map svg.

## Decisions

**D7 · The popup of a Pin with an inferred Place while it loads** · Decides: Tech lead

Behaviour 3 and Spec D6 keep the line and "Give a place" out of the loading state. Behaviour 5 removes "Add a pin here" and "Edit". On `main`, a loading popup draws two chain bars and disables both buttons (`PinPopup.tsx`, `MapWithPins.tsx`). No board draws this state. The `MapPin` holds `inferredFrom`, so the popup knows before the details load.

- **A.** The loading popup draws no chain bars and no action row. The date lines and the address bar show.
- **B.** The loading popup draws the chain bars as now, with no action row. The bars go when the details load.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D8 · The ring of a Pin with an uncertain date** · Decides: PO

EXP-02 fades the glyph of a Pin with a Fuzzy date to `map.pin.fuzzy-opacity`. Behaviour 1 keeps that rule, and does not say if the dashed ring fades too. `map-pin-inferred` draws an exact date only. The legend swatch of `Draft-inferred-pin.dc.html` draws the faded disc in a full ring.

- **A.** The ring stays at full opacity, as the legend swatch draws it.
- **B.** The ring fades with the glyph.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D9 · Size** · Decides: Tech lead

The Spec estimate is about 1,180 lines. The cap of `scripts/pr-checks.mts` is 660.

- **A.** Accept the size.
- **B.** Split the Spec: the legend row goes to a new Spec. Cost: the draft board stays until both merge.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A dashed circle paint: MapLibre cannot dash a circle.
- `inferred` in the default rows of `Legend`: each map board would change.

## Files that change

| File                                                                                                                                                                                            | New / changed | What                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------- |
| `design/kinscape.tokens.json`, `design/tokens.generated.ts`, ~~`app/tokens.css`~~                                                                                                               | Changed       | `map.inferred`                                                 |
| `lib/domain/map/ring.mts`, `lib/domain/map/__tests__/ring.test.ts`                                                                                                                              | New           | `dashedRing`                                                   |
| `features/map/layers/pins.ts`, `features/map/__tests__/layers.test.ts`, `features/map/__tests__/style.test.ts`                                                                                  | Changed       | `inferred` property, ring layers and icon                      |
| `lib/ui/EventGlyph.tsx`, `lib/ui/__tests__/EventGlyph.test.tsx`                                                                                                                                 | Changed       | `fanPinName`                                                   |
| `features/map/components/PinFan.tsx`, `features/map/components/PinRow.tsx`, `features/map/components/__tests__/PinFan.test.tsx`                                                                 | Changed       | Import `fanPinName`                                            |
| `app/components/overlays/PinPopup.tsx`, `app/components/overlays/__tests__/PinPopup.test.tsx`                                                                                                   | Changed       | `inferred` (D7)                                                |
| `app/@map/MapWithPins.tsx`, `app/@map/__tests__/MapWithPins.test.tsx`                                                                                                                           | Changed       | The Pin that gave the Place, "Give a place"                    |
| `app/@map/useAddPin.tsx`, `features/people/components/types.ts`                                                                                                                                 | Changed       | An optional `placeId` for an inferred Pin                      |
| `lib/ui/legend.mts`, `features/map/components/Legend.tsx`, `Legend.module.css`, `features/map/components/__tests__/Legend.test.tsx`                                                             | Changed       | The row and its swatch                                         |
| `features/map/components/__tests__/MapShell.test.tsx`                                                                                                                                           | Changed       | The live legend has "Inferred place"                           |
| `e2e/gallery-looks.spec.ts`                                                                                                                                                                     | Changed       | "drawn marks" counts the circles of the new row                |
| `e2e/fixture-inferred-pin.spec.ts`                                                                                                                                                              | New           | Ring layer, popup, link, edit form, phone, legend              |
| `lib/design/states.mts`, `lib/design/__tests__/react-18-cases.tsx`                                                                                                                              | Changed       | Two `PinPopup` states                                          |
| `app/screens/map-pin-popup/MapPinPopupScreen.tsx`, `app/screens/map-pin-popup/inferred/page.tsx`, its `page.test.tsx`                                                                           | Changed, new  | Look `inferred`                                                |
| `app/screens/map-no-place/` (`page.tsx`, `legend/page.tsx`, `__tests__/page.test.tsx`)                                                                                                          | New           | `map-pin-inferred`, `map-legend-no-place`                      |
| `design/screens.json`                                                                                                                                                                           | Changed       | Three blocking entries, one non-blocking                       |
| `lib/design/__tests__/screens.test.ts`                                                                                                                                                          | Changed       | `NO_ENTRY` loses five names; `SCREEN_ONLY` gets `map-no-place` |
| `lib/design/__tests__/system.test.ts`                                                                                                                                                           | Changed       | Count of noted tokens: 246 to 248                              |
| `features/map/layers/pins.ts` (`style.test.ts`)                                                                                                                                                 | Changed       | Ring layers: the white halo sits under the selection ring      |
| `design/topics/components.md`                                                                                                                                                                   | Changed       | Trim three bullets to the look                                 |
| `design/topics/map.md`                                                                                                                                                                          | Changed       | Row for `map.inferred`                                         |
| `design/canvas/project/Map-pin-count.dc.html`, `Map-pin-fan-phone.dc.html`, `Map.dc.html`                                                                                                       | Changed       | Step 7 swaps                                                   |
| `design/canvas/project/Draft-inferred-pin.dc.html`, `design/source/draft-inferred-pin.html`, `design/draft-inferred-pin.jpg`                                                                    | Deleted       | Draft board                                                    |
| `design/DESIGN.md`, `design/canvas/export.json`, `lib/design/shots.mts`, `lib/design/__tests__/shots.test.ts`, `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts` | Changed       | Records of the draft board                                     |
| `e2e/pin-edit.spec.ts`                                                                                                                                                                          | Additional    | The GEO.8 test presses "Give a place" (D2 B removes "Edit")    |
| `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                                                                       | Changed       | Steps 3 to 5                                                   |
| `plans/GEO.9-inferred-pin-look.md`                                                                                                                                                              | Changed       | This table and Deviations                                      |

## Order of work

1. Tokens, `ring.test.ts` (see it fail on the dash count), then `dashedRing` and the Pins layer.
2. `fanPinName` move. Then `PinPopup` and `MapWithPins`, test first.
3. Legend rows and swatch, and the gallery test.
4. Card states, dev screens, `screens.json`, the e2e spec.
5. Step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system): `npm run design-system`.
6. Steps 3 to 5 and 7, and the draft board deletion: the tech lead's local session runs them. The CI build asks in the PR, and leaves the PR a draft.

## Risks

- GEO.8 (#1513) also changes the edit form, and can make `placeId` optional in `PinEdit`. The branch that merges second passes no Place id from "Give a place".
- Each dev screen state that mounts `Legend` with no rows keeps its look. A screen that mounts `MapShell` draws the new row; no `screens.json` entry mounts it.
- Unlikely case: the cache holds no Pin that gave the Place. GEO.7 gives it in each read that gives the inferred Pin. The popup then shows no line.

## Proof

| Acceptance check                                  | Proven by                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| Dashed ring under the glyph                       | `layers.test.ts` (`// PIN-10`), `fixture-inferred-pin.spec.ts`    |
| Outside its dates: not shown                      | `layers.test.ts`                                                  |
| Count "2", fan with no ring                       | `layers.test.ts`, `PinFan.test.tsx`                               |
| "Place inferred from Birth, about 1850", no chain | `PinPopup.test.tsx`, `MapWithPins.test.tsx` (`// PIN-05`)         |
| Desktop: "Give a place", no add or edit           | `PinPopup.test.tsx`, `fixture-inferred-pin.spec.ts`               |
| Link name "Give a place, Residence, in 1901"      | `PinPopup.test.tsx`                                               |
| "Give a place" opens the edit form                | `MapWithPins.test.tsx`, `fixture-inferred-pin.spec.ts`            |
| Loading and failed: no line, no link              | `PinPopup.test.tsx`                                               |
| Phone: plain line, no link                        | `PinPopup.test.tsx`, `fixture-inferred-pin.spec.ts` (`// NFR-05`) |
| Live legend row, no "No known place"              | `MapShell.test.tsx`, `Legend.test.tsx`                            |
| `design:check` on the three screens               | The `design` job                                                  |
| Draft board and records gone                      | `screens.test.ts`, `design.test.ts`                               |
| Steps 2 to 7 ran; canvas copy sha256              | The PR Evidence; the `gallery` job                                |
| Checks pass at 100%                               | CI                                                                |

## Out of scope

- The "No known place" row and the ocean group: GEO.10 (#1515) and GEO.11 (#1516).
- The "Place not known" control: GEO.8 (#1513).
- The Pin rows of the Person panel: GEO.12 (#1517).
- A ring in the fan (Spec D1).

## Deviations

- Big: `lib/design/check.mts` and `lib/design/sweep.mts` accept only `"mode": "blocking"`. The Spec asks for a non-blocking `map-legend-no-place` entry (D3 B). The build adds no entry: a blocking entry would fail until GEO.10 adds "No known place". `map-legend-no-place` stays in `NO_ENTRY`. The dev screen `/screens/map-no-place/legend` exists. GEO.10 adds the entry.
- The dashed ring layer sets no `icon-size` and reads `map.pin.opacity` for its opacity: the map-sizes test bans a hand-typed size, and the default size is 1. Its image id is `pin-inferred-ring`.
- `atPinPoint` needs no change: the edit fields of a Pin with no Place carry no point, so it already returns false.
- `design/topics/components.md` also loses the quoted "Give a place" in the Ocean list bullet, because the test of C1525 bans a quoted string that the code holds.
- `map.inferred` has colours with notes, so `system.test.ts` counts 248 noted tokens. The dash count has no note.
- I wrote the `MapWithPins` code before its test; the test passes on the built code and was not seen to fail first.
- GEO.8 merged first, so "Give a place" passes no Place id (Risks). `useAddPin.tsx` and the `PinEdit` type take an optional `placeId` for it.
- Big: `e2e/pin-edit.spec.ts` (GEO.8) pressed "Edit" on the popup of a Pin with an inferred Place. D2 B removes "Edit", so the test presses "Give a place". Its checks stay the same.
