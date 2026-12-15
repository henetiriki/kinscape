# Plan: C1472: Run mutation tests weekly in CI

- **Spec:** #1472
- **Requirement IDs:** None: test tooling
- **Status:** approved

## Approach

- **Workflow.** `.github/workflows/mutation.yml`, named `CI: Run mutation tests`. `scripts/workflows-diagram.mts` needs a name prefix from `FILLS`.
  - `on:` `schedule` (`17 23 * * 0`) and `workflow_dispatch` with an optional `floor` input of `type: number`.
  - `permissions: contents: read`, and `concurrency: { group: mutation, cancel-in-progress: false }`.
  - Workflow-level `npm_config_cache: /tmp/npm-cache`, which `scripts/__tests__/npm-cache-path.test.ts` asks for (D4).
  - One job, `mutate`: `ubuntu-latest`, `timeout-minutes: 240`, `fail-fast: false`. Each matrix row has a `name` (`lib-domain`, `features`, `app-components`, `server`) and a `scope` glob. An artifact name cannot hold `/` or `*`.
- **Steps of `mutate`.**
  1. `actions/checkout`, `actions/setup-node` (`cache: npm`, `.nvmrc`) with the SHAs of `ci.yml`, and `npm ci`.
  2. `npm run mutate -- --reporters json,html --disableBail`, with `env:` `KINSCAPE_MUTATE: ${{ matrix.scope }}` and `KINSCAPE_MUTATE_FLOOR: ${{ inputs.floor }}`. A scheduled run leaves the floor empty.
  3. `if: ${{ !cancelled() }}`: `node scripts/mutation-summary.mts reports/mutation/mutation.json`, with `MUTATION_SCOPE: ${{ matrix.scope }}`.
  4. `if: ${{ !cancelled() }}`: upload `reports/mutation/` as `mutation-${{ matrix.name }}`, with `retention-days: 14`.
- **Threshold (D2).** `stryker.config.mjs` gets `thresholds: { break }`. `KINSCAPE_MUTATE_FLOOR` unset or empty gives 95. A number from 0 to 100 gives that number. Other text makes the config throw an error that names the variable. Stryker exits with code 1 under `break`. The header comment gives the default and the variable.
- **Summary.** `scripts/mutation-summary.mts` follows `scripts/run-summary.mts`. Both call `writeSummary` of `scripts/step-summary.mts`. One table: scope, score, valid mutants, `Survived` and `NoCoverage`.
  - Score, as Stryker calculates it: `(Killed + Timeout) / (Killed + Timeout + Survived + NoCoverage)`, to two decimals. With no valid mutant, the score is "n/a".
  - A missing report gives the line "Stryker wrote no report", and exit code 0. The Stryker step already failed the job.
  - A zod schema reads only the fields that it uses. `package.json` does not list `mutation-testing-report-schema`.
- **README.** `npm run workflows:diagram` writes the row of `mutation.yml` (D1).

Readers of the changes:

- `thresholds`: Stryker, `__tests__/stryker-config.test.ts`.
- `KINSCAPE_MUTATE_FLOOR`: `TEST_ONLY_VARIABLES` of `eslint.config.mjs` and its row in `docs/infrastructure.md`. `scripts/__tests__/page-env-rules-config.test.ts` keeps the two in step.
- `KINSCAPE_MUTATE`: its row in `docs/infrastructure.md` says "local runs only". It then names `mutation.yml` too.
- `.github/workflows/README.md`: `scripts/__tests__/workflows-diagram.test.ts`.

## Decisions

**D1 · Where the time of each scope goes** · Decides: Tech lead

The Chore asks for a row in `.github/workflows/README.md` that gives the time of each scope. `npm run workflows:diagram` writes the whole file from the workflow files, and its first line says "Don't edit it by hand". `scripts/__tests__/workflows-diagram.test.ts` fails on a hand edit. The generator has no column for a time.

- **A.** The generator writes the README row with no time. After the first manual run, the tech lead writes the time of each scope in a comment above `timeout-minutes` in `mutation.yml`. Cost: a comment of four lines. If D3 is the recommended option, it needs a follow-up PR.
- **B.** No file records the times. The Actions run page shows the time of each job. Cost: none.
- **C.** Add a time column to `scripts/workflows-diagram.mts`, read from a comment in each workflow. Cost: a generator change, its tests and a new column for 20 workflows.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D2 · How the `floor` input reaches Stryker** · Decides: Tech lead

