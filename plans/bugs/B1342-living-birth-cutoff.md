# Plan: B1342: A Person born more than 110 years ago counts as living

- **Spec:** #1342
- **Requirement IDs:** [NFR-10](../../docs/requirements.md#nfr-10), [PPL-01](../../docs/requirements.md#ppl-01)
- **Status:** approved

## Approach

`isLiving` adds a birth test. `openTree` reads its clock once and gives the day to the Person view.

1. `lib/domain/persons/living.mts`:
   - `isLiving` takes `birth`, `death` and `deceased`, and a `today: Day`.
   - A new constant `LIVING_YEARS = 110` holds the limit.
   - The cutoff is `today` moved back 110 calendar years, with `shiftYears` (29 Feb becomes 28 Feb).
   - A Person is living if all of these hold:
     - no death date;
     - no deceased mark;
     - no birth date, or `birth.latestDay >= cutoff`.
   - A latest birth on the cutoff day counts as living, as RQ.5 (#1339) writes the rule ("110 years before today or later").
2. `lib/domain/dates/fuzzy-date.mts` exports `shiftYears`, so the year shift has one home. The latest birth day is the existing `FuzzyDate.latestDay`, so the build adds no new parser (M2.6).
3. `server/trees/views.mts`: `personView` becomes `personView(today)`, which returns the `ToView<Person, PersonView>`. `living` stays derived on read, and no column stores it (NFR-10).
4. `server/trees/repository.mts`: `openTree` sets `today = dayOf(now())` once. It passes `today` to `personGroup`, and each Person read uses `personView(today)`. `dayOf` gives the UTC day, as `todayDay` does for the Map date.

The six acceptance checks fix today at 2026-12-05. The contract test opens the Tree with `now` at `2026-12-05T00:00:00Z`, so it runs on the memory and the Postgres store.

Checked spans on `main` (`fuzzyDateOf`):

| Birth      | `latest`   | Cutoff on 2026-12-05 | `living` |
| ---------- | ---------- | -------------------- | -------- |
| `1700`     | 1700-12-31 | 1916-12-05           | false    |
| `BEF 1900` | 1899-12-31 | 1916-12-05           | false    |
| `ABT 1915` | 1917-12-31 | 1916-12-05           | true     |
| `1990`     | 1990-12-31 | 1916-12-05           | true     |

## Decisions

**D1 · Reverse the M2.8 living rule** · Decides: Tech lead

M2.8 (#533) set the rule "A Person is living unless a death date is recorded or they are marked deceased". Its acceptance check says a Person with no death date and no deceased mark is living. This plan adds a birth test, so a Person born more than 110 years ago is not living. RQ.5 (#1339) rewrites the rule in the requirements.

- **A.** Add the birth test. #533 states the old rule until the build rewords it.
- **B.** Keep the M2.8 rule. The Bug stays open.

**Answer: A** (Tech lead, in a `fix-review-local` session on 2026-12-05). The Intent #1336 lists this Bug, and RQ.5 (#1339) writes the 110-year rule.

## Alternatives considered

- `personView` reads the clock itself (`todayDay()`). Rejected: the contract test cannot fix today without fake timers on a Postgres run, and `openTree` already takes `now`.
- Put `today` on the `Viewer`. Rejected: a Viewer is who reads, not when. The contract tests compare `viewer` to `{ accountId }` exactly.
- Count 110 × 365.25 days. Rejected: calendar years match the words "110 years before today".

## Files that change

| File                                          | New / changed | What                                                                                                                                                                                                       |
| --------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/domain/persons/living.mts`               | changed       | `LIVING_YEARS`; `isLiving(person, today)` with the birth test; doc comment                                                                                                                                 |
| `lib/domain/dates/fuzzy-date.mts`             | changed       | Export `shiftYears`                                                                                                                                                                                        |
| `lib/domain/persons/__tests__/living.test.ts` | changed       | Each existing call passes `today`, because the signature changes. New cases: the four births of the table, no birth, `1990` with the deceased mark, a latest birth on the cutoff day and one day before it |
| `server/trees/views.mts`                      | changed       | `personView(today)`                                                                                                                                                                                        |
| `server/trees/repository.mts`                 | changed       | `today = dayOf(now())` in `openTree`; `personGroup` takes `today`                                                                                                                                          |
| `server/trees/types.ts`                       | changed       | The `PersonGroup` comment names `personView(today)`                                                                                                                                                        |
| `server/trees/__tests__/contract.ts`          | changed       | New test: the six acceptance checks through `persons.get` and `persons.list`, with the Tree opened on 2026-12-05                                                                                           |

## Order of work

1. Add the unit cases to `living.test.ts`. Run it. See the `1700` case fail on `true`.
2. Export `shiftYears`. Change `isLiving`. Run `living.test.ts`.
3. Add the contract test. Run it. See the `1700` case fail.
4. Change `personView` and `openTree`. Run the contract test on both stores.
5. Run the checks that `tests.md` gives a CI build.

## Risks

- A Person whose latest birth day is the cutoff day can change from living to not living at 00:00 UTC, not at midnight in South Africa. This holds for one day per Person, and v1 hides nothing for a living Person. The fix (a South African day) costs a time zone rule that no other date uses.

## Proof

| Acceptance check                                                      | Proven by                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| What did you expect: latest birth more than 110 years ago, not living | `living.test.ts`: the cutoff day and the day before it                           |
| Born `1700`, no death, no mark: not living                            | `living.test.ts`; new `contract.ts` test                                         |
| Born `BEF 1900`, no death, no mark: not living                        | `living.test.ts`; new `contract.ts` test                                         |
| Born `ABT 1915`, no death, no mark: living                            | `living.test.ts`; new `contract.ts` test                                         |
| Born `1990`, no death, no mark: living                                | `living.test.ts`; new `contract.ts` test                                         |
| No birth, no death, no mark: living                                   | `living.test.ts`; new `contract.ts` test                                         |
| Born `1990` with the deceased mark: not living                        | `living.test.ts`; new `contract.ts` test                                         |
| Must not break: NFR-10, `living` derived on read and never stored     | No migration changes; `contract.ts` reads `living` from rows with no such column |
| Must not break: M2.8 Person data (#533), M2.4 repository (#529)       | Existing `contract.ts` tests and `app/__tests__/people-route.test.ts` pass       |
| Must not break: M2.6 FuzzyDate (#531), no new parser                  | `isLiving` reads `FuzzyDate.latestDay`; `fuzzy-date.test.ts` passes unchanged    |

## Out of scope

- The date line of a Person row (`app/components/actions/dates.ts`) still shows "1700 –" for a Person with no death date. It reads the dates, not `living`.
- Hiding a living Person's details from a Viewer who does not own the Tree: v1 hides nothing (NFR-10).
- The text of NFR-10 and the Person row: RQ.5 (#1339).

## Deviations
