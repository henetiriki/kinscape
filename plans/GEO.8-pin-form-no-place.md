# Plan: GEO.8: Pin form with no known place

- **Spec:** #1513
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-01](../docs/requirements.md#pin-01)
- **Status:** approved

## Approach

The server already takes `place: { kind: 'none' }` for an add and an update (`checkPin`, `checkPinUpdate`, `updatePinAction`). This Spec changes the form, the edit route, the dev screens and, in a local session, the boards and `components.md`.

**The control (Behaviour 1, 2, 4, 5, 7).** `PinForm` gets a "Place not known" `CheckboxField` (`size='m'`) under the Place name field, as `Map-add-pin.dc.html` draws it. A form with a fixed `place` shows no control (D5).

- Its state is a user choice over a start value. The start value is on for edit fields with no point, and off otherwise. So the control is on when the edit fields load late.
- With the control on, `Fields` leaves out `PlaceName`, Coordinates, Look up and Precision. The address shows as the plain "Address as recorded" field, as the board draws it.
- The coordinates text, the precision and the Place name pick already live in hooks of `usePinForm`. These values outlive the hidden fields, so they come back when the control goes off (D2).
- `AddressLookup` keeps its own text. It gets an `onType` prop. `usePinForm` holds the address text, and each address field mounts with it as `defaultValue`. The swap then keeps the typed address.
- A map click while the control is on sets the `point` prop of the add form. `useCoordinates` takes it now (D6).
- On Save with the control on, `placeOf` gives `{ kind: 'none' }` with no name, and `checkFields` parses no coordinates. The date and event type rules stay (Spec D3).

**The hint (Behaviour 6).** `PinEditFields` gets an optional `inferred`: the event type and date parts of the giving Pin, and the Place name. It holds no Pin id or Place id (NFR-10).

- `lib/domain/pins/pin-edit.mts` gets `inferredOf(pins, id)`. It runs `inferPlaces` on the Person's Pins and gives the giving Pin and the first order day of the edited Pin (`orderDaysOf`).
- The edit route reads `tree.pins.listOf(pin.personId)` only for a Pin with no Place, as the details route does. It reads the names of the giving Place with `getNames`. `nameOn` on that day gives the Place name (Spec D8). The read does not grow with the Tree.
- `pin-messages.ts` gets `inferredHint(inferred)`. It joins `eventLabel` and `readFuzzyDate`. It drops a leading "In " or "On " and lower-cases the first letter (Spec D10). With no Place name, it uses the text of Spec D11.
- An Unmapped pin has no `inferred`, so it gets no hint (Spec D7).

**Dev screens (Behaviour 10).** Four states in `e2e/design-states.ts`, four `screens.json` entries, and four names leave `NO_ENTRY` in `lib/design/__tests__/screens.test.ts`.

- `pin-form-no-place-off` and `pin-form-no-place` fill the fields of the board's `NO_PLACE` on `/screens/pin-form`. The second ticks the control.
- `pin-edit-no-place` routes the edit fields with no point and an `inferred` Birth of ABT 1850 at Graaff-Reinet.
- `pin-edit-no-place-off` routes the fields of `pin-edit-place`.

**Local session (Behaviour 8, 9).** `design/topics/components.md` is a design system input, so `claude-hand-back.yml` labels the PR `hand-back`. The CI build builds each other row and leaves the PR a draft.

## Components

| Part                        | Component                                 |
| --------------------------- | ----------------------------------------- |
| "Place not known"           | `CheckboxField` (`app/components/forms/`) |
| Hint                        | `CheckboxField` `description`             |
| Address with the control on | `TextField` (`app/components/forms/`)     |
| Other fields                | as now                                    |

## Decisions

**D12 · A map click in the edit form** · Decides: PO

Behaviour 4 lets the user give a Place in the edit form "by a map click". On `main`, `afterEmptyClick` in `app/@map/useAddPin.tsx` ignores a map click while the edit panel is open (M2.15.2 Spec D7). #1514 (GEO.9) and #1516 (GEO.11) open this form from "Give a place". Neither option changes their text.

- **A.** The edit form takes a map click into Coordinates, as the add form does. This replaces M2.15.2 Spec D7 for each edit form. `useAddPin` passes the point to the edit panel. Cost: about 40 lines; a stray click moves the point of a Pin with a Place.
- **B.** Behaviour 4 drops "a map click". The edit form ignores a map click, as now. The user gives a Place by Look up, a named Place or Coordinates. Cost: none.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D13 · The hint while the control is off** · Decides: PO

Behaviour 6 does not say if the hint stays when the user turns the control off. No board draws the edit form of an inferred Pin with the control off.

- **A.** The hint shows while the form is open, on or off. Until Save, the map still shows the Pin at that Place. Cost: none.
- **B.** The hint shows only while the control is on. Cost: one condition.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D14 · The size** · Decides: Tech lead

The Spec estimates about 1,460 changed lines. The cap in `scripts/pr-checks.mts` is 660.

- **A.** Accept the size. The PR gets `size: accepted`.
- **B.** Split the Spec: the add form first, then the edit form and the hint.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D15 · A giving Place with no names row** · Decides: Tech lead

The edit route answers 500 for a Pin with no Place in this case. A foreign key and no Place delete make it unlikely.

- **A.** Add no guard. Cost: none.
- **B.** The route gives no hint. Cost: one guard and one test.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D16 · An exact month in the hint** · Decides: Tech lead

The lower-case first letter of Spec D10 gives "of march 1850".

- **A.** A month name keeps its capital letter. `components.md` says so.
- **B.** Keep the rule of Spec D10.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Hide the Place fields with CSS and keep them mounted. Rejected: a hidden field still sends its value, and the board leaves them out.
- Build the hint text on the server. Rejected: `lib/domain` cannot import `eventLabel` from `lib/ui`, and the server would send UI text.

## Files that change

| File                                                          | New / changed | What                                                              |
| ------------------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| `features/people/components/PinForm.tsx`                      | changed       | The control, hidden fields, `none` place, address state, hint     |
| `features/people/components/AddressLookup.tsx`                | changed       | `onType`                                                          |
| `features/people/components/pin-messages.ts`                  | changed       | `inferredHint`                                                    |
| `lib/domain/pins/pin-edit.mts`                                | changed       | `inferredOf`; `pinEditFields` takes `inferred`                    |
| `lib/domain/pins/types.ts`                                    | changed       | `PinEditFields.inferred`                                          |
| `app/data/pins/[id]/edit/route.ts`                            | changed       | Reads the giving Pin and its Place name                           |
| `features/people/components/__tests__/PinForm.test.tsx`       | changed       | Control, hidden fields, save, values from before, map click, hint |
| `features/people/components/__tests__/AddressLookup.test.tsx` | changed       | `onType`                                                          |
| `features/people/components/__tests__/pin-messages.test.ts`   | new           | Hint words of Spec D8, D10, D11                                   |
| `lib/domain/pins/__tests__/pin-edit.test.ts`                  | changed       | `inferredOf`, `inferred`                                          |
| `app/__tests__/pin-edit-route.test.ts`                        | changed       | Inferred, Unmapped, own Place, no name on the day                 |
| `e2e/pin-form.spec.ts`                                        | changed       | Add with the control on; the Graaff-Reinet check                  |
| `e2e/pin-edit.spec.ts`                                        | changed       | Remove and give a Place                                           |
| `e2e/design-states.ts`                                        | changed       | Four states                                                       |
| `design/screens.json`                                         | changed       | Four entries                                                      |
| `lib/design/__tests__/screens.test.ts`                        | changed       | Four names leave `NO_ENTRY`                                       |
| `design/topics/components.md`                                 | changed       | "Place not known" line (Spec D10, D11); local session             |
| `design/canvas/project/Map-add-pin.dc.html`                   | changed       | The control, off, on each variant of Spec D4; local session       |

## Order of work

1. CI build: the domain, route and form rows, test first. Then the dev screens. Push. Add `hand-back`. Leave the PR a draft.
2. Local session, as the design-system rule says:
   1. Edit `design/topics/components.md`.
   2. Run steps 2 to 5 of [Changing the design system](../design/CANVAS.md#changing-the-design-system).
   3. Run step 7: edit `Map-add-pin.dc.html` (Spec D4), export, publish, check and commit. Then run the workflow Design: Render snapshots.
3. `npm run design:check` passes on each Pin form screen.

## Risks

- Until step 2.3 runs, `design:check` fails on each Pin form screen with Place fields: the form shows the control and the boards do not. The PR stays a draft until then.
- The edit form opens off, then on, if the fields load late. The start value follows the loaded fields, so no wrong state saves.

## Proof

| Acceptance check                                            | Proven by                                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| Add with the control on saves no Place                      | `PinForm.test.tsx`; `e2e/pin-form.spec.ts`                           |
| Place fields hidden, address shows                          | `PinForm.test.tsx`                                                   |
| Fixed Place: no control                                     | `PinForm.test.tsx`                                                   |
| Off and no point: "Enter the coordinates."                  | `PinForm.test.tsx`                                                   |
| On and no date: "Enter a date."                             | `PinForm.test.tsx`                                                   |
| Graaff-Reinet 1840, no-place Pin 1850 shows there           | `e2e/pin-form.spec.ts`                                               |
| Edit of a Pin with no Place opens on                        | `PinForm.test.tsx`                                                   |
| Turn off, pick a point, save: the Pin is there              | `PinForm.test.tsx`; `e2e/pin-edit.spec.ts`                           |
| Turn on and save: no Place, the Place stays                 | `e2e/pin-edit.spec.ts`; `actions.test.ts` (as is)                    |
| Hint "Shown at Graaff-Reinet from your Birth of about 1850" | `pin-messages.test.ts`; `pin-edit-route.test.ts`; `PinForm.test.tsx` |
| Hint ends "of 1850"                                         | `pin-messages.test.ts`                                               |
| No name on the day                                          | `pin-messages.test.ts`; `pin-edit-route.test.ts`                     |
| Unmapped pin: on, no hint                                   | `PinForm.test.tsx`; `pin-edit-route.test.ts`                         |
| On then off: values from before                             | `PinForm.test.tsx`                                                   |
| Click while on, then off: Coordinates has the point         | `PinForm.test.tsx`                                                   |
| `design:check` passes                                       | `npm run design:check`                                               |
| Design system steps 2 to 7 ran                              | Local session                                                        |
| `ds/kinscape/` sha256 match                                 | Local session                                                        |
| Checks and 100% coverage                                    | CI                                                                   |

## Out of scope

- The look of an inferred Place and "Give a place": GEO.9 (#1514). The ocean group: GEO.10 (#1515) and GEO.11 (#1516).
- An edit flow with no Place id for an Unmapped pin: GEO.11 opens it.

## Deviations

- The `pin-form-no-place-off` state opens the empty form, because its board holds no values.
- The `pin-form-lookup-picked` state scrolls the panel to its top: the taller form scrolls on the pick.
- The hint keeps the capital letter of a month name (D16).
