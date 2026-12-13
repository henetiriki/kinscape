# Plan: B1496: The Map date popup test clicks a seeded Pin on 1994-04-26

- **Spec:** #1496
- **Requirement IDs:** [MAP-07](../../docs/requirements.md#map-07)
- **Status:** draft

## Approach

The test clicks the page point of the Johannesburg city point. `johannesburg` in `e2e/map-points.ts` says that no Pin is within 24 px of it. In the local container, a seeded Pin is under that point on 1994-04-26, so the click opens "Pin details".

The fix gives the test a click point on empty map near the city:

1. Add a `within` option to `emptyPoint` in `e2e/map-points.ts`. With `within`, the helper checks the points on a 4 px grid around `from`, nearest first, out to `within` px. It returns the first point where the map canvas is the top element and no Pin symbol is within 24 px. If no point is empty, it throws. Without `within`, the helper does not change.
2. In the test at `e2e/map-click.spec.ts:255`, click `emptyPoint(page, city, 0, 60)` in place of `city` (D3).
3. If D2 is the recommended option, give the other callers of `johannesburg` the same click point. The list is in _Files that change_. The loading-bar test (`e2e/map-click.spec.ts:282`) keeps the city point. It holds the Polities load, so `settled` in `emptyPoint` never returns there.
4. Change the comment of `johannesburg`. It no longer says that the test data has no Pin near the city. It tells a test that needs empty map to use `emptyPoint` with `within`.

At zoom 10, 60 px is about 4 km. The test still checks each row, so a point outside one of the three Polities fails the test.

## Decisions

**D1 · Done checks of the Bug** · Decides: PO

The Bug has no "Acceptance checks" and no "Must not break". The ready check needs both. What does the build prove?

- **A.** Use the three bullets of "What did you expect?" as the Acceptance checks. "Must not break" is the other tests of `e2e/map-click.spec.ts` and `e2e/date-dock.spec.ts`. The build adds the two parts to the issue body.
- **B.** The PO writes the two parts before the build.
- **Other:** your own.

Recommended: A, because the three bullets already name an outcome that a test can prove.

**D2 · Which tests click near the city** · Decides: Tech lead

The Bug names only the test at `e2e/map-click.spec.ts:255`. Six other tests click or tap the city point of `johannesburg`. A Pin under that point breaks each of them the same way. Which tests get the empty point?

- **A.** Only the test at line 255. The diff changes one test and the helper.
- **B.** Each caller of `johannesburg` that holds no load: four more tests in `e2e/map-click.spec.ts` and one `@perf` test in `e2e/date-dock.spec.ts`. The loading-bar test keeps the city point. The diff changes six tests and the helper.
- **Other:** your own.

Recommended: B, because a seeded Pin under the city point breaks each caller in the same way. A changes less, but five other tests keep the fault of this Bug.

**D3 · How near the click point is** · Decides: Tech lead

The Bug says "near the city" and gives no distance. How far from the city point can the click point be?

- **A.** 60 px at zoom 10, about 4 km. If the 60 px circle holds no empty point, the test fails with "No empty point on the map".
- **B.** 120 px, about 8 km. A point is easier to find, but the click is further from the city.
- **Other:** your own.

Recommended: A, because a 60 px circle has about 700 grid points and the seed puts no Place in it. B also stays inside the three Polities, but it moves the click further from the place that the test names.

## Alternatives considered

- A new helper, `emptyNear`, next to `emptyPoint`. It copies the canvas and Pin checks, so a fix to one copy misses the other ([one home](../../.claude/rules/topics/code.md#code-smells)).
- A route that hides the seeded Pins in the test. The test then no longer proves the rows with the real Pins layer.

## Files that change

| File                    | New / changed | What                                                                                                                                                                                    |
| ----------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/map-points.ts`     | changed       | `emptyPoint` takes `within`; the comment of `johannesburg` changes                                                                                                                      |
| `e2e/map-click.spec.ts` | changed       | The test at line 255 clicks the empty point. If D2 is the recommended option: `atJohannesburg` returns the empty point, and the phone test taps it. The loading-bar test keeps the city |
| `e2e/date-dock.spec.ts` | changed       | If D2 is the recommended option: the `@perf` test at line 98 clicks the empty point                                                                                                     |

The tests in `e2e/map-click.spec.ts` and `e2e/date-dock.spec.ts` change only their click point. Each assertion stays the same.

## Order of work

1. Add `within` to `emptyPoint` and change the comment of `johannesburg`.
2. Change the test at `e2e/map-click.spec.ts:255`.
3. If D2 is the recommended option, change the other callers.
4. Run `npm run e2e:seeded -- e2e/map-click.spec.ts e2e/date-dock.spec.ts`, and the other checks of a CI build.

## Risks

- The plan does not find the cause. `scripts/seed-ci.mts` puts its nearest Place about 300 px from the city at zoom 10, and no Pin of Seed8 at that Place. The local container still drew a Seed8 Pin at the city point. Not checked: needs a dry run. The fix makes the test pass with a Pin there or not.
- A CI build cannot run `scripts/ci-container.sh`. The tech lead runs `scripts/ci-container.sh e2e e2e/map-click.spec.ts` once before the merge, because the local container is the only place where the test fails now.
- An empty point near the city can change with the Pins that other tests save. `emptyPoint` reads the map after `settled`, so it picks a point that is empty at the click.

## Proof

| Acceptance check                                                                     | Proven by                                                                                                      |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| The click opens the click popup                                                      | `e2e/map-click.spec.ts` › "the rows follow the Map date while the popup is open": `clickPopup` holds Transvaal |
| The rows show Transvaal, Pretoria-Witwatersrand-Vereeniging and Gauteng on the dates | The same test, at 1994-04-26, 1994-04-27 and 1995-07-03                                                        |
| The test gives the same result in every environment                                  | The `e2e` CI job, and `scripts/ci-container.sh e2e e2e/map-click.spec.ts` that the tech lead runs              |
| Must not break (D1): the other map click and date dock tests                         | The other tests of `e2e/map-click.spec.ts` and `e2e/date-dock.spec.ts` in the `e2e` CI job                     |

## Out of scope

- The cause of the seeded Pin at the city point in the local container.
- The `emptyPoint` callers that do not use `within`.

## Deviations
