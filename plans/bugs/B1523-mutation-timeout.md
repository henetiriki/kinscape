# Plan: B1523: The lib/domain mutation job times out and leaves no report

- **Spec:** #1523
- **Requirement IDs:** None: test tooling
- **Status:** approved

## Approach

- **Rows.** Replace the `lib-domain` row of `mutation.yml` with rows that each cover some folders of `lib/domain`. Each `scope` is a comma-separated glob list, not braces (`stryker.config.mjs`: a comma inside braces splits). Each row has a `name` for its artifact (D1).
- **Step limit.** The Stryker step gets `timeout-minutes: 225`. The job keeps 240. A timeout then fails the step, not the job, so the existing `!cancelled()` summary and upload steps run. The job ends as failed and GitHub sends its email.
- **Summary line.** The summary step gets `MUTATION_TIMEOUT_MINUTES: 225`. `render` takes it. With no report, it writes the line of D2 in place of "Stryker wrote no report." A missing variable keeps the old line.
- **Two tests** in `scripts/__tests__/mutation-workflow.test.ts`. They read `mutation.yml` with `yaml`, which `workflows-diagram.mts` already uses:
  - Each tracked file under `lib/domain/` matches the globs of exactly one `lib/domain` row. It uses `trackedFiles()` and `path.matchesGlob`.
  - The Stryker step's `timeout-minutes` is below the job's. Its value equals `MUTATION_TIMEOUT_MINUTES` of the summary step. The summary and upload steps have `if: ${{ !cancelled() }}`.
- The header comment of `mutation.yml` says "four scopes". It then gives the real count.

Readers of the changes:

- `scope` and `name` of each row: the `mutation.yml` steps (`KINSCAPE_MUTATE`, `MUTATION_SCOPE`, artifact name) and the glob list of `stryker.config.mjs`.
- `MUTATION_TIMEOUT_MINUTES`: `scripts/mutation-summary.mts` and its test. `MUTATION_SCOPE` has no row in `docs/infrastructure.md`, so this variable needs none.
- `.github/workflows/README.md`: it lists the job `mutate`, not its rows. `npm run workflows:diagram` should change nothing.

## Decisions

**D1 · How the rows of `lib/domain` are grouped** · Decides: Tech lead

The run that timed out had 74 files and 2,487 mutants. File count does not predict run time: 639 static mutants (28%) take about 98% of it, and Stryker runs the whole suite for each one. No file records the mutants of each folder. The Bug asks for each job under 180 minutes. Related issues: #1472 (the four-scope workflow) and #1467 (2,351 mutants before #1476). Neither holds a row list.

- **A.** The build runs Stryker on each of the 12 folders of `lib/domain` and stops at the "Instrumented N source file(s) with M mutant(s)" line. It then groups the folders into three rows with about equal M. The PR Evidence gives the M of each row, and the static count of the largest row from its dry run. Cost: about 12 short runs.
- **B.** Three rows by file count: `pins` (16 source files), `map` with `places` (16) and the rest (about 42). No measurement. Cost: a row may still pass 180 minutes.
- **C.** One row for each of the 12 folders. Cost: 12 jobs, each with its own `npm ci` and 4-minute dry run, and some rows are tiny.
- **Other:** your own.

**Answer: A** (@henetiriki, with the approval of this plan)

**D2 · The summary line when there is no report** · Decides: Tech lead

The Bug says "Stryker did not finish in `<n>` minutes." A step that fails for another reason, such as a crash in the dry run, also leaves no report. GitHub gives no outcome that tells a timeout from a failure.

- **A.** The Bug's text. A crash would also print "in 225 minutes". Cost: a wrong claim after a crash.
- **B.** "Stryker did not finish. The step limit is `<n>` minutes. See the job log." It is true for a timeout and a crash. Cost: acceptance check 3 changes its text.
- **Other:** your own.

**Answer: B** (@henetiriki, with the approval of this plan)

## Alternatives considered

- `ignoreStatic: true`: the score then ignores 28% of the `lib/domain` mutants. The tech lead chose to split.
- `timeout-minutes: 360`: it may still fail, and it uses up to 6 runner hours for one scope.
- `if: always()` on the summary and upload steps: a step timeout leaves the job running, so `!cancelled()` is enough.

## Files that change