The Chore says that `floor` replaces `thresholds.break` for a run, and that a scheduled run passes no threshold flag. The CLI of `@stryker-mutator/core` (`dist/src/stryker-cli.js`) has no threshold option.

- **A.** `stryker.config.mjs` reads a new Test-only variable, `KINSCAPE_MUTATE_FLOOR`. The workflow sets it from `inputs.floor` in `env:`. Cost: a row in `docs/infrastructure.md` and an entry in `TEST_ONLY_VARIABLES`. A unit test covers each value.
- **B.** The workflow writes a temporary config that imports `stryker.config.mjs` and replaces `thresholds.break`. It then runs `npm run mutate -- <file>`. Cost: no new variable, but no unit test covers the code.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · When the manual-run checks run** · Decides: Tech lead

GitHub runs a `workflow_dispatch` event only for a workflow file on the default branch. Before the merge, nobody can start `mutation.yml` by hand. Three done checks need a manual run.

- **A.** Before the merge, the PR Evidence gives the local run of Order of work step 6: the floor at 100 on a small scope. After the merge, the tech lead runs the workflow twice: with no input, and with `floor` 100. If a run fails a done check, the tech lead files a Bug. Cost: three done checks pass after the merge, like the scheduled-run check.
- **B.** The PR adds a temporary `push` trigger for its own branch and a fixed floor. The tech lead removes them before the merge. Cost: two more commits, two README regenerations and about four runner hours for each push.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · What "no cache" covers** · Decides: Tech lead

The Chore says that each job does a full run "with no `--incremental` and no cache". The npm cache of `actions/setup-node` does not change a mutation result.

- **A.** No Stryker incremental file and no `actions/cache` step. `setup-node` keeps `cache: npm`, as each other workflow does. Cost: the workflow-level `npm_config_cache` line.
- **B.** No cache of any kind: `setup-node` has no `cache: npm`. Cost: `npm ci` downloads each package in each job.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D5 · Word budget of `docs/infrastructure.md`** · Decides: Tech lead

The file is over its budget. [C1352 D3](C1352-stryker-mutation-testing.md) raised the budget.

- **A.** Raise it to 1260.
- **B.** Cut 13 words of other text.

**Answer: A** (@henetiriki)

## Files that change

