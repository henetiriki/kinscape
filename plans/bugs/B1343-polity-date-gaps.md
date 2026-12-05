# Plan: B1343: The validator fails a Polity that ends and comes back

- **Spec:** #1343
- **Requirement IDs:** [BND-07](../../docs/requirements.md#bnd-07)
- **Status:** approved

## Approach

`scripts/validate-boundaries.mts` › `checkContiguous` fails a gap and an overlap between two rows of one Polity. It runs on Boundary versions and on names. The build splits it into two checks:

1. `checkNoOverlap` keeps only the overlap half of `checkContiguous`. It runs on Boundary versions and on names, with the same message: `<kind> for <polity> overlap on <day>`. A gap passes.
2. `checkNamed` fails a Boundary version that has a day with no name of its Polity. It names the first such day of each version: `<file>: <polity> from <validFrom>: no name on <day>`. The message starts with the `describe` text of the version, as the other version errors do.

`checkNamed` takes the place of the gap check on names. A name gap inside a Boundary version still fails, but a name gap where the Polity has no Boundary version passes.

`checkNamed` needs the names of a Polity as merged spans. `lib/domain/map/coverage.mts` › `boundaryCoverage` already merges spans that touch or overlap. The build moves that loop to `lib/domain/validity/validity.mts` as `merge(rows: readonly Validity[]): Validity[]`, and `boundaryCoverage` calls it ([one home](../../.claude/rules/topics/code.md#code-smells)). For each version, `checkNamed` finds the merged span that holds `validFrom` (`isCurrentOn`). The first unnamed day is the end of that span, or `validFrom` if no span holds it. If that day is before the end of the version, the version fails.

`checkNamed` skips a version whose Polity is unknown, because `checkReferences` already fails it. It groups the names by Polity once (`Map.groupBy`). At M4 scale there are about 1,640 versions. Each version reads only the few spans of its own Polity, so the check has no pairwise loop over versions.

A name on a day with no Boundary version stays valid, as on `main`. The Bug changes no rule for that case.

Today's `data/` passes. Each Polity in `data/polities.json` has names from the first day of its Boundary versions to their last day, with no gap.

## Alternatives considered

- Keep `checkContiguous` and add a flag that allows a gap for Boundary versions only. Then a name gap still fails, and acceptance check 3 cannot pass when the names have the same gap as the versions.
- Walk the names of each version in the script, with no `merge`. That adds a second loop that merges spans, next to `boundaryCoverage`.

## Files that change

| File                                             | New / changed | What                                                                                                                  |
| ------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------- |
| `lib/domain/validity/validity.mts`               | changed       | Add `merge`, moved from `boundaryCoverage`                                                                            |
| `lib/domain/validity/__tests__/validity.test.ts` | changed       | Tests of `merge`: empty, a gap kept, an open end                                                                      |
| `lib/domain/map/coverage.mts`                    | changed       | `boundaryCoverage` returns `merge(data.boundaries)`. Its tests stay as they are                                       |
| `scripts/validate-boundaries.mts`                | changed       | Replace `checkContiguous` with `checkNoOverlap` and `checkNamed`. Call `checkNamed` on the versions of known Polities |
| `scripts/__tests__/validate-boundaries.test.ts`  | changed       | See the list below                                                                                                    |

Test changes in `scripts/__tests__/validate-boundaries.test.ts` ([failing-tests rule](../../.claude/rules/topics/tests.md#failing-tests)):

- `setup`: if a test gives no names, give each known Polity of the versions one name. The name runs from its first `validFrom` to its last end. Without it, each test with versions and no names fails `checkNamed`.
- "fails a gap between two Boundary versions" becomes "passes a Polity that ends and comes back". It uses the dates of acceptance check 1, with a name for each period.
- "fails overlapping Boundary versions of one Polity" uses a one-day overlap, as acceptance check 2 says.
- "fails a gap in a name history" becomes "passes a gap in a name history of a Polity with no Boundary version".
- New: "passes a gap in Boundary versions under one name" (check 3).
- New: "fails a Boundary version on a day that no name covers" (check 4), with a name gap inside the version.
- New: "fails a Boundary version of a Polity with no name" (check 4).
- Tag each new or changed test `// BND-07`.

## Order of work

1. Change the tests. Run the file on `main`. See check 1 fail on "Boundary versions for p1 have a gap from 1877-04-12 to 1881-08-03", and check 4 pass with no error.
2. Move the loop to `merge`, with its tests. Run `coverage.test.ts` and `validity.test.ts`.
3. Add `checkNoOverlap` and `checkNamed`. Delete `checkContiguous`.
4. Run `npm run validate:boundaries` and each check in `AGENTS.md` › Commands.

## Risks

- `merge` changes the copy that `boundaryCoverage` returns. The unchanged `coverage.test.ts` and the MAP-03 `hasBorders` tests prove that its output stays the same.
- M4 data with a Boundary version and no name now fails. That is the purpose of check 4, and the message names the file, the Polity and the day.

## Proof

| Acceptance check                                                       | Proven by                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Versions 1852-01-17 to 1877-04-12 and 1881-08-03 to 1900-09-01 pass | "passes a Polity that ends and comes back"                                                                                                                                                    |
| 2. A one-day overlap fails and names the Polity and the day            | "fails overlapping Boundary versions of one Polity"                                                                                                                                           |
| 3. A gap in versions, with names on each version day, passes           | "passes a Polity that ends and comes back"; "passes a gap in Boundary versions under one name"                                                                                                |
| 4. A version day with no name fails and names the Polity and the day   | "fails a Boundary version on a day that no name covers"; "fails a Boundary version of a Polity with no name"                                                                                  |
| 5. Today's `data/` passes                                              | "passes the shipped data files"; `npm run validate:boundaries` in CI                                                                                                                          |
| BND-07: overlap between Polities at one level, and the contested flag  | "fails an unflagged overlap…", "passes the same overlap when both are contested", "fails when only one of the overlapping features is contested", "ignores overlaps between different levels" |
| BND-07: two provinces that overlap on 1950-01-01 still fail            | "fails an unflagged overlap, naming both Polities and the date", with its exact message                                                                                                       |
| M0.4 (#16) and M1.1 (#65)                                              | The other tests of `validate-boundaries.test.ts`, `load.test.ts`, and the CI validator step                                                                                                   |

## Out of scope

- The BND-07 text in `docs/requirements.md`. RQ.4 (#1338) rewrites it, and its item 4 agrees with this Bug.
- A rule for a name on a day with no Boundary version.

## Deviations

- The no-name case of check 4 has its own test, not a case of the name-gap test.
