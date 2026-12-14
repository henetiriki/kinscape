# Plan: C1468: Pin the surviving mutants of features with tests

- **Spec:** #1468
- **Requirement IDs:** [PPL-01](../../docs/requirements.md#ppl-01), [PPL-02](../../docs/requirements.md#ppl-02), [PIN-02](../../docs/requirements.md#pin-02), [PIN-06](../../docs/requirements.md#pin-06), [EXP-03](../../docs/requirements.md#exp-03), [EXP-04](../../docs/requirements.md#exp-04)
- **Status:** approved

## Approach

The Chore adds tests only. It changes no source file and no existing assertion. Each new test is a new `it` block, with the requirement tag of the test file that it joins.

The work has two parts:

1. **Static part.** A reading of the code shows the survivors in the table below. The tests of this part need no mutation run.
2. **Report part.** `KINSCAPE_MUTATE='features/**' npm run mutate -- --reporters json --disableBail` lists each survivor in `reports/mutation/mutation.json`. For each survivor that the static part does not kill, add a test or write its reason (D2). Before you write a reason for a survivor on code that runs at import, check its `coveredBy`. Then run the same command again, and record the score of `features/**`.

D1 decides who runs each part.

Survivors that a reading of the code shows:

| File                       | Code                                                                 | Likely survivor                                                        | New test                                                                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `RelationshipPicker.tsx`   | Lines 115 to 119: the conditions of `Rows`, `NoMatch` and `NoOthers` | `> 0` to `>= 0`; `people.length > 0` to `true`; `=== 0` to `true`      | With no match: no `list` role and no "No other people in your Tree". With no Persons: no `list` role and no "No one matches"                                                               |
| `PersonForm.tsx`           | Lines 70 to 73 of `startValues`: `?? false` and `?? ''`              | `??` to `&&`; `''` to `"Stryker was here!"`                            | A new form: Given names, Surname, Maiden name and Notes are empty, and Deceased is not ticked. An edit of a Person with `deceased: true` and no death: Deceased is ticked and not disabled |
| `PinFan.tsx`               | `--reach` and `viewBox`; `children &&`                               | `` `${reach}px` `` to `""`; `reach * 2` to `reach / 2`; `&&` to `true` | Three Pins: `--reach` is `78px` and `viewBox` is `-78 -78 156 156`. No `children`: no Place box                                                                                            |
| `features/pins/query.ts`   | The `'Pins'` label of `readJson`                                     | `'Pins'` to `""`. The test checks only `'401'`                         | `fetchPins` rejects with the message `Pins request failed: 401`                                                                                                                            |
| `features/people/query.ts` | The `'People'`, `'Parent links'` and `'Places'` labels of `readJson` | Each label to `""`. The tests check only `status`                      | Each fetch rejects with the message `<label> request failed: 401`                                                                                                                          |

Likely equivalent mutants, which the report part checks:

- The `useCallback` dependency lists of `useWritePin`, `useReloadPinDetails` and `useReload` to `[]`. `QueryProvider` gives one stable client, and each key is a module constant.

### Survivors with a reason (D2)

The rerun leaves 74 survivors in 5 groups. No test can kill one: each mutant gives the same behaviour. The two import-time survivors (`usePlaceName` 17, `groups.ts` 17) have an empty `coveredBy`. Their reasons hold.

| Group                                         | Survivors (file, lines)                                                                                                                                                                                                                                                             | Reason                                                              |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Dependency list of a stable value             | `AccountMenu` 56; `MapView` 237; `useChain` 31, 33, 36; `pins/query` 66, 85; `people/query` 34                                                                                                                                                                                      | The value is one client, ref or module constant.                    |
| Counter or key that only has to change        | `FuzzyDateField` 67; `PersonForm` 199, 368, 375; `PersonRelationships` 120, 271; `PlaceNamesDialog` 50, 73, 126; `MapShell` 654                                                                                                                                                     | A key that changes, up or down, remounts in the same way.           |
| Null check on a value that code always sets   | `MapShell` 108, 360 to 362; `MapView` 165, 213, 246, 305, 335, 359, 370, 395, 508, 557; `PlaceMarker` 28; `PinForm` 150 (two); `usePlaceName` 97                                                                                                                                    | The map, container or point exists when the line runs.              |
| Start or fallback value that no code reads    | `MapShell` 134, 552, 553; `MapView` 92 (two), 323, 551; `SearchBar` 63; `PersonForm` 105; `PlaceNamesDialog` 61, 72, 131; `PinForm` 266, 514; `PersonRelationships` 99, 103; `usePlaceName` 17; `AccountMenu` 24; `DateDock` 331; `DateField` 108; `PeopleList` 150; `groups.ts` 17 | The changed value gives the same result, or code never reads it.    |
| Guard that another check repeats, empty catch | `DateDock` 64, 279; `DateField` 173, 183, 194 (two); `DateSlider` 89; `SearchBar` 191, 193 (three); `style.ts` 57, 81; `FuzzyDateField` 66; `PersonForm` 170; `RelationshipDetails` 126                                                                                             | Another check gives the same result, or the function returns alike. |

## Decisions

**D1 · Who runs the mutation runs** · Decides: Tech lead

Each run takes about an hour. `Run Claude Code` in `.github/workflows/claude-run.yml` stops at 45 minutes. The CI sandbox also denies the `VAR=` prefix of `KINSCAPE_MUTATE='features/**' npm run mutate`. So a CI build can run neither the survivor list nor the rerun.

- **A.** The CI build writes the tests of the static part. It adds `hand-back` for the report part. A local session runs the survivor list, adds the other tests and reasons, and reruns the score. Cost: two sessions and two local runs of an hour each.
- **B.** The tech lead builds the whole Chore in a local session. The CI build adds `hand-back` and writes no test. Cost: the CI build does nothing.
- **C.** Add a CI job that runs the mutation run and uploads `mutation.json`. Cost: a new workflow, outside the scope of the Chore.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Where the reason for each equivalent mutant goes** · Decides: Tech lead

The issue asks for one line in the plan for each survivor that no test can kill. `scripts/word-count.mts` gives a plan 1500 words. The issue expects many equivalent survivors in the `query.ts` files, and 295 survivors exist in total.

- **A.** Write one line for each group of survivors with the same reason: the file, the lines, the mutator and the reason. Cost: the reader finds one mutant by its file and line.
- **B.** Write one line for each survivor in the plan. Cost: the plan can pass its budget, and the [too-big rule](../../.claude/rules/topics/scope.md#too-big) then stops the build.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Size of the diff** · Decides: Tech lead

`CAP` in `scripts/pr-checks.mts` is 660 changed lines, and test files count. If the report part kills many of the 295 survivors, the diff can pass the cap.

- **A.** Accept the size. A collaborator adds `size: accepted`.
- **B.** Split the Chore: one PR for each feature folder. Cost: three PRs and three score runs.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Add assertions to the existing tests. The constraint "change no existing assertion" makes a new `it` block safer to review.
- Change a source file so that a mutant cannot exist. The issue forbids a change to a source file.

## Files that change

| File                                                               | New / changed | What                                                               |
| ------------------------------------------------------------------ | ------------- | ------------------------------------------------------------------ |
| `features/people/components/__tests__/RelationshipPicker.test.tsx` | Changed       | New tests of the notices and the list (PPL-02)                     |
| `features/people/components/__tests__/PersonForm.test.tsx`         | Changed       | New tests of the start values (PPL-01)                             |
| `features/map/components/__tests__/PinFan.test.tsx`                | Changed       | New tests of `--reach`, `viewBox` and the Place box (PIN-06)       |
| `features/pins/__tests__/query.test.tsx`                           | Changed       | New test of the error message (PIN-02, NFR-03)                     |
| `features/people/__tests__/query.test.tsx`                         | Changed       | New tests of the error messages (EXP-03, EXP-04)                   |
| `features/**/__tests__/*`                                          | Changed       | Report part: the tests of each other survivor that a test can kill |
| `plans/chores/C1468-pin-feature-mutants.md`                        | Changed       | Report part: the reasons (D2) and the two scores                   |

## Order of work

1. CI build: write the tests of the static part. Run each affected test file, then the checks of the build.
2. CI build: add `hand-back` (D1).
3. Local session: run the survivor list. Add a test or a reason for each other survivor.
4. Local session: rerun the score, and record it under _Proof_.

## Risks

- A test of a CSS custom property or a `viewBox` pins a value that a design change moves. Derive each value from `fanRings`, not from a typed number.
- A Stryker run in a dirty tree mutates local edits. Commit before each run.

## Proof

| Acceptance check                                | Proven by                                                                                          |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Each listed survivor is killed, or has a reason | The rerun `mutation.json`: each survivor of the first run is killed or has a line under _Approach_ |
| The score of `features/**` is higher than 91.3% | The rerun score, pasted in the PR Evidence                                                         |
| `npm test` stays at 100% coverage               | `npm test`                                                                                         |
| No source file changes                          | `git diff --stat origin/main` lists only test files and the plan                                   |

Scores of `features/**`: 91.3% in #1468 (3,378 mutants). 90.89% on the first run here, with the static tests (288 survivors). 97.66% on the rerun (74 survivors, 3,162 valid mutants).

## Deviations

- Two new test files, `NoPinsNotice.test.tsx` and `usePlaceName.test.ts`, join the `features/**/__tests__/*` row.

## Out of scope

- Survivors outside `features/**`.
- A CI job for mutation runs (D1 C).
