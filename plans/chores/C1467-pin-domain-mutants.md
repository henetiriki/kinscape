# Plan: C1467: Pin the surviving mutants of lib/domain with tests

- **Spec:** #1467
- **Status:** approved

## Approach

This plan adds tests only. It changes no file under `lib/domain/` outside `__tests__/`, and no existing assertion.

1. Run Stryker on `lib/domain/**` before the new tests, as D3 says. This is the baseline run (D1). Put its score, its mutant count and its survivor count in the PR Evidence.
2. Read `reports/mutation/mutation.json`. Take each mutant with the status `Survived` or `NoCoverage`.
3. For each survivor, add a test that fails on the mutated code. Put it in the test file of its module in `__tests__/`.
4. If no input can tell the mutant from the source, record the reason, as D2 says.
5. For a survivor on code that runs at import (a schema or a constant), read `coveredBy` first. If it is empty, first write a behaviour test for it. If the rerun still reports the mutant, record it as a Stryker artifact (D2).
6. Rerun Stryker. Put the second score in the PR Evidence.

**The day boundaries.** A `Validity` is half-open, `[validFrom, validTo)` (`lib/domain/validity/validity.mts`). The tests put a day exactly on each end:

- `politiesOver` › `changeDays` (`polities-at.mts` lines 91 to 93): a row that starts on `range.validFrom` gives no extra part. A row that ends on `range.validTo` gives no extra part. A row that ends one day before `range.validTo` splits the range.
- `nearestShownDay` › `nearestIn` (`shown.mts` lines 48 to 50): a day equal to `validFrom` gives that day. A day equal to `validTo` gives `validTo - 1`. A span that starts one day after `lastDay` gives `undefined`.
- `nameIndexOn` › `gapOf` (`name-on.mts` line 17): tests check the gap size and the side of a name before and after the day. The `<` to `<=` mutant is likely equivalent. With no valid name, `day === start` cannot occur, because `placeNameSchema` refuses a To before its From. The build checks this before it records the reason.

**The other cited files.**

- `pins/uncertainty.mts`: a span of exactly 1, 31, 366 and 2,192 days, and one day more than each.
- `map/sdf.mts`: exact output bytes for a small glyph. These pin `CUTOFF`, the half-pixel edge and the loop bounds of `transformLine`.
- `ids/schemas.mts`: the issue message `not a UUID` and the failed parse result. This needs a new test file.
- `relationships/schemas.mts`: a divorce on the day of the marriage passes, the issue `path` is `['divorce']`, and `MAX_RELATIONSHIPS` is 10,000.

Each new test carries the requirement tag of its neighbours in the file, such as `// EXP-02`.

## Decisions

**D1 · The baseline of the score check** · Decides: Tech lead

The Chore says that the rerun score must be higher than 94.3%. #1476 merged after the Chore was filed. It excludes the ArrowFunction mutants in `stryker.config.mjs`, so a run on `main` can give another mutant count and score. No related issue holds a value.

- **A.** The bar is the score of the baseline run (step 1), on the code of `main`. The PR Evidence gives both runs. Cost: none, because the build needs the baseline run for the survivor list.
- **B.** The bar stays 94.3%. If the baseline run on `main` is below 94.3%, the build must kill enough survivors to pass it.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Where the reason for an equivalent mutant goes** · Decides: Tech lead

The Chore asks for one line in the plan for each equivalent mutant. The plan budget is 1,500 words, and the Chore counts 133 survivors.

