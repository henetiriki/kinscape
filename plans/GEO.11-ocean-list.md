# Plan: GEO.11: Ocean group list with a place prompt

- **Spec:** #1516
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-02](../docs/requirements.md#pin-02), [EXP-03](../docs/requirements.md#exp-03), [EXP-05](../docs/requirements.md#exp-05), [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

1. **Rows.** `oceanRows` in `lib/domain/pins/ocean-list.mts` gives the kept Unmapped pins that show on a day. It sorts them by `byOrderDays`, then by `byName` of their Persons, then by id. A Person with no loaded name sorts as an empty name.
2. **Open state.** The list is the open Pin with the id `OCEAN_ID` (`'ocean'`, exported from `features/map/layers/pins.ts`). No Pin id can match it. The group is a button that calls `onOpen(OCEAN_ID)`. It is `selected` while `open` is `OCEAN_ID`. The shell then gives the list each rule of the popup:
   - one popup at a time, and it closes the click popup;
   - the close on empty map, on a Pin press and on the "Pins" row off;
   - the point that follows the group on a pan;
   - the expanded Map date sheet on a phone.
3. **Esc.** `PinProp` gets `ownEscape`. The shell then skips its page Esc. The list frame closes on an Esc inside it, so an Esc in the form closes only the form.
4. **Move end.** `outcomeOf` gives a kept Unmapped pin `onEnd: () => onOpen(OCEAN_ID)`. The row press and the desktop search pick use it. "Edit" uses `moveOf` alone, so it opens no list. A hidden Pin has no `onEnd`.
5. **Component.** `OceanList` (`features/map/components/`, in `CONTROLS`) draws the heading, Close and the rows, `floating` or `inline`. Its props:
   - each row: the id, event, reading, recorded date, name, `onName` and `onGive`;
   - the name: text, `'loading'` (a `LoadingBar`) or none;
   - `locked`, which draws the names and "Give a place" as plain text (D9).

   The row lines come from a `PinLines` part that `PinRow` exports. The inline form ends with `PhoneNote` and has no "Give a place".

6. **Place.** `PlacedAt` gets `side='right'` and `fit`. With `fit`, the box is in a column from `furniture-top` to the top of the dock. A spacer above the list shrinks first, so a tall list moves up, then scrolls. The pointer stays at the group. `Floating` gets its pointer on the left edge.
7. **Wiring.** `app/@map/useOceanList.tsx` gives the `pin` prop while `openId` is `OCEAN_ID`:
   - It builds the rows with the `day` of `popup`. With no row left, it closes the list.
   - `onName` is `person.show`.
   - `onGive` calls `forget(add.edit)` with `give`.
   - `locked` is true while `add.panel` exists.
8. **Focus** (D10, D11, D14):
   - A group press through the shell's `onOpenPin` focuses Close. A move end does not.
   - "Give a place" remembers the row and the ids of the later rows.
   - When the form closes and no Pins query loads, Cancel focuses that row. `onSaved` marks a Save, which focuses the next row (D14), else Close.
   - With no row left, `focusPanel` focuses the selected tab, or Close of the Person panel. `useFocusTab` uses it too.
   - Close and Esc focus the group.
   - The form's first field takes the focus when its fields load.
9. **Form start** (D8). `PinEdit` gets `give`, and with it `useNotKnown` starts off. `useAddPin.edit` takes `give` into the flow. The "Give a place" link of an inferred popup passes it, and "Edit" does not.
10. **Design.** The card states draw the list. `MapNoPlaceScreen` gets the looks `list` and `list-long`, with the synthetic rows of the boards. `/screens/map-no-place/list` draws 3 rows on a desktop and 5 on a phone. `/screens/map-no-place/list/long` draws 12. The three boards get blocking entries.

## Components

| Part                          | Component                                                       |
| ----------------------------- | --------------------------------------------------------------- |
| Group button, Selected look   | `OceanGroup` (`features/map/components/CountMarker.tsx`)        |
| List, rows, heading           | missing: `OceanList` (`features/map/components/`), built here   |
| Row lines                     | `PinLines` of `PinRow` (`features/map/components/`)             |
| Frame, Close, phone note      | `Floating`, `PopupTop`, `PhoneNote` (`app/components/overlays`) |
| Place at the group            | `PlacedAt` (`app/components/overlays/`)                         |
| Name and "Give a place" links | `TextLink` (`app/components/actions/`)                          |
| Name while the Persons load   | `LoadingBar` (`app/components/feedback/`)                       |
| Phone frame                   | Map date sheet of `DateDock` (`features/map/components/`)       |

## Decisions

Decisions D1 to D13 are in #1516.

**D14 · The focus after Save when the next row also leaves** · Decides: Tech lead

Behaviour 15 sends the focus after Save to "Give a place" of the next row. Behaviour 11 removes the other Unmapped pins of that Person when the Pins load again. The next row can be one of them.

- **A.** The focus goes to the first row after the saved row, in the list before Save, that is still in the list. With none, it goes to Close.
- **B.** The focus goes to the row that is now at the place of the saved row. Cost: if an earlier row also leaves, the focus skips a row.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A separate `ocean` prop of `MapShell`: a second copy of each popup rule.
- The list in `CountMarker.tsx`: no new path, but one file for two components.

## Files that change

| File                                                                                                                   | Origin     | New / changed | What                                                          |
| ---------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------- |
| `lib/domain/pins/ocean-list.mts`, `__tests__/ocean-list.test.ts`                                                       | planned    | new           | `oceanRows`                                                   |
| `features/map/layers/pins.ts`, `features/map/__tests__/layers.test.ts`                                                 | planned    | changed       | `OCEAN_ID`, group button, Selected look                       |
| `features/map/components/OceanList.tsx`, `OceanList.module.css`, `__tests__/OceanList.test.tsx`                        | planned    | new           | Component                                                     |
| `features/map/components/PinRow.tsx`                                                                                   | planned    | changed       | Exports `PinLines`                                            |
| `features/map/components/MapShell.tsx`, `__tests__/MapShell.test.tsx`                                                  | planned    | changed       | `ownEscape`, `focusPanel`                                     |
| `features/map/types.ts`, `features/map/index.ts`                                                                       | planned    | changed       | `ownEscape`; exports                                          |
| `app/components/overlays/PlacedAt.tsx`, `PlacedAt.module.css`, `__tests__/PlacedAt.test.tsx`                           | planned    | changed       | `side`, `fit`                                                 |
| `app/components/overlays/PinPopup.tsx`, `PinPopup.module.css`, `__tests__/PinPopup.test.tsx`                           | planned    | changed       | Pointer on the left                                           |
| `app/@map/usePersonSearch.tsx`, `__tests__/usePersonSearch.test.tsx`                                                   | planned    | changed       | `onEnd` of an Unmapped pin; the exact move check changes      |
| `app/@map/__tests__/personPanel.test.tsx`                                                                              | planned    | changed       | The exact move check gets `onEnd`                             |
| `app/@map/useOceanList.tsx`, `__tests__/useOceanList.test.tsx`                                                         | planned    | new           | Rows, close, focus                                            |
| `app/@map/MapWithPins.tsx`, `__tests__/MapWithPins.test.tsx`                                                           | planned    | changed       | Wiring; `give` from the inferred popup                        |
| `app/@map/useAddPin.tsx`, `__tests__/useAddPin.test.tsx`                                                               | planned    | changed       | `give` in the flow                                            |
| `features/people/components/PinForm.tsx`, ~~`types.ts`~~, `__tests__/PinForm.test.tsx`                                 | planned    | changed       | `give`, first field focus                                     |
| `lib/design/bundle.mts`, `states.mts`, `samples.mts`, `__tests__/react-18-cases.tsx`                                   | planned    | changed       | `OceanList` in `CONTROLS`, states, rows                       |
| `app/screens/map-no-place/MapNoPlaceScreen.tsx`, `__tests__/page.test.tsx`, `list/page.tsx`, `list/long/page.tsx`      | planned    | changed, new  | Looks `list`, `list-long`                                     |
| `design/screens.json`, `lib/design/__tests__/screens.test.ts`                                                          | planned    | changed       | Three entries; `NO_ENTRY` drops four names                    |
| `lib/design/__tests__/shots.test.ts`                                                                                   | planned    | changed       | Draft row gone                                                |
| `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts`                                       | planned    | changed       | 143 snapshots → 142; 106 components → 107                     |
| `design/topics/components.md`, `design/DESIGN.md`                                                                      | planned    | changed       | "Ocean list" on the right; draft row gone                     |
| `docs/patterns/components.md`, `docs/architecture.md`                                                                  | planned    | changed       | `OceanList.tsx` in the controls row and the paths (hand-back) |
| `design/canvas/project/Map-pin-count.dc.html`, `Map-pin-fan-phone.dc.html`                                             | planned    | changed       | Step 7: swap in `OceanList`; `ocean-list*` on the right (D5)  |
| `design/canvas/project/Draft-ocean-list.dc.html`, `design/source/draft-ocean-list.html`, `design/draft-ocean-list.jpg` | planned    | deleted       | Draft board                                                   |
| `design/canvas/export.json`, `design/canvas/project/canvas.json`                                                       | planned    | changed       | Draft records                                                 |
| `e2e/fixture-ocean-group.spec.ts`, `e2e/fixture-person-panel.spec.ts`, `e2e/fixture-search.spec.ts`                    | planned    | changed       | The group is a button; a press and a pick open the list       |
| `e2e/fixture-ocean-list.spec.ts`                                                                                       | planned    | new           | Place, pan, forms, focus, phone, no request                   |
| `app/components/__tests__/hover.test.ts`                                                                               | additional | changed       | Stylesheet count 91 → 92                                      |
| `lib/design/__tests__/bundle.test.ts`, `lib/design/__tests__/cards.test.ts`, `scripts/__tests__/design-system.test.ts` | additional | changed       | `OceanList` and its card                                      |

## Order of work

1. Rows, open state, Esc, move end, form start and focus, each with its test first.
2. `OceanList` and `PlacedAt` in their own commit, with their tests.
3. Card states, dev screens, `screens.json`, components text, `DESIGN.md`, draft records.
4. Changing the design system, step 2: `npm run design-system`.
5. A local session that the tech lead starts runs steps 3 to 5 and the hand-back rows. A CI build stops here, adds `hand-back` and leaves the PR a draft.
6. Step 7 in that session: edit `Map-pin-count.dc.html` and `Map-pin-fan-phone.dc.html`, delete the draft board, its snapshot and its JPG, and run Design: Render snapshots.

## Risks

- The rows of one date sort by id until the Persons load, then sort again.
- The D5 place comes from a calculation. The e2e tests at 1440 × 900 and 820 × 1180 check it.
- Unlikely case: a group near the right edge after a pan. The failure is a list partly outside the window. No first view reaches it. A fix costs a flip to the left side.

## Proof

| Acceptance check                               | Proven by                                                |
| ---------------------------------------------- | -------------------------------------------------------- |
| Rows, order, names, loading and failed names   | `ocean-list.test.ts`, `OceanList.test.tsx`               |
| Selected look; group press; one popup          | `layers.test.ts`, `MapWithPins.test.tsx`                 |
| Row press, search pick, "Edit", hidden Person  | `usePersonSearch.test.tsx`, `fixture-ocean-list.spec.ts` |
| Place at 1440 × 900 and 820 × 1180; pan        | `PlacedAt.test.tsx`, `fixture-ocean-list.spec.ts`        |
| Name press; "Give a place"; accessible name    | `useOceanList.test.tsx`, `fixture-ocean-list.spec.ts`    |
| Form start from the list, the popup and "Edit" | `PinForm.test.tsx`, `MapWithPins.test.tsx`               |
| Links off while a form is open                 | `OceanList.test.tsx`, `useOceanList.test.tsx`            |
| After Save; Map date; filters; no request      | `MapWithPins.test.tsx`, `fixture-ocean-list.spec.ts`     |
| Close actions; Esc in the form; focus          | `MapShell.test.tsx`, `useOceanList.test.tsx`, e2e        |
| Phone list, note and name tap                  | `OceanList.test.tsx`, `fixture-ocean-list.spec.ts`       |
| `design:check` on the three boards             | `design` job                                             |
| Draft gone; steps ran; sha256                  | Local session, `design` job                              |
| Checks pass                                    | CI                                                       |

## Out of scope

- The place of the Pin popup in the window.

## Deviations

- `PinProp` and `ownEscape` stay in `MapShell.tsx`. Only `OceanRow` went to `features/map/types.ts`.
- `PinLines` takes `event`, `reading` and `recorded`, not a Pin.
- `Floating` has a `pointer` prop. `PlacedAt` draws the pointer in `fit` mode.
- The focus after Save uses a `saves` counter, not a ref that the hook mutates.
- `app/components/__tests__/hover.test.ts`: the stylesheet count goes from 91 to 92. It is an additional row.
- `lib/design/__tests__/cards.test.ts` and `scripts/__tests__/design-system.test.ts`: the card counts go up by one. They are additional rows.
- The `OceanList` card states show no "Give a place" links, because a card state holds no row handler.
- `lib/design/__tests__/bundle.test.ts` lists `OceanList` in `CONTROLS`. It is an additional row.
- The boards draw the `PlacedAt` column by hand, because `PlacedAt` is not in `CONTROLS`.
- `PlacedAt` has a `clear` prop. The list starts `popup-gap` past the edge of the group, so it covers none of it.
- After Cancel, the list keeps the row in mind. If a Save in flight then removes it, the focus moves on.
- `CountMarker.tsx` and `PersonPanel.tsx` export the names that the two focus selectors use.
- `PinPopup.tsx` exports `escCloses`, so the phone list and the popup close on Esc in one way.
- `docs/architecture.md`: the line about pattern files says "a `docs/patterns/` file", to stay in the word budget.
- Big: the approved Files that change table does not list `hover.test.ts`, `bundle.test.ts`, `cards.test.ts` or `design-system.test.ts`.
- Big: the diff is about 2,100 changed lines, over the cap of 660.