| File                                         | New / changed | What                                                                                                                                                                                 |
| -------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.github/workflows/mutation.yml`             | New           | The workflow of _Approach_. A hand-back path: the tech lead builds it in a local session                                                                                             |
| `.github/workflows/README.md`                | Changed       | Written by `npm run workflows:diagram` (D1)                                                                                                                                          |
| `stryker.config.mjs`                         | Changed       | `thresholds.break` from `KINSCAPE_MUTATE_FLOOR`, with 95 as the default (D2); the header comment                                                                                     |
| `__tests__/stryker-config.test.ts`           | Changed       | `load` takes a map of variables in place of one value. New tests: `break` is 95 when the variable is unset or empty, 100 when it is `100`, and the load fails on `abc` and on `101`. |
| `scripts/mutation-summary.mts`               | New           | The summary script of _Approach_                                                                                                                                                     |
| `scripts/__tests__/mutation-summary.test.ts` | New           | The score of a report with each status, two decimals, a report with no valid mutant, a missing report, and the `$GITHUB_STEP_SUMMARY` write                                          |
| `eslint.config.mjs`                          | Changed       | `KINSCAPE_MUTATE_FLOOR` in `TEST_ONLY_VARIABLES`                                                                                                                                     |
| `docs/infrastructure.md`                     | Changed       | A `KINSCAPE_MUTATE_FLOOR` row, marked "Test-only"; the `KINSCAPE_MUTATE` row names `mutation.yml`                                                                                    |
| `scripts/word-count.mts`                     | Changed       | The budget of `docs/infrastructure.md`: 1260 (D5)                                                                                                                                    |
| `scripts/__tests__/word-count.test.ts`       | Changed       | The same budget                                                                                                                                                                      |
| `scripts/step-summary.mts`                   | New           | `writeSummary`, shared by both summary scripts                                                                                                                                       |
| `scripts/__tests__/step-summary.test.ts`     | New           | Both destinations of `writeSummary`                                                                                                                                                  |
| `scripts/run-summary.mts`                    | Changed       | Calls `writeSummary`                                                                                                                                                                 |
| `scripts/__tests__/run-summary.test.ts`      | Changed       | The terminal case moves to `step-summary.test.ts`                                                                                                                                    |
| `plans/chores/C1472-mutation-weekly-ci.md`   | Changed       | Status and deviations                                                                                                                                                                |

## Order of work

The tech lead builds each row in a local session. `.github/workflows/**` is a hand-back path, and the Chore says so.

1. Write the new tests of `__tests__/stryker-config.test.ts`. Run them, and see them fail on the missing `thresholds`.
2. Change `stryker.config.mjs`. Run the test, and see it pass.
3. Write `scripts/__tests__/mutation-summary.test.ts`. See it fail on the missing module. Then write the script, and see the test pass.
4. Add `KINSCAPE_MUTATE_FLOOR` to `TEST_ONLY_VARIABLES` and to `docs/infrastructure.md`. Change the `KINSCAPE_MUTATE` row.
5. Write `mutation.yml`. Run `npm run workflows:diagram`.
6. Run `KINSCAPE_MUTATE='lib/domain/ids/**' KINSCAPE_MUTATE_FLOOR=100 npm run mutate -- --reporters json,html --disableBail`. Paste its exit code in the PR Evidence. Then run `node scripts/mutation-summary.mts reports/mutation/mutation.json`, and paste its table (D3).
7. Run the checks of the `build-local` row.
8. After the merge, the tech lead runs the manual runs of D3. No file records the times (D1).

## Risks

- **Run time.** The `features/**` rerun of #1498 took 102 minutes locally. Over 240 minutes, the job fails and GitHub sends an email.
- **Local runs.** A narrowed local run under 95% now exits with code 1. The header comment names `KINSCAPE_MUTATE_FLOOR=0`.
- **Unlikely case: a third queued run.** A concurrency group keeps one waiting run, so a third run cancels it. Likelihood: low, with one scheduled run each week. Fix: a lock step and its test.
- **A paused schedule.** GitHub disables a schedule after 60 days with no commit to a public repo.
- **Unlikely case: the failure email.** GitHub sends it to the person who last changed the `cron` line. A bot-owned squash commit sends it to nobody. Likelihood: low to medium. Fix: no code. If the first failed scheduled run sends no email, the tech lead commits a one-line change to `cron`.

## Proof

| Acceptance check                                                                    | Proven by                                                           |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| A manual run succeeds and attaches a report for each scope                          | The post-merge run of D3 with no input                              |
| The job summary shows the score and the survivor count for each scope               | The same run; before the merge, Order of work step 6                |
| A manual run with `floor` 100 fails each job, and each job still uploads and writes | The post-merge run of D3 with `floor` 100; before the merge, step 6 |
| The tech lead sees the first scheduled run on the next Monday                       | The tech lead, after the merge                                      |
| A score under 95% fails its job                                                     | The `thresholds` tests of `__tests__/stryker-config.test.ts`        |
| Not a required check; no `pull_request` trigger                                     | The README row of `mutation.yml`                                    |
| Pins, `contents: read`, `env:` floor, 240 minutes, `fail-fast`, `concurrency`       | Review of `mutation.yml`                                            |
| A README row, then `npm run workflows:diagram`                                      | `scripts/__tests__/workflows-diagram.test.ts`; no times (D1)        |

## Out of scope

- A mutation run on each PR.
- New tests for the survivors of the first run.
- A Stryker incremental file (D4).

## Deviations

- `docs/infrastructure.md` was 26 words over its budget. The new rows are short, and the budget is now 1260 (D5).
- Fix review: both summary scripts share `writeSummary`.
- The CI build leaves `.github/workflows/mutation.yml` and `.github/workflows/README.md` to a local session. They are hand-back paths.
- The `scripts/mutation-summary.mts` row had its code before its test, so the run has no failing-test line for it.
- The upload step of `mutation.yml` has `if-no-files-found: ignore`. A run with no report then shows only the "Stryker wrote no report" line, not a second error.