- **A.** Write one line for each cause, under a new `## Equivalent mutants` section of this plan. The line names each mutant of that cause as `file:line` and its mutator. Cost: none.
- **B.** Write one line for each mutant. If the lines pass the budget, the [too-big rule](../../.claude/rules/topics/scope.md#too-big) stops the build.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · How the CI build runs Stryker** · Decides: Tech lead

The CI sandbox denies a `VAR=` prefix, so a CI build cannot set `KINSCAPE_MUTATE`. `docs/infrastructure.md` calls the variable "local runs only".

- **A.** The CI build runs `npm run mutate -- --mutate 'lib/domain/**/*.ts,lib/domain/**/*.mts,!**/__tests__/**,!**/*.d.ts' --reporters json,clear-text --disableBail`. These globs select the same files as `KINSCAPE_MUTATE='lib/domain/**'`. `lib/domain` holds only `.ts` and `.mts` files, no test outside `__tests__/` and no `SERVER_ONLY` path. Cost: none.
- **B.** The CI build writes no test. The tech lead builds the Chore in a local session with the Chore's command. Cost: one local session.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · The size of the diff** · Decides: Tech lead

A test for each of up to 133 survivors can pass the cap of 660 changed lines in `scripts/pr-checks.mts`.

- **A.** Accept the size. The tech lead adds `size: accepted` if the diff passes the cap.
- **B.** Split the Chore: one PR for the day boundaries, one for the other survivors. Cost: a second Chore, and a third Stryker run.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A `// Stryker disable` comment on an equivalent mutant. The Chore forbids a change to a source file.
- A `thresholds.break` in `stryker.config.mjs`. That is a separate gate, not a test.

## Files that change

| File                                                  | New / changed | What                                             |
| ----------------------------------------------------- | ------------- | ------------------------------------------------ |
| `lib/domain/boundaries/__tests__/polities-at.test.ts` | Changed       | Day-boundary tests of `politiesOver`             |
| `lib/domain/pins/__tests__/shown.test.ts`             | Changed       | Day-boundary tests of `nearestShownDay`          |
| `lib/domain/places/__tests__/name-on.test.ts`         | Changed       | Gap tests of `nameIndexOn`                       |
| `lib/domain/pins/__tests__/uncertainty.test.ts`       | Changed       | Step-limit tests                                 |
| `lib/domain/map/__tests__/sdf.test.ts`                | Changed       | Exact-byte tests                                 |
| `lib/domain/ids/__tests__/schemas.test.ts`            | New           | Tests of `idField`                               |
| `lib/domain/relationships/__tests__/schemas.test.ts`  | Changed       | Refine and limit tests                           |
| `lib/domain/auth/__tests__/return-to.test.ts`         | Changed       | Survivor tests                                   |
| `lib/domain/dates/__tests__/fuzzy-date-text.test.ts`  | Changed       | Survivor tests                                   |
| `lib/domain/dates/__tests__/fuzzy-date.test.ts`       | Changed       | Survivor tests                                   |
| `lib/domain/dates/__tests__/schemas.test.ts`          | Changed       | Survivor tests                                   |
| `lib/domain/dates/__tests__/months.test.ts`           | New           | Survivor tests                                   |
| `lib/domain/ids/__tests__/ids.test.ts`                | Changed       | Survivor tests                                   |
| `lib/domain/map/__tests__/fan.test.ts`                | Changed       | Survivor tests                                   |
| `lib/domain/map/__tests__/features.test.ts`           | Changed       | Survivor tests                                   |
| `lib/domain/persons/__tests__/form.test.ts`           | Changed       | Survivor tests                                   |
| `lib/domain/persons/__tests__/list.test.ts`           | Changed       | Survivor tests                                   |
| `lib/domain/persons/__tests__/schemas.test.ts`        | Changed       | Survivor tests                                   |
| `lib/domain/pins/__tests__/chain.test.ts`             | Changed       | Survivor tests                                   |
| `lib/domain/pins/__tests__/filters.test.ts`           | Changed       | Survivor tests                                   |
| `lib/domain/pins/__tests__/form.test.ts`              | Changed       | Survivor tests                                   |
| `lib/domain/pins/__tests__/shared-places.test.ts`     | Changed       | Survivor tests                                   |
| `lib/domain/places/__tests__/coordinates.test.ts`     | Changed       | Survivor tests                                   |
| `lib/domain/places/__tests__/name-rows.test.ts`       | Changed       | Survivor tests                                   |
| `lib/domain/places/__tests__/schemas.test.ts`         | Changed       | Survivor tests                                   |
| `lib/domain/relationships/__tests__/branch.test.ts`   | Changed       | Survivor tests                                   |
| `lib/domain/relationships/__tests__/form.test.ts`     | Changed       | Survivor tests                                   |
| `lib/domain/relationships/__tests__/rules.test.ts`    | Changed       | Survivor tests                                   |
| `lib/domain/text/__tests__/plain.test.ts`             | New           | Survivor tests                                   |
| `lib/domain/text/__tests__/schemas.test.ts`           | Changed       | Survivor tests                                   |
| `plans/chores/C1467-pin-domain-mutants.md`            | Changed       | `## Equivalent mutants` (D2) and `## Deviations` |

The build adds no assertion to an existing test and changes no existing test.

## Order of work

1. Baseline run (D3). Record the score in the PR Evidence.
2. Day-boundary tests: `polities-at`, `shown`, `name-on`. One commit.
3. The other cited files. One commit.
4. Each other survivor, one commit per `lib/domain` folder.
5. The equivalent mutants (D2).
6. Rerun Stryker. Then run the checks of the [checks table](../../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- **Run time.** The CI step stops after 45 minutes. Two Stryker runs and the full checks can pass that limit. If the rerun cannot finish, the build pushes the tests and names the gap in the final comment. The tech lead then reruns Stryker in a local session.
- **Static mutants.** Vitest keeps a module in its cache between tests, so a test cannot always kill a mutant in code that runs at import. Step 5 of the Approach checks `coveredBy` first, and D2 records an artifact.
- **Brittle exact values.** An exact-byte test of `sdf.mts` fails on each intended change to the algorithm. Each test pins a small glyph of 3 by 3 or 5 by 5 pixels, so a later change needs only a new table.

## Proof

| Acceptance check                                           | Proven by                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| Each listed survivor is killed, or the plan gives a reason | The rerun report has no survivor that `## Equivalent mutants` does not name |
| The rerun score of `lib/domain/**` beats the baseline (D1) | The two scores in the PR Evidence (D1)                                      |
| `npm test` stays at 100% coverage                          | `npm test` thresholds in `vitest.config.mts`                                |

## Out of scope

- Survivors outside `lib/domain/**`.
- A CI job that runs Stryker.

## Equivalent mutants

**Stryker artifact.** The mutant is on code that runs at import. Applied by hand, each fails its test.

- `dates/months.mts:10,13` StringLiteral. `dates/schemas.mts:31` MethodExpression. `dates/schemas.mts:34` StringLiteral. `persons/schemas.mts:27` StringLiteral (two). `text/schemas.mts:9` StringLiteral. `places/coordinates.mts:8` Regex (two).

**Another check refuses the same input.**

- `boundaries/schemas.mts:6` ConditionalExpression, Regex (two), BlockStatement: `fromDay(toDay(value)) === value` refuses each text that the pattern refuses.
- `auth/return-to.mts:19` ConditionalExpression: a path with one leading `/` and no backslash has the base origin.
- `dates/fuzzy-date-text.mts:86` Regex (two): the text already matched in full.
- `dates/fuzzy-date-text.mts:91` EqualityOperator: day 1 exists in each month.
- `pins/form.mts:53` ConditionalExpression (three), LogicalOperator. `pins/form.mts:66` BlockStatement, ConditionalExpression: a path has two keys only under `place`. A missing field falls through to `undefined`.
- `pins/form.mts:75` ConditionalExpression, LogicalOperator. `pins/form.mts:76` ConditionalExpression: `eventType` and `precision` give only `invalid_value`.
- `persons/form.mts:44` ConditionalExpression: only the two names give `required`.
- `relationships/form.mts:26` ConditionalExpression: the divorce issue follows the field issues.
- `relationships/rules.mts:16,36` ConditionalExpression. `relationships/rules.mts:48` MethodExpression: a spouse link has no `parentId` or `childId`.

**The result does not change.**

- `boundaries/polities-at.mts:91` ConditionalExpression. `boundaries/polities-at.mts:92` EqualityOperator. `boundaries/polities-at.mts:145,148` MethodExpression: a null day counts as day 0, `Set` drops a duplicate day, and `join` merges equal names.
- `dates/fuzzy-date-text.mts:34`, `dates/fuzzy-date.mts:175` ConditionalExpression: `MONTH_NAMES[NaN]` is `undefined`.
- `map/sdf.mts:33,37,51,72` EqualityOperator: 400,000 random grids up to 9 by 9 give the same output.
- `map/features.mts:21` ArithmeticOperator: `* 2` scales each area alike.
- `map/date-input.mts:37` ArrayDeclaration. `map/date-input.mts:50` ConditionalExpression: `undefined > last` is false.
- `persons/list.mts:32` ConditionalExpression, StringLiteral. `persons/list.mts:59` MethodExpression, ConditionalExpression, StringLiteral. `persons/list.mts:74` MethodExpression: `includes('')` is true, a blank token matches nothing, and `Set` drops a repeat.
- `pins/shown.mts:50,80` EqualityOperator. `pins/shown.mts:73` ConditionalExpression. `pins/shared-places.mts:55` ArrayDeclaration. `pins/uncertainty.mts:13` StringLiteral. `pins/uncertainty.mts:18` EqualityOperator. `pins/uncertainty.mts:21` ArithmeticOperator. `places/name-on.mts:17` EqualityOperator: a tie takes the same value, and each FROM…TO period keeps its step.

## Deviations

- The CI build did not finish Stryker (10-minute limit). A local session ran the baseline on `origin/main` and three reruns with `--incremental`.
