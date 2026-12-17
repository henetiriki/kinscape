# Plan: GEO.4: Pin form looks up an address

- **Spec:** #1510
- **Requirement IDs:** [PIN-01](../docs/requirements.md#pin-01), [PIN-02](../docs/requirements.md#pin-02)
- **Status:** approved

## Approach

This plan drafts D6 to D10 with their recommended options.

**Look up field.** A new shared control, `LookupField` in `app/components/forms/`, draws the row of `Draft-lookup-field.dc.html`. It holds a `TextField` with `hideLabel`, a secondary M `Button`, and a slot under the row for the list. Its props are the text, the busy state, `disabled`, `onLookUp` and the combobox attributes of the field (D8). It goes in `CONTROLS`, with card states for default, disabled and busy.

**Lookup state.** A new hook and list, `AddressLookup.tsx` in `features/people/components/`, own the address text, the call, the open list and the keys:

- `PinForm` gets an `onLookUp` prop. `features/people` cannot import `app/@map/actions.ts`, so `useAddPin` passes `lookUpAddressAction` in, as it passes `onSave`.
- Look up is disabled while the trimmed address is empty, while a fixed Place is open (D5), and while the call runs. The busy text is "Looking up…".
- Enter in the address field with the list closed runs Look up (D7).
- A list with rows opens with the first row active (D10). `useListKeys` gives Down, Up and Enter. Esc and a press outside close it, as `PlaceField` does.
- An empty list, `unavailable` and a thrown call show no list.
- An edit of the address closes the list. It also drops a pending answer, by a call counter (D9).
- After an answer with rows, the focus moves to the address field (D8).
- The address stays a form field named `address`, so Save reads the typed text.

**Results.** `SearchResults` gets a group with no heading: the board draws none. The group has the rows only, and the listbox has the name "Address matches". Each row is a `PlaceRow`: the name, and a line of town, province and the precision label of `PRECISION_OPTIONS`.

**Pick.**

- `useCoordinates` text becomes the point of the suggestion (`pointText`). The user Precision becomes its precision. Both stay editable (D1).
- `placeName.onType('')` drops a Place name pick and empties the field (D2, #878 Q8).
- A later Place name pick wins, through the present `placeView`.
- Save sends `kind: 'new'`, so the Tree gets one new Place (#878 Q12).

**The map (D3, D6).** `PanelMap` gets `showPoint`. `MapShell` gives `map.current.centreOn(position)` with no `onEnd`, so the Map date and the Pins row stay. The pick calls it through a `PinForm` prop. No marker shows, as after a map click with the add panel open.

**Edit form (D4).** `PinForm` with `edit` draws the address as now.

**Design records.** A local session deletes the draft board and its records ([deletion rule](../design/CANVAS.md#who-deletes-a-generated-file)). The build moves `pin-form-lookup-busy` from `NO_ENTRY` to a blocking entry in `design/screens.json`. A dev screen state holds the action request, as `saveWith` does.

## Components

| Part                       | Component                                                                        |
| -------------------------- | -------------------------------------------------------------------------------- |
| Address field with Look up | missing: `Draft-lookup-field.dc.html`. This Spec builds `LookupField` (`forms/`) |
| Address input              | `TextField` (`app/components/forms/`), `hideLabel`                               |
| Look up, busy and disabled | `Button` (`app/components/actions/`), `busy`                                     |
| "Address matches" list     | `SearchResults` (`app/components/overlays/`), a group with no heading            |
| Suggestion row             | `PlaceRow` (`app/components/overlays/`)                                          |

## Decisions

The refresh found D6 to D10 (Spec comment). Each stays open until the approving review.

**D6 · What the map shows after a pick** · Decides: PO

D3 says that the map "shows it as a map click does". On `main`, a map click with the add panel open draws no marker and does not move the map. `centreOn` moves to zoom 10 for a search pick.

- **A.** The map centres on the point at zoom 10 with `centreOn`, and draws no marker. Cost: about 25 lines.
- **B.** As A, and a dot marks the point, as in the click popup. Cost: a new map part with no board, a draft board first, and about 80 more lines.
- **C.** The map centres on the point and keeps its zoom.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D7 · Enter in the address field** · Decides: PO

The Spec gives keys only for an open list. On `main`, Enter in a field saves the form.

- **A.** With the list closed, Enter runs Look up. An empty address does nothing.
- **B.** Enter saves the form, as in the other fields.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D8 · The focus while the list is open** · Decides: PO

After a press, the focus is on Look up. The Place name list has its keys on its field.

- **A.** The address field owns the list as a combobox. After an answer with rows, the focus moves to it.
- **B.** The focus stays on Look up, and the button owns the keys.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D9 · An address edit after a press** · Decides: PO

#1511 adds the no-match and unavailable messages under the same field.

- **A.** An edit closes the list and drops a pending answer.
- **B.** The list stays, and a pending answer still opens it.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D10 · The active row when the list opens** · Decides: PO

`design/topics/components.md` › Lookup results says "The first row is active", and `pin-form-lookup-results` draws it. Item 4 says that the list takes keys as the Place name list does. That list has no active row until Down.

- **A.** The first row is active. Down moves to the second row.
- **B.** No row is active until Down.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                                                                                                                                                        | New / changed | What                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------- |
| `app/components/forms/LookupField.tsx`, `LookupField.module.css`, `__tests__/LookupField.test.tsx`                                                                                                          | new           | The control                                                                      |
| `lib/design/bundle.mts`, `lib/design/states.mts`                                                                                                                                                            | changed       | `CONTROLS` entry, card states                                                    |
| `app/components/overlays/SearchResults.tsx`, `app/components/overlays/types.ts`, `app/components/overlays/__tests__/SearchResults.test.tsx`                                                                 | changed       | Optional group heading                                                           |
| `app/components/overlays/useListKeys.ts`, `app/components/overlays/__tests__/useListKeys.test.tsx`                                                                                                          | changed       | `onShow`: the first row is active (D10)                                          |
| `features/people/components/AddressLookup.tsx`, `__tests__/AddressLookup.test.tsx`                                                                                                                          | new           | State, call, list, keys                                                          |
| `features/people/components/PinForm.tsx`, `features/people/components/types.ts`, `features/people/components/__tests__/PinForm.test.tsx`                                                                    | changed       | Field, pick, props                                                               |
| `features/map/types.ts`, `features/map/components/MapShell.tsx`, `features/map/components/__tests__/MapShell.test.tsx`                                                                                      | changed       | `showPoint`                                                                      |
| `app/@map/useAddPin.tsx`, `app/@map/__tests__/useAddPin.test.tsx`                                                                                                                                           | changed       | Pass the action and `showPoint`                                                  |
| `app/components/__tests__/hover.test.ts`, `lib/design/__tests__/bundle.test.ts`, `lib/design/__tests__/cards.test.ts`, `lib/design/__tests__/react-18-cases.tsx`, `scripts/__tests__/design-system.test.ts` | changed       | Count and list tests for the new control                                         |
| `design/kinscape.tokens.json`, `app/tokens.css`, `design/tokens.generated.ts`, `lib/design/__tests__/system.test.ts`                                                                                        | changed       | Token `layout.lookup-input`: the input width before the button wraps (200% text) |
| `app/@map/actions.ts`                                                                                                                                                                                       | changed       | Drop `@later #1510`                                                              |
| `e2e/pin-form.spec.ts`                                                                                                                                                                                      | changed       | Look up, pick, map centre, save                                                  |
| `app/components/actions/Button.tsx`, `app/components/actions/Button.module.css`, `app/components/actions/__tests__/Button.test.tsx`                                                                         | changed       | `wrap`: the label wraps in a narrow container (200% text, review of #1541)       |
| `app/components/forms/LookupField.module.css`                                                                                                                                                               | changed       | The row wraps the button under the input                                         |
| `e2e/design-states.ts`, `design/screens.json`                                                                                                                                                               | changed       | `pin-form-lookup-busy`                                                           |
| `lib/design/__tests__/screens.test.ts`                                                                                                                                                                      | changed       | Drop 2 names from `NO_ENTRY`                                                     |
| `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts`                                                                                                                            | changed       | Snapshots 153 → 152; components 103 → 105                                        |
| `design/DESIGN.md`, `design/topics/components.md`                                                                                                                                                           | changed       | Drop the draft row; trim the Look up field bullet to the look                    |
| `design/canvas/export.json`, `design/canvas/project/canvas.json`                                                                                                                                            | changed       | Drop the draft entries                                                           |
| `design/canvas/project/Draft-lookup-field.dc.html`, `design/source/draft-lookup-field.html`, `design/draft-lookup-field.jpg`                                                                                | deleted       | Draft board                                                                      |
| `design/canvas/project/Map-add-pin.dc.html`                                                                                                                                                                 | changed       | Step 7: `LookupField` in the variants of the 13 add-form screens                 |
| `design/canvas/project/ds/`, `design/canvas/VERSION`                                                                                                                                                        | changed       | Steps 4, 5 and 7.4                                                               |

## Order of work

1. CI build: `LookupField`, `SearchResults`, `AddressLookup`, `PinForm`, the map move, tests, and the `pin-form-lookup-busy` entry and state. The build adds `hand-back` and leaves the PR a draft ([design-system rule](../.claude/rules/topics/scope.md#design-system)).
2. Run `npm run design-system`.
3. The tech lead, or a local session that the tech lead starts, runs steps 3 to 5.
4. That session runs step 7 on the add-form variants of `Map-add-pin.dc.html`. The 3 fixed-Place boards get a disabled Look up (D5). The edit variants do not change (D4). The session then deletes the draft board, its generated files and its records in one commit.
5. Run the workflow Design: Render snapshots once.
6. Check that each file under `canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`.

## Risks

- Until step 7, `design:check` fails on the 13 add-form screens. The PR stays a draft until then.
- The 13 screens and `pin-form-lookup-busy` must match after step 7. If the built field differs from the board, the session raises a Bug ([board swap prompt](../design/COMPONENTS.md#board-swap-prompt)).
- `PinForm.tsx` grows. The lookup state lives in `AddressLookup.tsx` to keep each function short.
- Estimate: about 610 lines, under the cap of 660.

## Proof

| Acceptance check                                        | Proven by                                        |
| ------------------------------------------------------- | ------------------------------------------------ |
| Empty or blank address, fixed Place: Look up disabled   | `AddressLookup.test.tsx`, `PinForm.test.tsx`     |
| "Example Farm" lists the fake suggestion                | `e2e/pin-form.spec.ts` (fake adapter)            |
| Busy state                                              | `AddressLookup.test.tsx`; `pin-form-lookup-busy` |
| Down, Enter; Esc and outside press                      | `AddressLookup.test.tsx`                         |
| Pick: Coordinates, Precision, address, empty Place name | `PinForm.test.tsx`                               |
| Coordinates and Precision stay editable                 | `PinForm.test.tsx`                               |
| Last pick wins, both orders                             | `PinForm.test.tsx`                               |
| Save: Pin at the point, one new Place                   | `e2e/pin-form.spec.ts` (synthetic Account)       |
| Map centres on the point                                | `MapShell` test; `e2e/pin-form.spec.ts`          |
| Edit form has no Look up                                | `PinForm.test.tsx`                               |
| Empty list or `unavailable`: no list                    | `AddressLookup.test.tsx`                         |
| `design:check` on the busy and 13 present screens       | `design` job after step 7                        |
| Draft board and records gone                            | `screens.test.ts`, `design-export.test.ts`       |
| Design system steps; `ds/kinscape/` sha256              | Steps 3 to 7; step 6 of Order of work            |
| `npm test`, typecheck, lint, e2e, 100% coverage         | CI                                               |

## Deviations

- `useListKeys` gets `onShow`, which opens the list with the first row active (D10). The plan did not name this file.
- `LookUp` lives in `features/people/components/types.ts`, as the lint rule on type exports needs.
- The build also changed these count and list tests for the new control: `hover.test.ts`, `bundle.test.ts`, `cards.test.ts`, `react-18-cases.tsx`, `design.test.ts` (components 105) and `design-system.test.ts` (78 controls).
- The save test of a Look up pick lives in `e2e/pin-form.spec.ts`, not `e2e/fixture-pin-form.spec.ts`. The fixture Accounts are read-only, so a save fails there.
- `useAddPin` wraps `lookUpAddressAction`: the form sends the address text, and the action takes `{ address }`.
- Big: the diff is about 1,240 changed lines, over the cap of 660 (the plan estimated about 610). The tech lead accepts the size with the `size: accepted` label, or splits the Spec.
- At 200% text the Look up row wrapped badly and the busy button overflowed the panel. `LookupField.module.css` now wraps the row, and `Button` has a `wrap` variant (`data-wrap`) that lets the label wrap. `LookupField` passes it. A new token `layout.lookup-input` in `design/kinscape.tokens.json` (with `app/tokens.css`, `design/tokens.generated.ts` and the two counts in `lib/design/__tests__/system.test.ts`) sets the input width before the wrap.
- Review fixes: in `AddressLookup.tsx`, Down and Up open no list with no rows; an edit clears the rows; an answer after an unmount is dropped; the list closes on blur; the focus moves to the address field only from the field, the button or nowhere. The `LookupField` tests carry requirement tags.
- The branch merges `main` (M3.4.6). `shellMapOf` in `MapShell.tsx` now gives `showPoint`, and `PanelMap` keeps it. The snapshot count is 152, not 153, because `main` already dropped one snapshot.
- Hand-back rows built in a local session: the draft board and its records, `design/DESIGN.md`, `design/topics/components.md`, `design-export.test.ts`, the `draft-lookup-field` name in `screens.test.ts`, and steps 2 to 5 and 7 of the design system. `pin-edit-no-place-off` and `pin-form-no-place-off` also take `LookupField`: they drew the hand-made row before.
- The session deleted `Draft-lookup-field.dc.html` from the live canvas with the step 7 publish, as the tech lead said.

## Out of scope

- No match, unavailable, "Use this name", the credit line and Look up in the edit form: GEO.5 (#1511).
- Lookup as you type (#878 Q7).
