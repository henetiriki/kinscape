# Plan: GEO.5: Lookup states, Use this name and the lookup credit

- **Spec:** #1511
- **Requirement IDs:** [PIN-01](../docs/requirements.md#pin-01), [EXP-04](../docs/requirements.md#exp-04), [NFR-08](../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

This plan drafts D9 to D14 with their recommended options.

**Messages (items 1 to 3).** `AddressLookup` keeps the last answer as one state: rows, no match or unavailable. No match opens `SearchResults` with no rows and its `empty` line. "Unavailable" or a thrown call shows a warning `Alert` under the row (D6). An address edit clears the state (D7).

**Credit line (item 5).** A new control, `LookupCredit` in `app/components/overlays/`, draws the line of `Draft-lookup-credit.dc.html`. `SearchResults` gets an optional `footer`. With a `footer` and a row, a floating wrapper holds the listbox and the footer, and the listbox drops its own surface. The arrow keys count only the rows. The field's `onBlur` closes the list only when the focus leaves the wrapper, so a press or a Tab on the link keeps the list.

**Use this name (item 4).** `PinForm` keeps the last lookup pick. `PlaceName` shows a `TextLink` "Use this name" under the Place name field while the pick's point is in Coordinates (D10) and the field is empty. A press calls `placeName.onType(name)`. Save sends `kind: 'new'` with that `name`, as a typed name does now (EXP-04).

**Sources and Credits (items 6, 7).** `data/sources.json` gets the Photon row last, with the values of `LOOKUP_SOURCE`. The build checks the Photon and OpenStreetMap licences first and sets `dateChecked` to that day. `sourcesOnScreen` drops the "Address lookup" layer.

**Edit form (item 8).** `lookUpOf` drops its `!edit` test. `AddressLookup` takes a `defaultValue` for the saved address. `EditPanel` passes `onLookUp` and `showPoint`. A pick empties the Place name field (D8), and the new point ends `stays`, so Save sends a new Place.

**Screen states (item 9).** The four `pin-form-lookup-*` screens get blocking entries and states in `e2e/design-states.ts`:

- results: "Graaff-Reinet", Look up, then the panel body scrolls to its end, as the board draws it;
- picked: results, then a press on the first row;
- no match: "Nowhere Road, Example", then Look up;
- unavailable: the route aborts the action request (D13), then "Graaff-Reinet" and Look up.

The fake answers as the boards draw (D12). Each name joins `DESKTOP_ONLY`.

**Design records.** A local session deletes `Draft-lookup-credit.dc.html`, `Map-sources-lookup.dc.html` and their records ([deletion rule](../design/CANVAS.md#who-deletes-a-generated-file)).

## Components

| Part                      | Component                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------- |
| Address field, both forms | `LookupField` (`app/components/forms/`)                                               |
| Results and no match      | `SearchResults` (`app/components/overlays/`), new `footer`                            |
| Result row                | `PlaceRow` (`app/components/overlays/`)                                               |
| Credit line               | missing: `Draft-lookup-credit.dc.html`. This Spec builds `LookupCredit` (`overlays/`) |
| Unavailable warning       | `Alert` (`app/components/feedback/`), `tone='warning'`                                |
| Use this name             | `TextLink` (`app/components/actions/`)                                                |

## Decisions

The refresh found D9 to D11. D12 to D14 are plan choices.

**D9 · The second line of a result row** · Decides: PO

The boards write "Graaff-Reinet, Eastern Cape · Town". `AddressLookup` on `main` writes "Graaff-Reinet · Eastern Cape · Town or city", from the labels of `PRECISION_OPTIONS`. The Place name list also uses those labels.

- **A.** Step 7 redraws the rows of `Map-add-pin.dc.html` as the app writes them. Cost: 5 board lines. It edits only a board that this plan lists (Constraint).
- **B.** The app writes the board text. Cost: a second label list and about 20 lines.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D10 · When "Use this name" goes away** · Decides: PO

Item 4 shows the link "after a pick". It does not say what ends it.

- **A.** The link shows while the point of the last lookup pick is in Coordinates. A map click, a typed point or a Place name pick ends it.
- **B.** The link stays until the next pick of either kind. A map click or a typed point keeps it.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D11 · The fourth board with the sources** · Decides: Tech lead

Item 6 names three boards. `Map-phone-landscape.dc.html` also holds a `SOURCES` line, and no test compares it.

- **A.** Step 7 also adds the row to `Map-phone-landscape.dc.html`. `sources-boards.test.ts` then compares that board too. It edits only a board that this plan lists (Constraint).
- **B.** That board keeps ten rows. Its Credits line looks the same.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D12 · How the results and picked screens match their boards** · Decides: Tech lead

`pin-form-lookup-results` draws 3 rows, so the address field stays in view. The fake gives 5. `pin-form-lookup-picked` reads "-32.252300, 24.540000", and the fake gives -32.25, 24.53.

- **A.** The fake gives the first 3 rows for "Graaff-Reinet", and its first point becomes -32.2523, 24.54. `fake-lookup.test.ts` changes.
- **B.** Step 7 redraws the boards with 5 rows and the point of the fake. The address field then leaves the snapshot. It edits only a board that this plan lists (Constraint).
- **C.** Each state answers the action request by hand, in a server action format that Next.js does not document.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D13 · How the unavailable screen gets its answer** · Decides: Tech lead

The fake never gives "unavailable".

- **A.** The state aborts the action request, as `saveWith` does. The call throws, and the form shows the warning (D6).
- **B.** The fake gives "unavailable" for a set address. Step 7 puts that address in the `lookup-unavailable` variant.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D14 · The size** · Decides: Tech lead

The Spec estimates about 1,160 changed lines. The cap of `scripts/pr-checks.mts` is 660.

- **A.** Accept the size.
- **B.** Split the Spec: the edit form and its three boards go to a new Spec.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                                                                                                                                                                                               | New / changed | What                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------- |
| `app/components/overlays/LookupCredit.tsx`, `app/components/overlays/LookupCredit.module.css`, `app/components/overlays/__tests__/LookupCredit.test.tsx`                                                                                           | new           | The control                                                             |
| `app/components/overlays/SearchResults.tsx`, `app/components/overlays/SearchResults.module.css`, `app/components/overlays/__tests__/SearchResults.test.tsx`                                                                                        | changed       | `footer`                                                                |
| `lib/design/bundle.mts`, `lib/design/states.mts`                                                                                                                                                                                                   | changed       | `CONTROLS` entry; card states; a `SearchResults` state with the footer  |
| `app/components/__tests__/hover.test.ts`, `lib/design/__tests__/bundle.test.ts`, `lib/design/__tests__/cards.test.ts`, `lib/design/__tests__/react-18-cases.tsx`, `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-system.test.ts` | changed       | Count and list tests for the new control                                |
| `features/people/components/AddressLookup.tsx`, `features/people/components/__tests__/AddressLookup.test.tsx`                                                                                                                                      | changed       | Messages, footer, blur, `defaultValue`                                  |
| `features/people/components/PinForm.tsx`, `features/people/components/__tests__/PinForm.test.tsx`                                                                                                                                                  | changed       | Use this name; Look up in the edit form                                 |
| `app/@map/useAddPin.tsx`, `app/@map/__tests__/useAddPin.test.tsx`                                                                                                                                                                                  | changed       | `EditPanel` passes the action and `showPoint`                           |
| `features/map/components/Credits.tsx`, `features/map/components/__tests__/Credits.test.tsx`                                                                                                                                                        | changed       | Omit the lookup source                                                  |
| `data/sources.json`                                                                                                                                                                                                                                | changed       | Photon row                                                              |
| `design/__tests__/sources-boards.test.ts`                                                                                                                                                                                                          | changed       | `Map-phone-landscape` (D11)                                             |
| `server/lookup/fake-lookup.mts`, `server/lookup/__tests__/fake-lookup.test.ts`                                                                                                                                                                     | changed       | 3 rows, board point (D12)                                               |
| `e2e/design-states.ts`, `design/screens.json`                                                                                                                                                                                                      | changed       | 4 states and entries                                                    |
| `e2e/pin-form.spec.ts`                                                                                                                                                                                                                             | changed       | No match; Use this name, save, Place search; Tab to the credit link     |
| `e2e/pin-edit.spec.ts`                                                                                                                                                                                                                             | changed       | Edit form: Look up, pick, Use this name, save, one new Place            |
| `e2e/dialog.spec.ts`                                                                                                                                                                                                                               | changed       | The last row is Photon                                                  |
| `e2e/smoke.spec.ts`                                                                                                                                                                                                                                | changed       | Sources dialog row count: 12                                            |
| `lib/design/__tests__/screens.test.ts`                                                                                                                                                                                                             | changed       | Drop 6 names from `NO_ENTRY`                                            |
| `scripts/__tests__/design-export.test.ts`                                                                                                                                                                                                          | changed       | Snapshot counts lowered by 2                                            |
| `design/DESIGN.md`                                                                                                                                                                                                                                 | changed       | Drop the two board rows                                                 |
| `design/topics/components.md`                                                                                                                                                                                                                      | changed       | `LookupCredit` in the folder table; trim the lookup bullets to the look |
| `design/topics/map.md`                                                                                                                                                                                                                             | changed       | Drop the `sources-lookup` exception                                     |
| `design/canvas/export.json`, `design/canvas/project/canvas.json`                                                                                                                                                                                   | changed       | Drop the two boards                                                     |
| `design/canvas/project/Draft-lookup-credit.dc.html`, `Map-sources-lookup.dc.html`, their snapshots and JPGs                                                                                                                                        | deleted       | Draft and lookup Sources boards                                         |
| `design/canvas/project/Map.dc.html`                                                                                                                                                                                                                | changed       | Step 7: drop `sources-lookup` and `LOOKUP_SOURCE`; Photon row           |
| `design/canvas/project/Map-phone-states.dc.html`, `Map-credits-narrow.dc.html`, `Map-phone-landscape.dc.html`                                                                                                                                      | changed       | Step 7: Photon row (D11)                                                |
| `design/canvas/project/Map-add-pin.dc.html`                                                                                                                                                                                                        | changed       | Step 7: `LookupCredit`; row lines (D9); Look up in 3 edit variants      |
| `design/canvas/project/ds/`, `design/canvas/VERSION`                                                                                                                                                                                               | changed       | Steps 4, 5 and 7.4                                                      |

## Order of work

1. CI build: every code and test row, the screen states and entries, and `data/sources.json`. The build adds `hand-back` and leaves the PR a draft ([design-system rule](../.claude/rules/topics/scope.md#design-system)).
2. Run `npm run design-system`.
3. The tech lead, or a local session that the tech lead starts, runs steps 3 to 5.
4. That session runs step 7 on the boards that this plan lists. It then deletes the two boards, their generated files and their records in one commit, with the design topic and `DESIGN.md` rows.
5. Run the workflow Design: Render snapshots once.
6. Check that each file under `canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`.

## Risks

- Until step 7, `design:check` fails on the 4 lookup screens and the 3 edit screens. The PR stays a draft until then.
- If the Photon or OpenStreetMap licence is unclear, the build stops and asks the tech lead ([Data rules](../.claude/rules/topics/data.md#data-rules)).
- Only a `footer` adds the `SearchResults` wrapper, so the other lists keep their snapshots.

## Proof

| Acceptance check                                      | Proven by                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| No match line; Coordinates enabled // PIN-01          | `AddressLookup.test.tsx`; `e2e/pin-form.spec.ts`                                |
| Unavailable or thrown: the warning (D6)               | `AddressLookup.test.tsx`                                                        |
| An address edit hides the message (D7)                | `AddressLookup.test.tsx`                                                        |
| Use this name fills the field; hidden with text (D2)  | `PinForm.test.tsx`                                                              |
| Saved name, no dates, Place search finds it // EXP-04 | `e2e/pin-form.spec.ts`                                                          |
| Credit line text; the arrow keys skip it // NFR-08    | `LookupCredit.test.tsx`, `AddressLookup.test.tsx`; `e2e/pin-form.spec.ts` (Tab) |
| Photon is the last row of the dialog // NFR-08        | `e2e/dialog.spec.ts`                                                            |
| Credits omit the lookup source                        | `Credits.test.tsx`                                                              |
| Edit form: a pick empties Place name (D8)             | `PinForm.test.tsx`                                                              |
| Edit form: pick, save, one new Place                  | `e2e/pin-form.spec.ts`                                                          |
| Board source lines match `data/sources.json`          | `sources-boards.test.ts`                                                        |
| Boards and records gone                               | `screens.test.ts`, `design-export.test.ts`                                      |
| `design:check` on the 7 screens                       | `design` job after step 7                                                       |
| Design system steps; `ds/kinscape/` sha256            | Steps 3 to 7; step 6 of Order of work                                           |
| `npm test`, typecheck, lint, e2e, 100% coverage       | CI                                                                              |

## Deviations

- `LookupCredit` takes an optional `href`, because the design system script needs a props table for each control.
- `design/topics/components.md` loses the two quoted messages now, and `LookupCredit` joins its folder table. `components-text.test.ts` fails without this.
- A local session deleted the two boards, their generated files and their records (Order of work, step 4). `NO_ENTRY` and the snapshot counts follow: 148 after this Spec, 146 with the two snapshots that M3.4.8 deleted from `main`.
- The session ran steps 2 to 5 after it merged `main`, which holds another design system change (PersonRow). It ran step 7.1 to 7.4 on the five boards. It deleted the two boards from the live canvas in the same publish.
- `Map-add-pin.dc.html` mounts the real `SearchResults` with `footer` and `LookupCredit` for the results list. The edit variants `edit`, `edit-moved` and `edit-place` get Look up.
- One blur handler on the `AddressLookup` wrapper closes the list when the focus leaves the field, Look up and the credit link. Tab then reaches the link through Look up. `e2e/pin-form.spec.ts` proves it with a real Tab.
- Enter looks up the address while the "no match" line shows, as it does with the list closed (GEO.4 D7).
- The edit form e2e test presses "Use this name", so the new Place has a name that `/data/places` lists. It follows the Place of its own Pin.
- `sources-boards.test.ts` fails on the 4 boards that hold a source line until step 7 adds the Photon row.

## Out of scope

- "No known place" in the form: GEO.8 (#1513).
- Lookup as you type (#878 Q7).
