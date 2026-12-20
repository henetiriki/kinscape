# Plan: GEO.12: Person panel rows for inferred and Unmapped pins

- **Spec:** #1517
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-05](../docs/requirements.md#pin-05), [EXP-04](../docs/requirements.md#exp-04), [EXP-05](../docs/requirements.md#exp-05), [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

1. **Domain.** `offMapReasonOf` and `firstPinOf` take `MapPin | UnmappedPin`. A Pin with no position is inside the map bounds. `FirstPin` holds either type. `OCEAN_ZOOM = 6` goes beside `OCEAN_POINT` in `lib/domain/map/view.mts`.
2. **Move.** `SearchMove` gets an optional `zoom`. `centreOn` takes it, with `MAX_ZOOM` as the default. For an Unmapped pin, `moveOf` gives `OCEAN_POINT` and `OCEAN_ZOOM`. `outcomeOf` then gives no `onEnd` and no message `pin`, so no popup opens, also after "Clear filters". GEO.11 (#1516) adds the `onEnd` that opens its list.
3. **Rows.** `PinList` takes the `pins` and the `unmapped` of the Person. One of the two is empty (PIN-10), so the date order stays. For a Pin with `inferredFrom`, `PinList` finds the giver in `pins` (D10) and passes it to `PinRow`. `PinRow` takes `ListedPin | UnmappedPin` and an optional `giver`. The lines are the overline, the dates, the Place name, the note and the reason. The note is one of these:
   - "Place inferred from {`fanPinName` of the giver}";
   - "No known place: shown off the coast" for an Unmapped pin with no reason;
   - "No known place" for an Unmapped pin with a reason.

   A row with a giver or with no position shows no chain. The button description names the Place name and the note.

4. **Panel and sheet.** A loaded view shows rows if `pins` or `unmapped` holds a Pin. Otherwise it shows "{name} has no pins yet."
5. **Actions** (`app/@map/personPanel.tsx`). The row press and "Edit" use the moves of step 2. "Edit" of an Unmapped pin gives no Place id. `focusOf` finds the row in both lists.
6. **Search.** `usePersonSearch` takes the Unmapped pins of the Tree. On a desktop, `personPickOf` gives `firstPinOf` the Pins and the Unmapped pins of the Person. `MapWithPins` passes the data of `useUnmappedPins`.
7. **Design.** The card states draw the new rows. Two dev screens draw `PersonPanel` in the map frame with synthetic data: `/screens/map-no-place/person` and `/screens/map-no-place/unmapped`. The two boards get blocking entries.

## Components

| Part                        | Component                                                 |
| --------------------------- | --------------------------------------------------------- |
| Row of an inferred Place    | `PinRow` (`features/map/components/`), with `giver`       |
| Row of an Unmapped pin      | `PinRow`, with an `UnmappedPin`                           |
| Panel and sheet of the rows | `PersonPanel`, `PersonSheet` (`features/map/components/`) |
| Filters message             | `Toast` (`app/components/feedback/`)                      |

## Decisions

Decisions D1 to D8 are in #1517.

**D9 · The Person of `person-panel-unmapped`** · Decides: PO

Behaviour 13 names no Person, Pins or dates for the new board. `person-panel-no-place` draws Maria Rossouw (1850 – 1921) with a Birth at Wynberg, so Maria cannot also have only Unmapped pins.

- **A.** A new synthetic Person, Anna Rossouw (1790 – 1850), with a Baptism "1790" and a Residence "FROM 1820 TO 1835", both with no Place. Cost: one Person more in `Map.dc.html` and in the dev screen.
- **B.** Maria Rossouw, with a Birth "ABT 1850" and a Death "1921", both with no Place. Cost: two boards then draw Maria with Pins that one Tree cannot hold together.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D10 · Where the row gets the Pin that gave the Place** · Decides: Tech lead

A `ListedPin` holds only the id of that Pin (`inferredFrom` in `lib/domain/pins/types.ts`). The giver is a Pin of the same Person, and `listedPins` keeps both or neither.

- **A.** `PinList` finds the giver by id in the `pins` of the Person. No route change.
- **B.** `listedPins` adds the event type and the date parts of the giver to each `ListedPin`. Cost: a change to the route answer, `PersonPins` and their tests.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A new `MapHandle.showOcean` in place of `SearchMove.zoom`: two paths for one move.
- A second list component for Unmapped pins: a copy of `PinRow`.

## Files that change

| File                                                                                                                                     | Origin     | New / changed | What                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | --------------------------------------------------------------------- |
| `lib/domain/pins/types.ts`                                                                                                               | planned    | changed       | `FirstPin` holds `MapPin \| UnmappedPin`                              |
| `lib/domain/pins/off-map.mts`, `__tests__/off-map.test.ts`                                                                               | planned    | changed       | No bounds check with no position                                      |
| `lib/domain/pins/first-pin.mts`, `__tests__/first-pin.test.ts`                                                                           | planned    | changed       | Unmapped pins                                                         |
| `lib/domain/pins/map-pins.mts`                                                                                                           | additional | changed       | `isMapped`                                                            |
| `lib/domain/map/view.mts`, `__tests__/view.test.ts`                                                                                      | planned    | changed       | `OCEAN_ZOOM`                                                          |
| `features/map/types.ts`                                                                                                                  | planned    | changed       | `SearchMove.zoom`, `centreOn` zoom                                    |
| `features/map/components/MapView.tsx`, `__tests__/MapView.test.tsx`                                                                      | planned    | changed       | Zoom of `centreOn`                                                    |
| `features/map/components/MapShell.tsx`, `__tests__/MapShell.test.tsx`                                                                    | planned    | changed       | Passes `zoom`                                                         |
| `features/map/components/PinRow.tsx`, `__tests__/PinRow.test.tsx`                                                                        | planned    | changed       | Note line, no chain, Unmapped pin                                     |
| `features/map/components/PersonPanel.tsx`, `__tests__/PersonPanel.test.tsx`                                                              | planned    | changed       | Giver, Unmapped rows, no-pins state                                   |
| `features/map/components/PinRow.module.css`                                                                                              | additional | changed       | Row padding wins in each load order                                   |
| `app/@map/personPanel.tsx`, `__tests__/personPanel.test.tsx`                                                                             | planned    | changed       | Moves, "Edit", focus                                                  |
| `app/@map/usePersonSearch.tsx`, `__tests__/usePersonSearch.test.tsx`                                                                     | planned    | changed       | Ocean move, pick with Unmapped pins                                   |
| `app/@map/MapWithPins.tsx`, `__tests__/MapWithPins.test.tsx`                                                                             | planned    | changed       | Passes Unmapped pins to the search                                    |
| `app/screens/map-no-place/MapNoPlaceScreen.tsx`, `__tests__/page.test.tsx`                                                               | planned    | changed       | Looks `person` and `unmapped`                                         |
| `app/screens/map-no-place/person/page.tsx`, `unmapped/page.tsx`                                                                          | planned    | new           | Dev screens                                                           |
| `lib/design/states.mts`                                                                                                                  | planned    | changed       | `PinRow`, `PersonPanel`, `PersonSheet` states                         |
| `lib/design/samples.mts`                                                                                                                 | additional | changed       | `MARIA_INFERRED`, `MARIA_BAPTISM_INFERRED`, `ANNA`, `ANNA_UNMAPPED`   |
| `features/map/index.ts`                                                                                                                  | additional | changed       | Exports `RowPin`                                                      |
| `lib/design/__tests__/react-18-cases.tsx`                                                                                                | planned    | changed       | New states                                                            |
| `design/topics/components.md`                                                                                                            | planned    | changed       | "Pin row, no place": rows of Behaviour 3, trimmed to the look         |
| `design/DESIGN.md`                                                                                                                       | planned    | changed       | Row `person-panel-unmapped`; draft row gone                           |
| `design/screens.json`                                                                                                                    | planned    | changed       | Two blocking entries                                                  |
| `lib/design/__tests__/screens.test.ts`                                                                                                   | planned    | changed       | `NO_ENTRY` drops `draft-pin-row-no-place` and `person-panel-no-place` |
| `lib/design/shots.mts`, `__tests__/shots.test.ts`                                                                                        | planned    | changed       | Draft board gone                                                      |
| `design/canvas/project/Map.dc.html`                                                                                                      | planned    | changed       | Variant `person-no-place` changes; new variant `person-unmapped` (D9) |
| `design/canvas/project/Person-panel-unmapped.dc.html`                                                                                    | planned    | new           | Board                                                                 |
| `design/canvas/project/board-helpers.js`                                                                                                 | additional | changed       | Anna, Maria with inferred Places, `unmapped`                          |
| `design/canvas/project/Draft-pin-row-no-place.dc.html`, `design/source/draft-pin-row-no-place.html`, `design/draft-pin-row-no-place.jpg` | planned    | deleted       | Draft board                                                           |
| `design/canvas/export.json`, `design/canvas/project/canvas.json`                                                                         | planned    | changed       | Board records                                                         |
| `e2e/fixture-person-panel.spec.ts`                                                                                                       | planned    | changed       | Rows, press, "Edit", focus, phone                                     |
| `e2e/fixture-search.spec.ts`                                                                                                             | planned    | changed       | Pick of a Person with only Unmapped pins                              |

The snapshot counts in `lib/design/__tests__/design.test.ts` and `scripts/__tests__/design-export.test.ts` stay: one board comes, one goes.

## Order of work

1. Domain, move, rows, panel, actions and search, each with its test first.
2. Card states, dev screens, `screens.json`, components text, `DESIGN.md`, draft records.
3. Changing the design system, step 2: `npm run design-system`.
4. A local session that the tech lead starts runs steps 3 to 5. A CI build stops here and leaves the PR a draft.
5. Step 7 in that session: swap `PinRow` into `Map.dc.html`, add `Person-panel-unmapped.dc.html`, delete the draft board and its snapshot and JPG, and run Design: Render snapshots.

## Risks

- Zoom 6 comes from a calculation. The e2e test at 392px checks that the group shows after the press.
- Unlikely case: a row with `inferredFrom` and no giver in the list. The failure is a row with no note. No input reaches it, because `listedPins` keeps both or neither. A fix costs one fallback line.

## Proof

| Acceptance check                            | Proven by                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| Inferred Place row, unnamed Place           | `PinRow.test.tsx`, `PersonPanel.test.tsx`                                   |
| Two Unmapped rows; no-pins text             | `PersonPanel.test.tsx`                                                      |
| Reason lines, not a button                  | `PinRow.test.tsx`, `off-map.test.ts`                                        |
| Press, inferred Place                       | `personPanel.test.tsx`, `fixture-person-panel.spec.ts`                      |
| Press, Unmapped pin: date, zoom 6, no popup | `first-pin.test.ts`, `personPanel.test.tsx`, `fixture-person-panel.spec.ts` |
| Filters message, "Clear filters"            | `personPanel.test.tsx`, `fixture-person-panel.spec.ts`                      |
| "Edit", Cancel focus, save                  | `personPanel.test.tsx`, `MapWithPins.test.tsx` (the save)                   |
| Search pick, desktop and phone              | `usePersonSearch.test.tsx`, `fixture-search.spec.ts`                        |
| Phone rows and tap                          | `PersonPanel.test.tsx`, `fixture-person-panel.spec.ts`                      |
| `design:check` on both boards               | `design` job                                                                |
| Draft board gone; steps ran; sha256         | Local session, `design` job                                                 |
| Checks pass                                 | CI                                                                          |

## Out of scope

- The list that a press on the ocean group opens: GEO.11 (#1516).

## Deviations

- `RowPin` (`ListedPin | UnmappedPin`) lives in `features/map/types.ts` and `features/map/index.ts` exports it, so the rows, the panel and the actions share one type.
- `PinRow` builds its note, chain and description ids in `partsOf`, to keep the component under the line cap.
- `lib/design/samples.mts` holds the synthetic data of the new states and dev screens.
- `isMapped` in `map-pins.mts` tells a Pin with a position from an Unmapped pin. `pinInBounds` in `view.mts` holds the bounds rule.
- `design/canvas/project/board-helpers.js` holds the new synthetic Persons and passes `unmapped` to `PersonPanel`, which needs it.
- `Map.dc.html` draws both panels with the real `PersonPanel`, so its hand-drawn rows are gone.
- `PinRow.module.css` sets its padding and width from a selector that also names the parent. The app loaded `pickRow.module.css` after it, so the rows had the padding of a picker row.
- The e2e specs cover the press, the phone tap and the search pick of an Unmapped pin. "Edit", the filters message and the Cancel focus have only Vitest tests (`personPanel.test.tsx`, `usePersonSearch.test.tsx`).
