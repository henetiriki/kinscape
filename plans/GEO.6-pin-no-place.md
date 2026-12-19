# Plan: GEO.6: A Pin with no Place

- **Spec:** #1509
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-02](../docs/requirements.md#pin-02)
- **Status:** approved

## Approach

The Place id of a Pin becomes optional from the schema to the database. Each reader of `Pin.placeId` then handles a Pin with no Place. `MapPin` keeps its Place id and its point.

1. **Schema and types.** `pinInputSchema.placeId` becomes optional. A Pin with no Place has no `placeId` key in both stores, so the contract tests compare one shape. `PinEditFields` gets an optional point and precision (Spec D5). `SavedPin.pin` becomes optional (Spec D4). `CheckedPin` and `CheckedPinUpdate` carry `none`.
2. **Migration.** `0009_pin_place_optional.sql` drops `not null` from `pin.place_id`. The composite foreign key stays. Postgres skips the check of a row with a null `place_id`.
3. **Stores.** `pinFieldsOf` writes `null` for no Place, and `pinOf` omits the key for `null`. `pinnable` checks the Place only if the Pin has one, in both stores. The `ids` lists of `savePin` and `replacePin` omit a missing Place id.
4. **Form check.** Both form schemas get `{ kind: 'none' }`, strict, with no `name` (Spec D3). A `name` on `none` then gives `invalid`. `checkPin` gives a Pin with no `placeId`. `checkPinUpdate` gives `none: true`, so the action can tell `none` from `stays`.
5. **Actions.** `updatePinAction` saves `none` with no `placeId`. For `stays` with a `name` on a stored Pin with no Place, it gives `invalid` and saves nothing. `mapPinOf` answers `{ chain: [] }` for a Pin with no Place, after it checks the Person.
6. **Map reads.** `/data/pins` and `/data/people/<id>/pins` drop a Pin with no Place before they join Places (Spec D1). `mapPins` already omits it, but the Person route must not ask for a Place with no id.
7. **Edit route.** `pinEditFields` takes an optional Place and copies its point only when it has one. The details route keeps its 404, because it needs a Place.
8. **Client.** If D7 is the recommended option, `useWritePin` takes an optional `MapPin`. With none, it writes nothing and only reloads. If D8 is the recommended option, `PinForm` reads edit fields with no point as an add form does.

## Decisions

**D6 · The design system done checks** · Decides: Tech lead

`scripts/design-system.mts` copies `lib/domain/pins/types.ts` and the form schemas into `design/canvas/project/ds/kinscape/components/index.d.ts`. This Spec changes `SavedPin`, `PinEditFields`, `CheckedPinUpdate`, `pinInputSchema` and both form schemas. The `gallery` job's canvas copy check then fails until steps 3 to 5 of [Changing the design system](../design/CANVAS.md#changing-the-design-system) run. That section's _Issue text_ gives such a Spec two done checks. #1509 has neither, and says "No screen changes". M2.14.6 (#869) had the same gap, and its plan D1 chose A.

- **A.** The build adds the two done checks to the Acceptance checks of #1509 (reword step). A local session runs steps 2 to 6 after the code. Cost: two more checks, and the PR stays a draft until the tech lead's session.
- **B.** The build runs steps 2 to 6, and the Spec stays as it is. Cost: the Spec does not show the design system change.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D7 · The cached Pins after an update removes a Place** · Decides: Tech lead

Behaviour 5 says that `useSave` writes no `MapPin` when the answer has none. It does not say what happens to the cached entry of that Pin. On `main`, `useWritePin` (`features/pins/query.ts`) writes the `MapPin` and then reloads every `['pins']` query but the edit fields. With no write and no reload, the map shows the Pin at its old Place until the page loads again. GEO.11 (#1516) item 3 needs the map and the list to follow a save.

- **A.** `useSave` calls the reload of `useWritePin` with no `MapPin`. The reload omits the Pin (Spec D1). The old entry shows until the reload ends.
- **B.** The answer gets the Pin id, and `useSave` removes the entry at once. Cost: `SavedPin` gets a field that Spec D4 does not name.
- **C.** `useSave` does nothing for an answer with no `MapPin`. Cost: the map shows a stale Pin until the page loads again. GEO.8 must fix it.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D8 · The Pin form for edit fields with no point** · Decides: Tech lead

`PinEditFields` gets an optional point (Spec D5). `PinForm` (`features/people/components/PinForm.tsx`) reads the point and precision of an edit, and sends `stays` when the Coordinates text equals that point. The Spec says "No screen changes", and leaves this open. No screen opens the edit form of a Pin with no Place before GEO.8 (#1513). GEO.8 adds the "no known place" control and its edit form.

- **A.** `PinForm` reads edit fields with no point as an add form does: empty Coordinates, Precision `approximate`, and never `stays`. A save then needs a Place.
- **B.** `PinForm` sends `stays` while the Coordinates text is empty, so a save keeps no Place. Cost: an empty Coordinates field saves with no error, and GEO.8 changes the rule again.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A new Pin type for a Pin with no Place, beside `Pin`. Each store method and reader would then match two shapes. An optional key keeps one shape, as the Data model row of `docs/requirements.md` says.
- A `placeId: null` key in the memory store. The database store would then need the same, and the contract tests would compare `null`. No key matches how `MapPin` and `FuzzyDate` omit an empty value.

## Files that change

| File                                                                                                  | New / changed | What                                                                            |
| ----------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------- |
| `server/db/migrations/0009_pin_place_optional.sql`                                                    | New           | `alter table pin alter column place_id drop not null`                           |
| `server/db/types.ts`                                                                                  | Changed       | `pin.placeId`: `null \| PlaceId`                                                |
| `server/db/__tests__/migrate.test.ts`                                                                 | Changed       | Lists `0009`. A Pin saved before `0009` keeps its Place id                      |
| `lib/domain/pins/schemas.mts`                                                                         | Changed       | Optional `placeId`. `none` kind in both form schemas                            |
| `lib/domain/pins/types.ts`                                                                            | Changed       | `SavedPin`, `PinEditFields`, `CheckedPinUpdate`                                 |
| `lib/domain/pins/form.mts`                                                                            | Changed       | `none` in `checkPin` and `checkPinUpdate`                                       |
| `lib/domain/pins/pin-edit.mts`                                                                        | Changed       | Optional Place                                                                  |
| `lib/domain/trees/types.ts`                                                                           | Changed       | Doc text of the Pin methods for a Pin with no Place                             |
| `server/trees/database-store.mts`                                                                     | Changed       | `pinFieldsOf`, `pinOf`, `pinnable`, `savePin`, `replacePin`                     |
| `server/trees/memory-store.mts`                                                                       | Changed       | `pinnable`                                                                      |
| `server/trees/__tests__/contract.ts`                                                                  | Changed       | Save, read, list and update a Pin with no Place. Remove and give a Place        |
| `app/@map/actions.ts`                                                                                 | Changed       | `none`, `stays` with a name, the answer with no `MapPin`                        |
| `app/data/pins/route.ts`, `app/data/people/[id]/pins/route.ts`                                        | Changed       | Omit a Pin with no Place                                                        |
| `app/data/pins/[id]/edit/route.ts`                                                                    | Changed       | Fields of a Pin with no Place                                                   |
| `app/@map/useAddPin.tsx`, `features/pins/query.ts`                                                    | Changed       | D7                                                                              |
| `features/people/components/PinForm.tsx`                                                              | Changed       | D8                                                                              |
| `lib/domain/pins/map-pins.mts`                                                                        | Changed       | `mapPins` reads an optional `placeId` and omits a Pin with no Place (deviation) |
| `lib/domain/pins/__tests__/map-pins.test.ts`                                                          | Changed       | A Pin with no Place has no `MapPin`                                             |
| `lib/domain/pins/__tests__/schemas.test.ts`                                                           | Changed       | Optional `placeId`, `none` kind                                                 |
| `lib/domain/pins/__tests__/form.test.ts`                                                              | Changed       | `none` in `checkPin` and `checkPinUpdate`                                       |
| `lib/domain/pins/__tests__/pin-edit.test.ts`                                                          | Changed       | Edit fields with no point                                                       |
| `app/@map/__tests__/actions.test.ts`                                                                  | Changed       | `none`, `stays` on a Pin with no Place, the answer with no `MapPin`             |
| `app/@map/__tests__/useAddPin.test.tsx`                                                               | Changed       | `useSave` for an answer with no `MapPin` (D7)                                   |
| `app/__tests__/pins-route.test.ts`                                                                    | Changed       | `/data/pins` omits a Pin with no Place                                          |
| `app/__tests__/person-pins-route.test.ts`                                                             | Changed       | `/data/people/<id>/pins` omits a Pin with no Place                              |
| `app/__tests__/pin-edit-route.test.ts`                                                                | Changed       | Edit fields with no point                                                       |
| `app/__tests__/pin-details-route.test.ts`                                                             | Changed       | The details route answers 404                                                   |
| `features/pins/__tests__/query.test.tsx`                                                              | Changed       | `useWritePin` with no `MapPin` (D7)                                             |
| `features/people/components/__tests__/PinForm.test.tsx`                                               | Changed       | Edit fields with no point (D8)                                                  |
| `design/canvas/project/ds/kinscape/components/index.d.ts` and the rest of `design/canvas/project/ds/` | Changed       | Steps 3 to 5 of Changing the design system (D6)                                 |

## Order of work

1. Migration and `server/db/types.ts`, with the migrate test.
2. Schema and types. Run the form tests first and see them fail on `none`.
3. Both stores, with the contract cases.
4. Actions, then the three routes.
5. `useWritePin`, `useSave` and `PinForm` (D7, D8).
6. Step 2 of Changing the design system: `npm run design-system`.
7. Steps 3 to 5 (`/publish-design-system`, "Updating the install", "Refreshing the canvas copy"). The tech lead's local session runs them. The CI build asks in the PR, and leaves the PR a draft.
8. Step 6: push. No board shows the change.
9. Reword step: if D6 is the recommended option, add the two done checks to #1509.

## Risks

- A rollback of `0009` needs each Pin with no Place to get a Place first (Spec flagged concern). The migration has no down file, as each migration on `main`.
- Unlikely case: a `stays` update with a name races an update that removes the Place. The action reads the stored Pin, then saves with the stale `version`, so the store gives `conflict`. No code.

## Proof

| Acceptance check                                            | Proven by                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------- |
| Create with no Place: no Place id, no `MapPin`, empty chain | `app/@map/__tests__/actions.test.ts` (`// PIN-10`)                  |
| Update with `none`: no Place id, the Place stays            | `actions.test.ts`, contract                                         |
| Update with a new point: the Place and its `MapPin`         | `actions.test.ts`, contract                                         |
| Update with `stays` on no Place: still none                 | `actions.test.ts`, contract                                         |
| `none` or `stays` with a Place name: `invalid`              | `lib/domain/pins/__tests__/form.test.ts`, `actions.test.ts`         |
| Each store case on both stores                              | `server/trees/__tests__/contract.ts`                                |
| The migration keeps each Place id                           | `server/db/__tests__/migrate.test.ts`                               |
| The two map reads omit the Pin                              | `app/__tests__/pins-route.test.ts`, `person-pins-route.test.ts`     |
| Edit route fields with no point; details route 404          | `app/__tests__/pin-edit-route.test.ts`, `pin-details-route.test.ts` |
| Another Tree's Pin with no Place: `not-found`               | `actions.test.ts`                                                   |
| `npm test` at 100%                                          | CI                                                                  |

## Out of scope

- The inferred Place and the Unmapped pins: GEO.7 (#1512).
- The "no known place" control: GEO.8 (#1513).
- The details route of a Pin with an inferred Place: GEO.9 (#1514).

## Deviations

- `app/@map/useAddPin.tsx` needs no change: `useSave` already passes `result.value.pin`, and `useWritePin` now takes an optional `MapPin` (D7). Only its test changed.
- `app/data/pins/route.ts` needs no change: `mapPins` omits a Pin with no Place. `mapPins` itself changed, to read an optional `placeId`.
- `savePin` and `replacePin` of `database-store.mts` take `ids` from one `pinIds` helper.
- A store ignores `name` for a Pin with no `placeId`, as a name needs a Place. The action gives `invalid` first.
- `PinForm.tsx` reads the point through `pointed`, the edit fields that have a point (D8).
- Only `components/index.d.ts` of the design system changed. The canvas refresh (steps 4 and 5) sent that file, `checksums.json` and `design-system.json`.
