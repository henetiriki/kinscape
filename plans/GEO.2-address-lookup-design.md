# Plan: GEO.2: Design for address lookup and Pins with no place

- **Spec:** #1507
- **Requirement IDs:** [PIN-01](../docs/requirements.md#pin-01), [PIN-02](../docs/requirements.md#pin-02), [PIN-10](../docs/requirements.md#pin-10), [NFR-05](../docs/requirements.md#nfr-05), [NFR-08](../docs/requirements.md#nfr-08), [EXP-05](../docs/requirements.md#exp-05)
- **Status:** approved

## Approach

A local session that the tech lead starts builds every row ([CANVAS.md](../design/CANVAS.md)). It draws each board in `design/canvas/project/`, as [Drawing a board](../design/CANVAS.md#drawing-a-board) says. This plan uses the answers of D10 to D17.

**Screen boards (D1 A).** Each form is a new variant of a base board and a wrapper board, as `Pin-form-place-picked.dc.html` is. The present variants do not change.

| Base board                  | New variant → snapshot and wrapper                                                                                                                                        | Spec item |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `Map-add-pin.dc.html`       | `lookup-busy`, `lookup-results`, `lookup-picked`, `lookup-no-match`, `lookup-unavailable` → `pin-form-lookup-*`                                                           | 1 to 5    |
| `Map-add-pin.dc.html`       | `no-place-off`, `no-place-on` → `pin-form-no-place-off`, `pin-form-no-place`; `edit-no-place-off`, `edit-no-place-on` → `pin-edit-no-place-off`, `pin-edit-no-place`      | 7         |
| `Map-pin-count.dc.html`     | `inferred` → `map-pin-inferred`; `popup-inferred` → `pin-popup-inferred`; `ocean` → `map-ocean-group`; `ocean-list` → `ocean-list`; `ocean-list-long` → `ocean-list-long` | 8 to 12   |
| `Map-pin-fan-phone.dc.html` | `popup-inferred` → `pin-popup-inferred-phone`; `ocean-list` → `ocean-list-phone`                                                                                          | 9, 11     |
| `Map.dc.html`               | `person-no-place` → `person-panel-no-place`; `legend-no-place` → `map-legend-no-place`; `sources-lookup` → `map-sources-lookup`                                           | 6, 13, 14 |

The wrapper of a snapshot `x` is the PascalCase file of `x`, such as `Pin-form-lookup-busy.dc.html`. Each wrapper goes on the `map` page, after the boards of its base.

**Board content.**

- The Look up board shows a typed address and the busy button. The `no-place-off` board shows an empty address and a disabled Look up.
- A result row is a `PlaceRow`: the name, then "Graaff-Reinet, Eastern Cape · Town".
- The Picked board shows the typed address, an empty Place name field and "Use this name" under it.
- The `no-place-on` boards hide the Place name, Look up, Coordinates and Precision. The address stays. The `edit-no-place-on` board edits a Pin with an inferred Place and shows the hint of D14.
- The ocean group sits at the point of GEO.10 D1 A (16.5° east, 34.5° south).
- The rows sort by date, then by surname (D6 A).

**Draft boards (D9 A).** One board on the Drafts page for each missing component, so that each UI Spec deletes only its own board ([COMPONENTS.md](../design/COMPONENTS.md#a-component-that-is-not-built)). Each draft has a snapshot, a JPG and no `screens.json` entry.

| Draft board                      | Draws                                                                                         | Builder |
| -------------------------------- | --------------------------------------------------------------------------------------------- | ------- |
| `Draft-lookup-field.dc.html`     | The address field with Look up at its end (D7 A): default, disabled, busy                     | GEO.4   |
| `Draft-lookup-credit.dc.html`    | The credit line at the end of the results list, with its link                                 | GEO.5   |
| `Draft-inferred-pin.dc.html`     | The D3 A glyph on the map, the popup line and "Give a place", the "Inferred place" legend row | GEO.9   |
| `Draft-ocean-group.dc.html`      | The D4 A marker in five looks, the "No known place" legend row                                | GEO.10  |
| `Draft-ocean-list.dc.html`       | The list popup, its row, the phone sheet                                                      | GEO.11  |
| `Draft-pin-row-no-place.dc.html` | The two `PinRow` looks of item 13                                                             | GEO.12  |

The screen boards draw each missing part as its draft does.

## Components

| Part                                    | Component                                                         |
| --------------------------------------- | ----------------------------------------------------------------- |
| Look up button in the address field row | missing: `Draft-lookup-field.dc.html`                             |
| Busy and disabled Look up               | `Button` (`app/components/actions/`), `busy`                      |
| Results list, "No places match…"        | `SearchResults` (`app/components/overlays/`), `empty`             |
| Result row                              | `PlaceRow` (`app/components/overlays/`), `line`                   |
| Credit line under the results           | missing: `Draft-lookup-credit.dc.html`                            |
| "Use this name"                         | `TextLink` (`app/components/actions/`)                            |
| Lookup unavailable message              | `Alert` (`app/components/feedback/`)                              |
| "Place not known"                       | `CheckboxField` (`app/components/forms/`)                         |
| Inferred Pin glyph, popup line, link    | missing: `Draft-inferred-pin.dc.html`                             |
| Inferred popup frame                    | `PlacedPinPopup` (`app/components/overlays/`), with no `chain`    |
| Ocean group marker                      | missing: `Draft-ocean-group.dc.html`                              |
| Ocean list and row                      | missing: `Draft-ocean-list.dc.html`; frame `Popup`, phone `Sheet` |
| Person panel rows                       | missing looks of `PinRow`: `Draft-pin-row-no-place.dc.html`       |
| Legend rows                             | missing looks of `Legend`: the GEO.9 and GEO.10 drafts            |
| Sources dialog                          | `SourcesList` (`features/map/components/`)                        |

## Decisions

**D10 · The Photon row of the Sources board** · Decides: Tech lead

`design/__tests__/sources-boards.test.ts` fails if the `SOURCES_DIALOG` line of `Map.dc.html` or `Map-phone-states.dc.html` differs from `data/sources.json`. `design/topics/map.md` says that the boards show the rows of that file. GEO.5 (#1511 item 4) adds the Photon row to `data/sources.json`. The Spec says that the present variants do not change.

- **A.** The `sources-lookup` variant appends a Photon row from a second board line, `LOOKUP_SOURCE`. `data/sources.json` and the `sources` variants stay. `map.md` names the exception. GEO.5 moves the row into `data/sources.json` and drops the exception.
- **B.** This Spec adds the row to `data/sources.json` and to the three board lines. The `sources` variants change, and the app lists Photon before lookup exists. GEO.5 changes.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D11 · The Credits card and the lookup source** · Decides: Tech lead

`Credits` shows each source but the Polities when their layer is off. After GEO.5 (#1511 item 4), the card also credits Photon. `map.md` says that the card credits the sources on screen.

- **A.** The card omits the lookup source: it draws nothing on the map. No board changes. GEO.5 filters it as `Credits` filters the Polities.
- **B.** The card lists it. `Map-credits-narrow-open.dc.html` changes in GEO.5.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D12 · The actions of the desktop popup of an inferred Place** · Decides: PO

A desktop Pin popup ends with "Add a pin here" and "Edit". GEO.9 D2 (#1514) asks about "Add a pin here" and recommends B: not shown.

- **A.** Only "Give a place". It opens the edit form, so "Edit" would repeat it.
- **B.** "Give a place", "Add a pin here" and "Edit".
- **Other:** your own.

**Answer: A** (@henetiriki)

**D13 · The Person name in an ocean list row** · Decides: PO

GEO.11 D2 (#1516) asks the same and recommends A.

- **A.** A link to the Person panel, as in the Pin popup.
- **B.** Plain text.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D14 · The hint in the edit form of an inferred Place** · Decides: PO

GEO.8 D1 (#1513) asks the same and recommends A. The `pin-edit-no-place` board draws the answer.

- **A.** A helper under the control: "Shown at Graaff-Reinet from your Birth of about 1850".
- **B.** No hint.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D15 · The Person panel row of an Unmapped pin** · Decides: PO

GEO.12 D1 (#1517) asks the same and recommends A.

- **A.** "No known place: shown in the ocean group".
- **B.** "No known place".
- **Other:** your own.

**Answer: Other:** - "No known place: shown off the coast" (@henetiriki)

**D16 · Who builds the legend rows** · Decides: Tech lead

Item 14 draws two legend rows. No GEO Spec builds them.

- **A.** GEO.9 (#1514) builds "Inferred place". GEO.10 (#1515) builds "No known place". The build adds an item to each.
- **B.** GEO.12 (#1517) builds both.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D17 · The size** · Decides: Tech lead

The Spec estimates about 680 lines. The cap of `scripts/pr-checks.mts` is 660.

- **A.** Accept the size.
- **B.** Split the Spec.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                             | New / changed | What                                                  |
| -------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------- |
| `design/canvas/project/Map-add-pin.dc.html`                                      | changed       | 9 variants                                            |
| `design/canvas/project/Map-pin-count.dc.html`                                    | changed       | 5 variants                                            |
| `design/canvas/project/Map-pin-fan-phone.dc.html`                                | changed       | 2 variants                                            |
| `design/canvas/project/Map.dc.html`                                              | changed       | 3 variants; the `LOOKUP_SOURCE` line (D10 A)          |
| `design/canvas/project/<wrapper>.dc.html`                                        | new           | 19 wrappers of the Approach table                     |
| `design/canvas/project/Draft-*.dc.html`                                          | new           | 6 draft boards on the Drafts page                     |
| `design/canvas/project/canvas.json`, `design/canvas/export.json`                 | changed       | An entry for each new board and snapshot              |
| `design/DESIGN.md`                                                               | changed       | 25 Screens rows                                       |
| `design/topics/components.md`                                                    | changed       | Each new part, from its draft board                   |
| `design/topics/map.md`                                                           | changed       | The `sources-lookup` exception (D10 A)                |
| `lib/design/__tests__/screens.test.ts`                                           | changed       | 25 names in `NO_ENTRY`                                |
| `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts` | changed       | Snapshot count 129 → 154                              |
| `lib/design/shots.mts`, `lib/design/__tests__/shots.test.ts`                     | changed       | Two tall draft boards render as full pages            |
| `scripts/word-count.mts`, `scripts/__tests__/word-count.test.ts`                 | changed       | Higher word limits of `DESIGN.md` and `components.md` |
| `design/canvas/project/ds/`, `design/canvas/VERSION`                             | changed       | Steps 4, 5 and 7.4                                    |

The workflow Design: Render snapshots writes `design/source/*.html`, `design/*.jpg` and `design/cards/`.

## Order of work

The tech lead, or a local session that the tech lead starts, runs each step ([design-system rule](../.claude/rules/topics/scope.md#design-system)).

1. Edit `DESIGN.md`, `components.md`, `map.md` and the three tests.
2. Run `npm run design-system`.
3. Run `/publish-design-system`.
4. Run "Updating the install".
5. Run "Refreshing the canvas copy".
6. Step 7: draw the base variants, the wrappers and the drafts. Run `npm run design:export`, publish the boards, then `canvas.json`. Compare each sha256, set `canvas/VERSION` and push.
7. Run the workflow Design: Render snapshots once.
8. Check that each file under `canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`.

## Risks

- A dashed outline is not a MapLibre circle paint (`map.md`). The Pins layer draws a glyph image, so the D3 A outline is a second image. The draft board says so.
- `DESIGN.md` gains 25 rows. If `npm run words` fails on it, the session shortens the screen names.

## Proof

| Acceptance check                                  | Proven by                                                       |
| ------------------------------------------------- | --------------------------------------------------------------- |
| Lookup forms, Picked, credit line                 | `pin-form-lookup-*` JPGs                                        |
| Sources board has a Photon row                    | `map-sources-lookup.jpg`                                        |
| No known place, add and edit, on and off          | `pin-form-no-place*` and `pin-edit-no-place*` JPGs              |
| Inferred Pin on the map; desktop and phone popups | `map-pin-inferred.jpg`, `pin-popup-inferred.jpg`, `…-phone.jpg` |
| Ocean group, list, long list, phone list          | `map-ocean-group.jpg`, `ocean-list*.jpg`                        |
| Person panel variant; legend variant              | `person-panel-no-place.jpg`, `map-legend-no-place.jpg`          |
| Draft board for each new look                     | `draft-*.jpg`                                                   |
| `DESIGN.md` Screens rows                          | `lib/design/__tests__/screens.test.ts`                          |
| No present variant changes                        | `git diff origin/main` of each base board; the design job       |
| Design system steps; `ds/kinscape/` sha256        | Step 7.4 and step 8                                             |

## Out of scope

- The build of each board: GEO.4, GEO.5 and GEO.8 to GEO.12.
- A phone variant of the Person panel rows.

## Deviations

- The word limits of `design/DESIGN.md` (1152 to 1260) and `design/topics/components.md` (2950 to 3622) are higher, in `scripts/word-count.mts` and its test. The 25 Screens rows and the new parts do not fit the old limits. The tech lead chose this.
- The `sources-lookup` variant puts the Photon row first, not last. The dialog shows three rows, so a last row does not show in the snapshot.
- The Map date of the new boards is 14 June 1901, as in the base boards. The inferred popup reads "Residence, In 1901", and the ocean list dates are 1896 to 1906. A date of "about 1850" needs a change to a present line.
- The inferred popup, the ocean list frame and the ocean group marker use markup that the board draws from tokens. A floating `PinPopup` always draws "Add a pin here" and "Edit". `Sheet` is modal.
- The `legend-no-place` variant adds its two rows to `Legend` with a ref callback, because `Legend` has no slot for more rows. GEO.9 and GEO.10 add them in the component.
- The `lookup-results` board draws 3 rows, not 5, so the address field stays in view. `Draft-lookup-credit.dc.html` draws 5.
- The lookup unavailable message uses the warning tone of `Alert`: it does not stop a save.
- The new variants copy their shared drawing code. `board-helpers.js` does not change.
- The draft boards `Draft-inferred-pin`, `Draft-ocean-list` and `Draft-pin-row-no-place` are 1200 × 1120, 1200 × 880 and 1440 × 1200.
- The `person-no-place` variant draws the panel frame itself, about 10 lines of `personPanel`. Both new rows are buttons. What a click does is open.
- The `legend-no-place` variant omits the Boundaries layer group. Without that, the panel slot clips the new rows.
- `lib/design/shots.mts` and its test add `draft-inferred-pin` and `draft-pin-row-no-place` to `FULL_PAGE`. The JPG of each draft is taller than one screen, and the notes did not show.
- The board rows of _Files that change_ reached `main` through #1520 (M3.4.4). Its refresh of the canvas copy took the boards that this build had put on the canvas. This PR adds the legend fix, the records, the docs and the tests.