| File                                          | New / changed | What                                                                                                    |
| --------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| `.github/workflows/mutation.yml`              | Changed       | The rows (D1), the Stryker step limit, `MUTATION_TIMEOUT_MINUTES`, the header comment. A hand-back path |
| `scripts/mutation-summary.mts`                | Changed       | `render` and `run` take `MUTATION_TIMEOUT_MINUTES` and write the line of D2                             |
| `scripts/__tests__/mutation-summary.test.ts`  | Changed       | The new line, and the old line when the variable is unset                                               |
| `scripts/__tests__/mutation-workflow.test.ts` | New           | The two tests of _Approach_                                                                             |
| `scripts/mutate-globs.mts`                    | New           | `splitGlobs`: the one split of a `KINSCAPE_MUTATE` value                                                |
| `scripts/__tests__/mutate-globs.test.ts`      | New           | The split, the trim, the empty globs and the comma inside braces                                        |
| `stryker.config.mjs`                          | Changed       | `narrowed` calls `splitGlobs`                                                                           |
| `.github/workflows/README.md`                 | Changed       | Only if `npm run workflows:diagram` changes it                                                          |
| `plans/bugs/B1523-mutation-timeout.md`        | New           | This plan                                                                                               |

## Order of work

`.github/workflows/**` is a hand-back path, so the tech lead builds the workflow row in a local session.

1. Run Stryker on each folder of `lib/domain` with `KINSCAPE_MUTATE='lib/domain/<folder>/**'` until the "Instrumented" line. Record M of each folder. Group the folders (D1).
2. Write `mutation-workflow.test.ts`. Run it against the old `mutation.yml`. See the coverage test pass and the limit test fail on the missing step limit.
3. Write the new `mutation-summary` test cases. See them fail. Then change the script.
4. Change `mutation.yml`. Run `npm run workflows:diagram`.
5. Run the checks of the `build-local` row.
6. After the merge, the tech lead runs the workflow once with no input (Proof, check 1).

## Risks

- **Run time.** M does not predict static mutants. A row may pass 180 minutes. The post-merge run shows it, and check 1 of the Bug says to file a Bug.
- **Runner hours.** More rows repeat `npm ci` and the 4-minute dry run. The cost is small against about 12 runner hours for a full run.
- **A killed Stryker.** A step timeout may leave child processes: the log of run 49392298704 lists orphans. They die with the runner after the upload.
- **Dry-run limit.** Stryker stops a run if its first test run takes over 5 minutes. The whole of `lib/domain` took 4m 03s in CI. A local dry run of `map` passed 5 minutes, with 9 test runners in the sandbox. A row of `map` and `dates` may fail at the start if the CI runner is slow.
- **Unchecked.** Whether Stryker writes any report before the last mutant. If not, a timed-out row uploads only the files that exist in `reports/mutation/` (`if-no-files-found: ignore`).

## Proof

| Acceptance check                                                                       | Proven by                                                                                |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1. A manual run: each job under 180 minutes, with its report                           | The post-merge run (as #1472 plan D3). Before the merge, the M of each row (step 1)      |
| 2. Each file under `lib/domain/**` is in exactly one scope                             | The coverage test of `mutation-workflow.test.ts`                                         |
| 3. No report and a step limit: the summary line, exit code 0                           | The new cases of `mutation-summary.test.ts`                                              |
| 4. The Stryker step limit is below the job's; the later steps run under `!cancelled()` | The limit test of `mutation-workflow.test.ts`                                            |
| Must not break: a `floor` 100 run fails each job, and each job still writes            | The post-merge run with `floor` 100, and the `!cancelled()` check of test 4              |
| Must not break: `fail-fast`, `concurrency`, pins, `permissions`, `floor` in `env:`     | Review of `mutation.yml`                                                                 |
| Must not break: the README matches `npm run workflows:diagram`                         | `scripts/__tests__/workflows-diagram.test.ts`                                            |
| Must not break: a comma-separated glob list, no braces                                 | The coverage test splits each `scope` at commas. A brace would split wrongly and fail it |

## Out of scope

- `ignoreStatic` and any change to which mutants count.
- A partial report from a timed-out Stryker run.
- A change to the `floor` input or the 95% default.
- A change to the closed Chore #1472.

## Deviations

- `lib/domain` has 15 folders, not 12 (D1). `trees` has no mutant.
- The rows are `lib-domain-1` to `lib-domain-3`, with 839, 768 and 880 mutants of 2,487 (D1 A, from `--logLevel debug`). Row 1 holds `pins` and the small folders. Row 2 holds `map` and `dates`. Row 3 holds `boundaries`, `persons`, `places` and `relationships`.
- The summary line names the limit only when `MUTATION_TIMEOUT_MINUTES` is a whole number above 0. Else it keeps "Stryker wrote no report."
- Fix review: `stryker.config.mjs` and `mutation-workflow.test.ts` share `splitGlobs`. The Bug #1523 text of D2 is reworded (#1524 plan D2).
