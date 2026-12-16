# Plan: GEO.3: Address lookup port and Photon adapter

- **Spec:** #1508
- **Requirement IDs:** [PIN-01](../docs/requirements.md#pin-01), [NFR-08](../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

The lookup follows "Providers behind ports" in `docs/patterns/tree-data.md`, as `SignInPort` and `supabaseSignIn` do:

- **Port and type.** `lib/domain/places/types.ts` gets `Suggestion` and `AddressLookup`. A `Suggestion` has `latitude`, `longitude`, `name`, an optional `town` and `province`, and a `precision` of type `PlacePrecision`. `AddressLookup.find(address)` gives `Result<Suggestion[], 'unavailable'>` and never throws.
- **Precision table.** `lib/domain/places/osm-precision.mts` maps `osm_key` and `osm_value` to a `PlacePrecision`, as D3 says. Other pairs give `approximate`. The table reads OpenStreetMap tags, not Photon fields, so another OpenStreetMap service can use it.
- **Photon adapter.** `server/lookup/photon.mts` exports `photonLookup({ fetch? })`, with an injected `fetch` as in `supabaseSignIn`. It does these steps:
  - It sends `GET https://photon.komoot.io/api/` with `q`, `limit=5` and `bbox=8,-42,42,-14`. It builds `bbox` from `MAX_BOUNDS`. It sends a fixed `User-Agent` and no `lang` or `Accept-Language` (D4).
  - It sets `signal: AbortSignal.timeout(5000)` (D2).
  - A Zod schema parses the body: a `features` array of objects with `geometry` and `properties`. Each feature parses alone, so one bad feature drops only that result.
  - It keeps a result with a valid point (D5) and a name. The name is `name`, or else `housenumber` and `street` joined by a space. A result with no `name` and no `street` drops out.
  - It slices the list to 5.
  - A thrown `fetch`, a timeout, a status that is not 2xx, or a body with no `features` array gives `'unavailable'`. It cancels the body of an error answer. The adapter writes no log, and its result holds no address.
- **Fake.** `server/lookup/fake-lookup.mts` exports `fakeLookup()`. It matches the trimmed address with no regard to case:
  - "Example Farm" gives one `farm` suggestion.
  - "Graaff-Reinet" gives the five rows of the GEO.2 lookup boards, with their towns, provinces and precisions.
  - Any other text gives an empty list.

  All points are synthetic and inside `MAX_BOUNDS`.

- **Wiring.** `Adapters` in `server/adapters.mts` gets `lookup: AddressLookup`. The memory branch and the `env.memorySignIn` case use `fakeLookup()`. Otherwise `photonLookup()` is the adapter. The doc comment names the lookup.
- **Action.** `app/@map/actions.ts` gets `lookUpAddressAction = treeAction(z.strictObject({ address: requiredText(textField(MAX_ADDRESS)) }), …)`. The body calls `appAdapters().lookup.find(address)`. `treeAction` checks the session before it parses, so a signed-out call gives `not-found` and calls no adapter. A bad address gives `invalid`. The answer holds no Tree data, so the `no-store` rule does not apply. The export carries `/** @later #1510 */`, because GEO.4 is its first caller (knip).
- **Docs.** `docs/infrastructure.md` gets a `## Photon` section and the two row edits of item 9.

## Decisions

**D5 · What a valid point is** · Decides: Tech lead

Behaviour item 3 drops "a result with no valid point", but no part of the Spec says what a valid point is. The Summary says "inside the map bounds". GEO.4 (#1510) saves the picked point as a new Place.

- **A.** A GeoJSON `Point` with a finite longitude and latitude that `inMaxBounds` accepts. A result outside the box drops out, even if Photon sends it.
- **B.** A GeoJSON `Point` with a longitude from −180 to 180 and a latitude from −90 to 90, as `placeInputSchema` checks.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D6 · The word budget of `docs/infrastructure.md`** · Decides: Tech lead

`scripts/word-count.mts` gives `docs/infrastructure.md` a budget of 1260 words, and the file is near it. Item 9 adds about 70 words.

- **A.** Raise the budget to 1340 in `scripts/word-count.mts`. Cost: one line.
- **B.** Shorten other rows of `docs/infrastructure.md` to make room. Cost: edits of text that this Spec does not own.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A route handler under `app/data/`: D1 chose a server action.
- The Photon parse in `lib/domain`: the field names of Photon then leave the adapter. Only the OpenStreetMap tag table goes to `lib/domain`.
- A Photon entry in `scripts/__tests__/providers.test.ts`: the Spec does not ask for it, and the adapter is the one file that names the URL.

## Files that change

| File                                                | New / changed | What                                                                                                                 |
| --------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------- |
| `lib/domain/places/types.ts`                        | changed       | `Suggestion` and `AddressLookup`                                                                                     |
| `lib/domain/places/osm-precision.mts`               | new           | The D3 table and `precisionOf(key, value)`                                                                           |
| `lib/domain/places/__tests__/osm-precision.test.ts` | new           | Each pair of D3, and `approximate` for others                                                                        |
| `server/lookup/photon.mts`                          | new           | The Photon adapter                                                                                                   |
| `server/lookup/__tests__/photon.test.ts`            | new           | The request, the answers, the name fallback, the dropped results and no log                                          |
| `server/lookup/fake-lookup.mts`                     | new           | The fake adapter                                                                                                     |
| `server/lookup/__tests__/fake-lookup.test.ts`       | new           | The set addresses and an empty list for others                                                                       |
| `server/adapters.mts`                               | changed       | `lookup` in `Adapters` and each branch                                                                               |
| `server/__tests__/adapters.test.ts`                 | changed       | The fake under each flag with no `fetch`; Photon under neither flag                                                  |
| `app/@map/actions.ts`                               | changed       | `lookUpAddressAction`                                                                                                |
| `app/@map/__tests__/actions.test.ts`                | changed       | Signed out, empty and too long refused with no adapter call; the fake answer; "unavailable" with no address in a log |
| `docs/infrastructure.md`                            | changed       | `## Photon` section; `KINSCAPE_MEMORY_ADAPTERS` and `KINSCAPE_MEMORY_SIGN_IN` rows name the fake lookup              |
| `scripts/word-count.mts`                            | changed       | If D6 is A: the `docs/infrastructure.md` budget                                                                      |
| `scripts/__tests__/word-count.test.ts`              | changed       | The `docs/infrastructure.md` budget of 1340 (D6)                                                                     |
| `server/action.mts`                                 | changed       | `treeAction` gives its body the `lookup` port                                                                        |
| `__tests__/console-spies.ts`                        | new           | `consoleSpies()`: the one home of the `console` spies                                                                |
| `server/auth/__tests__/sign-in.test.ts`             | changed       | Uses `consoleSpies()` and restores the spies in `afterEach`                                                          |

## Order of work

1. Add `Suggestion` and `AddressLookup`.
2. Write the precision test. See it fail. Then add the table.
3. Write the Photon tests with a stub `fetch`. See them fail. Then add the adapter.
4. Add the fake and its test.
5. Wire `appAdapters`, and extend `adapters.test.ts`.
6. Add the action and its tests.
7. Edit `docs/infrastructure.md`, and apply D6.
8. Run the checks of the CI build row in `.claude/rules/topics/tests.md`.

## Risks

- **The D3 pairs.** No test reads a live Photon answer. A real `osm_value` that the table lacks gives `approximate`, and the user can change it. The build reads the API docs again for the field names.
- **Fair use and outages.** A throttle or an outage gives `'unavailable'`, and GEO.5 shows it. The Spec accepts this risk.
- **Unlikely case: repeated presses.**
  - Failure: one user presses Look up many times, and Photon blocks the app.
  - Likelihood: low, because one user presses a button.
  - Cost of a fix: a per-Account throttle on `ThrottleStore`, about 60 lines.
- **An address in a log.** Next logs an error that an action throws. The adapter catches each error, so no throw carries the URL. A test spies on `console` in each failed case.

## Proof

| Acceptance check                                                           | Proven by                                                   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| "Graaff-Reinet" with 7 results gives 5 suggestions // PIN-01               | `photon.test.ts`                                            |
| Each suggestion has its point, name, town, province and precision          | `photon.test.ts`                                            |
| No `name`, `housenumber` 12, `street` "Church Street" → "12 Church Street" | `photon.test.ts`                                            |
| No `name` and no `street`, or no valid point, drops only that result       | `photon.test.ts`                                            |
| The request sends `bbox=8,-42,42,-14`                                      | `photon.test.ts`                                            |
| The request sends the address and a generic client name only               | `photon.test.ts` (the URL and the headers of the stub call) |
| No `lang` and no `Accept-Language`                                         | `photon.test.ts`                                            |
| Zero results give an empty list                                            | `photon.test.ts`                                            |
| A timeout, an HTTP error or no feature list give "unavailable"             | `photon.test.ts` (fake timers and an aborted signal)        |
| Each D3 pair gives its precision; any other pair gives "approximate"       | `osm-precision.test.ts`                                     |
| `KINSCAPE_MEMORY_ADAPTERS`: "Example Farm" gives the fake, no request      | `adapters.test.ts` (no `fetch` call), `actions.test.ts`     |
| `KINSCAPE_MEMORY_SIGN_IN` alone gives the fake                             | `adapters.test.ts`                                          |
| No signed-in Account: refused, no adapter call                             | `actions.test.ts`                                           |
| Empty or too long address: refused, no adapter call                        | `actions.test.ts`                                           |
| A failed lookup puts the address in no log or error                        | `photon.test.ts`, `actions.test.ts` (`console` spies)       |
| `docs/infrastructure.md` has the section and the rows // NFR-08            | Review of the diff                                          |
| `npm test` passes at 100% coverage                                         | `npm test`                                                  |

## Out of scope

- The button, the list and the pick: GEO.4 (#1510).
- The lookup states, "Use this name", the credit and the `data/sources.json` row: GEO.5 (#1511). If its e2e needs an "unavailable" answer, GEO.5 adds a set address to the fake.
- Lookup as you type (#878).

## Deviations

- The scoping test forbids `appAdapters` in `app/`. `treeAction` in `server/action.mts` now passes `{ lookup }` as a third argument to its body, and the action uses that.
- `scripts/__tests__/word-count.test.ts` pins the budget of D6, so its value changes to 1340.
- The Photon section of `docs/infrastructure.md` is short, to stay inside the 1340-word budget of D6.
- A review finding moved the `console` spies of three tests into `__tests__/console-spies.ts`. `sign-in.test.ts` and `actions.test.ts` use it.
