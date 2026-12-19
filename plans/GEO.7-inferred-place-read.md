# Plan: GEO.7: Inferred Place on read

- **Spec:** #1512
- **Requirement IDs:** [PIN-10](../docs/requirements.md#pin-10), [PIN-04](../docs/requirements.md#pin-04), [PIN-05](../docs/requirements.md#pin-05), [EXP-03](../docs/requirements.md#exp-03), [EXP-05](../docs/requirements.md#exp-05)
- **Status:** approved

## Approach

One pure function finds the Place of each Pin of a list. The three reads call it on each request. The store stays as it is.

1. **Types.** `MapPin` gets an optional `inferredFrom: PinId`, the Pin that gave the Place (Spec D2). `UnmappedPin` is `Omit<MapPin, 'inferredFrom' | 'latitude' | 'longitude' | 'placeId'>`: the id, span, event type, Person id and date parts (Behaviour 4). `TreePins` is `{ pins: MapPin[]; unmapped: UnmappedPin[] }` (D10). `PersonPins` gets `unmapped: UnmappedPin[]` (Spec D3).
2. **Order.** `order.mts` splits `byOrderDays` (first day, then last day) from `byPinOrder`, which adds the id. Both take the date fields of `UnmappedPin`, so a Pin with no Place can sort.
3. **Inference.** `inferPlaces` in a new `lib/domain/pins/infer.mts` takes `SpannedPin[]`. It groups the Pins by Person in one `Map`. It sorts each group by `byOrderDays`, then a Pin with a Place first (Spec D1), then the id. One pass gives each Pin with no Place the Place of the last Pin with its own Place. Each Pin before the first such Pin takes the Place of that first Pin. A group with no own Place gives Unmapped pins. The cost is one sort of each group, with no pairwise loop.
4. **Map reads.** `mapPins` copies `inferredFrom`. A new `treePins(pins, places)` gives `TreePins`. `/data/pins` answers it, from one `list()` of Pins and one of Places. `listedPins` returns the `pins` and `unmapped` of `PersonPins`. A Pin with an inferred Place has an empty chain (PIN-05), and the name of the inferred Place on its own first order day (D9).
5. **Details route.** For a Pin with no Place, the route reads `tree.pins.listOf(pin.personId)` and runs `inferPlaces` on it. An Unmapped pin answers 404. An inferred Place gives the precision and names of that Place, and `pinDetails` gets an empty chain (Spec D4).
6. **Client.** `fetchPins` reads `TreePins`. If D10 is the recommended option, `usePins` selects `pins`, so `MapWithPins` reads a `MapPin[]` as now. `useWritePin` writes into `pins`, and removes an Unmapped pin with the same id.
7. **Filters.** No code changes: `pinKeeper` reads `eventType` and `personId`, which both Pin shapes have (Spec D5).

## Decisions

**D8 · The save answer of a Pin with no Place** · Decides: Tech lead

On `main`, `mapPinOf` in `app/@map/actions.ts` answers `{ chain: [] }` for a Pin with no Place. The GEO.6 Spec (#1509) D4 says "GEO.7 can then answer with the `MapPin` of the inferred Place". The GEO.7 Summary names only the three reads. Behaviour 8 says that each save reloads the `['pins']` queries. GEO.8 (#1513) checks that a saved Pin with no Place shows at its inferred Place.

- **A.** The answer stays `{ chain: [] }`. The reload of `useWritePin` gives the inferred Place, as Behaviour 8 says. The Pin shows when the reload ends.
- **B.** The action answers the `MapPin` of the inferred Place. Cost: the action reads each Pin of the Person on each save. The other Pins of the Person still need the reload.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D9 · The Place name in the row of a Pin with an inferred Place** · Decides: PO

`listedPins` gives each row the Place name that is valid on the first order day of the Pin. Behaviour 3 and 4 do not say which day an inferred Place uses. GEO.12 (#1517) shows the inferred Place in the row, and names the Pin that gave it.

- **A.** The name on the first order day of the Pin itself, as for each other row.
- **B.** The name on the first order day of the Pin that gave the Place. Cost: two rows at one Place can show different names on one day.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D10 · The answer of `/data/pins` and its cache** · Decides: Tech lead

Spec D3 puts the Unmapped pins in a list of their own. `/data/pins` now answers a `MapPin[]`. `usePins` (`features/pins/query.ts`) caches it, and `MapWithPins` reads it. About 80 test stubs answer an array.

- **A.** The route answers `TreePins`. `usePins` keeps the whole answer in the cache, and gives `pins` through `select`. GEO.10 (#1515) adds its own `select` for `unmapped`.
- **B.** The route answers `TreePins`, and `usePins` gives it whole. Cost: each reader in `MapWithPins` reads `.pins`.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Inference in the stores. The stores then compute a read value, and the memory store and the database store need the same rule twice.
- One list with an `unmapped` mark on each entry. Spec D3 chose a list of their own.

## Files that change

| File                                                                                                                                                                                            | New / changed | What                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `lib/domain/pins/types.ts`                                                                                                                                                                      | Changed       | `inferredFrom`, `UnmappedPin`, `TreePins`, `PlacedPin`, `InferredPins`, `PersonPins.unmapped` |
| `lib/domain/pins/order.mts`                                                                                                                                                                     | Changed       | `byOrderDays`; wider argument types                                                           |
| `lib/domain/pins/infer.mts`                                                                                                                                                                     | New           | `inferPlaces`, `treePins`                                                                     |
| `lib/domain/pins/map-pins.mts`                                                                                                                                                                  | Changed       | Copy `inferredFrom`; `unmappedPin`                                                            |
| `lib/domain/pins/listed-pins.mts`                                                                                                                                                               | Changed       | Inference, empty chain, `unmapped` (D9)                                                       |
| `lib/domain/pins/pin-details.mts`                                                                                                                                                               | Changed       | Empty chain for an inferred Place                                                             |
| `app/data/pins/route.ts`                                                                                                                                                                        | Changed       | Answer `treePins`                                                                             |
| `app/data/people/[id]/pins/route.ts`                                                                                                                                                            | Changed       | `unmapped` in the answer                                                                      |
| `app/data/pins/[id]/route.ts`                                                                                                                                                                   | Changed       | Details of a Pin with an inferred Place                                                       |
| `features/pins/query.ts`                                                                                                                                                                        | Changed       | `TreePins`, `select`, `useWritePin` (D10)                                                     |
| `lib/design/states.mts`                                                                                                                                                                         | Changed       | `unmapped: []` in each `PersonPins` sample                                                    |
| `lib/domain/pins/__tests__/infer.test.ts`                                                                                                                                                       | New           | Previous, next, tie, chains of Pins with no Place, out of bounds, no Place                    |
| `lib/domain/pins/__tests__/order.test.ts`                                                                                                                                                       | Changed       | `byOrderDays`                                                                                 |
| `lib/domain/pins/__tests__/map-pins.test.ts`, `lib/domain/pins/__tests__/listed-pins.test.ts`, `lib/domain/pins/__tests__/pin-details.test.ts`                                                  | Changed       | `inferredFrom`, empty chain, `unmapped`, the Place name                                       |
| `lib/domain/pins/__tests__/filters.test.ts`                                                                                                                                                     | Changed       | Filters on an inferred `MapPin` and an `UnmappedPin`                                          |
| `app/__tests__/pins-route.test.ts`, `app/__tests__/person-pins-route.test.ts`, `app/__tests__/pin-details-route.test.ts`                                                                        | Changed       | The answers of the acceptance checks; one list read each                                      |
| `features/pins/__tests__/query.test.tsx`                                                                                                                                                        | Changed       | Stubs answer `TreePins`; `select`; the write                                                  |
| `app/@map/__tests__/MapWithPins.test.tsx`                                                                                                                                                       | Changed       | Stubs answer `TreePins`                                                                       |
| `e2e/fixture-filters.spec.ts`, `e2e/fixture-person-panel.spec.ts`, `e2e/fixture-pins.spec.ts`, `e2e/fixture-search.spec.ts`, `e2e/pin-edit.spec.ts`, `e2e/pin-form.spec.ts`, `e2e/pins.spec.ts` | Changed       | Stubs and reads of `/data/pins` use `TreePins`                                                |
| `lib/domain/pins/__tests__/map-pin.ts`                                                                                                                                                          | Changed       | `unmappedOf`, `spannedPinOf` and the id helpers for the tests                                 |
| `features/map/components/__tests__/PersonPanel.test.tsx`, `lib/design/__tests__/react-18-cases.tsx`                                                                                             | Changed       | `unmapped: []` in each `PersonPins` fixture                                                   |
| `design/canvas/project/ds/` (`components/index.d.ts` and the files that the refresh sends)                                                                                                      | Changed       | Steps 3 to 5 of Changing the design system                                                    |
| `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                                                                                                    | Changed       | The `designSystems` record and the canvas version (steps 4 and 5)                             |
| `plans/GEO.7-inferred-place-read.md`                                                                                                                                                            | Changed       | This table and the Deviations section                                                         |

## Order of work

1. Types and `byOrderDays`.
2. `infer.test.ts`, then see it fail on the Place of the 1850 Pin. Then `inferPlaces` and `treePins`.
3. `mapPins`, `listedPins` and `pinDetails`, then the three routes and their tests.
4. `features/pins/query.ts`, then the unit stubs and the e2e specs.
5. Step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system): `npm run design-system`.
6. Steps 3 to 5: the tech lead's local session runs them. The CI build asks in the PR, and leaves the PR a draft.
7. Step 6: push. No board shows the change.

## Risks

- The stub change touches about 80 lines of tests. A shared stub helper in each test file keeps the change to one line for each stub.
- A Person with more Pins than `MAX_PINS` gives an inference over the first `MAX_PINS` by id only. The cap already cuts the list.
- Unlikely case: a Place of a giving Pin is past `MAX_PLACES`. `mapPins` then omits the Pin that took it, as it omits the giving Pin now. No code.

## Proof

| Acceptance check                                     | Proven by                                                              |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| Previous Pin gives its Place, with `inferredFrom`    | `infer.test.ts` (`// PIN-10`), `pins-route.test.ts`                    |
| Next Pin gives its Place                             | `infer.test.ts`                                                        |
| Previous wins over next                              | `infer.test.ts`                                                        |
| Tie on the days (D1)                                 | `infer.test.ts`                                                        |
| A moved 1840 Pin moves the 1850 Pin on the next read | `pins-route.test.ts`                                                   |
| Two Pins with no Place take one Place                | `infer.test.ts`                                                        |
| No Pin with a Place: Unmapped pins in both reads     | `pins-route.test.ts`, `person-pins-route.test.ts`                      |
| A removed Place makes Unmapped pins                  | `pins-route.test.ts`                                                   |
| Empty chain in the Person and details reads          | `person-pins-route.test.ts`, `pin-details-route.test.ts` (`// PIN-05`) |
| Details: address, precision, Place names             | `pin-details-route.test.ts`                                            |
| Unmapped pin and another Tree's Pin: 404             | `pin-details-route.test.ts`                                            |
| "ABT 1850": same span                                | `infer.test.ts` (`// PIN-04`)                                          |
| A Place outside the map bounds gives (D6)            | `infer.test.ts`                                                        |
| Surname filter; event-type filter (D5)               | `filters.test.ts` (`// EXP-03`)                                        |
| 10,000 Pins: one list of Pins and one of Places      | `pins-route.test.ts`                                                   |
| Details read lists the Pins of its Person only       | `pin-details-route.test.ts`                                            |
| Design system steps 2 to 6; canvas copy sha256       | The PR Evidence; the `gallery` job                                     |
| `npm test` at 100%                                   | CI                                                                     |

## Out of scope

- The look of an inferred Place, and its popup actions: GEO.9 (#1514).
- The ocean group and its list: GEO.10 (#1515) and GEO.11 (#1516).
- The Person panel rows: GEO.12 (#1517).

## Deviations

- `types.ts` also holds `PlacedPin` and `InferredPins`, the result of `inferPlaces` (a0a33a40, 6475a460).
- `map-pins.mts` exports `unmappedPin`. `mapPins` and `inferPlaces` share it, so the date fields have one home (5d6b76c5).
- `inferPlaces` keeps the order of its input, and `treePins` takes the `unmapped` list from it (3c7c80df).
- `listedPins` also sorts the Unmapped pins by `byPinOrder`, so the Person read is stable (1a583db9).
- `pinDetails` gives an empty chain for a Pin with no `placeId` of its own. The details route finds the inferred Place before it calls `pinDetails` (459deb49, 86a40fc9).
- The test helper `map-pin.ts` gains `unmappedOf` for the order and filter tests (80b71ac1). It also gains `spannedPinOf` and the id helpers, so `infer.test.ts` and `listed-pins.test.ts` share one `SpannedPin` builder (review fix).
