# Plan: C1381: Shard the CI e2e and test jobs

- **Spec:** #1381
- **Requirement IDs:** [NFR-01](../../docs/requirements.md#nfr-01)
- **Status:** approved

## Approach

Each required check keeps its name. It becomes a gate job over parallel jobs.

**e2e.** `ci.yml` replaces the `e2e` job with three jobs:

- `e2e-shard`: a matrix with `fail-fast: false` and one entry per shard (D1). Each shard keeps the steps of today's job, with its own Postgres, migration and seed. Its test step reads `strategy.job-index` and `strategy.job-total` through `env:` and runs `npm run e2e -- --project=chromium --project=fixture --shard=$((JOB_INDEX + 1))/$JOB_TOTAL`. GitHub expressions have no arithmetic, so the shell adds the 1.
- `e2e-perf`: the same steps on its own runner, with the perf command of D2. It needs Postgres and the seed, because the `@perf` test of `e2e/pins.spec.ts` reads the seeded Pins. It restores the Next.js build cache and does not save it.
- `e2e`: `needs: [e2e-shard, e2e-perf]`, `if: ${{ !cancelled() && !github.event.pull_request.draft }}` and `permissions: {}`. One step fails unless both results are `success`. It has no checkout.

Playwright 1.65.2 does not shard a dependency project: `node_modules/playwright/lib/runner/index.js` detaches the dependency suites before `filterForShard`. So each shard runs `setup` and `fixture-setup` in full, and the chromium and fixture tests once across the shards.

Each `e2e-shard` keeps the step "Cache the Playwright browser" with today's key and path, and "Cache the Next.js build" with today's key and `restore-keys`. Each failure upload gets its own artifact name: `e2e-failures-<index>` and `e2e-perf-failures`.

**test.** If D3 is A, `ci.yml` replaces the `test` job with two jobs:

- `test-shard`: a matrix of 2. Each shard starts Postgres (`scripts/ci-postgres.sh test`) and runs `npm test -- --shard=<n>/<total> --reporter=default --reporter=blob`. It also sets the four `--coverage.thresholds.*` to 0, because `@vitest/coverage-v8` checks the thresholds in each run, and one shard covers only part of the code. It uploads `.vitest/blob/` as `test-blob-<index>` with `if: ${{ !cancelled() }}`.
- `test`: `needs: test-shard` and `if: ${{ !cancelled() && !github.event.pull_request.draft }}`. It downloads the blobs and runs `npm test -- --merge-reports`. This run applies the 100% thresholds of `vitest.config.mts` to the merged coverage. Then it uploads `coverage/lcov.info` as `coverage`. A last step fails unless `needs.test-shard.result` is `success`.

The `coverage` job keeps `needs: test` and its steps.

Vitest 5.1.2 merges the blob coverage in `mergeReports` (`node_modules/vitest/dist/chunks/cli-api.9v9AxcPO.js`). It then calls `generateReports`, which checks the thresholds.

**Numbers.** Three recent `main` runs, from the run start:

| Run         | `e2e` | `test`, then `coverage` ends | `design` ends |
| ----------- | ----- | ---------------------------- | ------------- |
| 47673788610 | 7m00s | 4m45s                        | 4m36s         |
| 47671628272 | 8m33s | 4m03s                        | 3m51s         |
| 47651365213 | 6m51s | 4m29s                        | 5m00s         |

After the e2e split, `test` with `coverage` is the last job in two of three runs, by 9 s and 12 s. A sharded `test` saves those seconds and no more, because `design` then ends last.

## Decisions

**D1 · Number of e2e shards** · Decides: Tech lead

The done check needs the slowest e2e job under 5 minutes in 3 runs in a row. Run 47671774393 ran chromium and fixture with no `@perf` tests. With 2 shards, the slowest took 4m49s. With 3 shards, it took 3m46s. The one-runner job on `main` takes 6m51s to 8m33s. How many shards?

- **A.** 3 shards. 4 e2e runners; about 9m of runner time, plus the perf job.
- **B.** 2 shards. 3 e2e runners; about 8m10s of runner time, plus the perf job.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Form of the perf job** · Decides: Tech lead

The experiment ran `--project=setup --project=perf --no-deps`. `setup` and `perf` ran at the same time, and `perf` found no saved session. #1376 runs the whole `npm run e2e` with `E2E_SPLIT=1` and expects the perf tests to run alone. Which form?

- **A.** `npm run e2e -- --project=setup --project=perf --no-deps --workers=1`. No config change. The one worker runs `setup` first, because Playwright sorts the root suites by the config order of the projects. The two perf tests then run one at a time.
- **B.** A new test-only variable makes `perf` depend on `setup` alone in `playwright.config.ts`. The perf job runs `--project=perf`. It adds a row to `docs/infrastructure.md` and a config test.
- **C.** `E2E_SPLIT=1` makes `perf` depend on `setup` alone. This changes #1376: its local run then runs `perf` beside `chromium`.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Shard the test job** · Decides: Tech lead

The numbers in _Approach_ show that a sharded `test` saves 9 to 12 s of PR wait in two of three runs, and nothing in the third. Do we keep the `test` part?

- **A.** Shard `test` into 2 with a merge job, as _Approach_ says. It runs 3 jobs where 1 runs today, and adds the four threshold flags.
- **B.** Drop the `test` part. `test` stays one job. The two `test` done checks then do not apply.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                            | New / changed | What                                                                                                                                                                                   |
| ----------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`                      | Changed       | Hand-back. The jobs of _Approach_ and their comments                                                                                                                                   |
| `.github/workflows/README.md`                   | Changed       | Hand-back. `npm run workflows:diagram` output                                                                                                                                          |
| `.github/actions/setup-workspace/action.yml`    | Changed       | Hand-back. The comments name the `e2e-shard` job                                                                                                                                       |
| `scripts/__tests__/ci-shards.test.ts`           | New           | The shard commands, the `strategy` variables, `fail-fast: false`, the gate jobs, the merge command and the `coverage` artifact                                                         |
| `scripts/__tests__/ci-postgres.test.ts`         | Changed       | Failing-tests rule: the Postgres, migrate, seed, memory sign-in and `NO_COLOR` checks read `e2e-shard`, `e2e-perf` and `test-shard`. The draft gate check also reads the two gate jobs |
| `scripts/__tests__/playwright-failures.test.ts` | Changed       | Failing-tests rule: the e2e failure artifacts of the shard and perf jobs                                                                                                               |
| `scripts/__tests__/next-build-cache.test.ts`    | Changed       | Comments name the `e2e-shard` job                                                                                                                                                      |
| `scripts/__tests__/steps.ts`                    | New           | One `runs` matcher for the step tests                                                                                                                                                  |
| `scripts/__tests__/playwright-image.test.ts`    | Changed       | The browser cache check reads `e2e-shard` and `e2e-perf`                                                                                                                               |
| `scripts/__tests__/ci-container.test.ts`        | Changed       | The comment names `test-shard`. The tests of the Big line in _Deviations_                                                                                                              |
| `scripts/__tests__/word-count.test.ts`          | Changed       | The `docs/infrastructure.md` budget of the Big line in _Deviations_                                                                                                                    |
| `playwright.config.ts`                          | Changed       | Comments that name the CI `e2e` job                                                                                                                                                    |
| `e2e/pins.spec.ts`                              | Changed       | The comment that names the CI `e2e` job                                                                                                                                                |
| `vitest.config.mts`                             | Changed       | The comment that names the CI `test` job                                                                                                                                               |
| `server/__tests__/env.test.ts`                  | Changed       | The comment that names the CI `test` job                                                                                                                                               |
| `server/db/__tests__/database.test.ts`          | Changed       | The comment that names the CI `test` job                                                                                                                                               |
| `docs/infrastructure.md`                        | Changed       | The rows `KINSCAPE_MEMORY_ADAPTERS`, `E2E_SPLIT`, `KINSCAPE_MEMORY_SIGN_IN` and `KINSCAPE_TEST_DATABASE_URL` name the new jobs                                                         |

If D3 is B, the test rows lose their `test` parts, and `vitest.config.mts`, `env.test.ts` and `database.test.ts` do not change.

## Order of work

1. CI build: write `ci-shards.test.ts` and change the two failing-tests rows. Run them, and see them fail on the missing jobs.
2. CI build: change the comments and `docs/infrastructure.md`. Push. Label the PR `hand-back`.
3. Tech lead, local session: change `ci.yml` and the setup-workspace comments. Run `npm run workflows:diagram`. Run the affected tests.
4. Push. Rerun the CI workflow until three runs in a row pass. Record the job times of each run in the PR.
5. Push one commit that adds an uncovered function. Link the red `test` run. Revert the commit.
6. Push one commit that fails one chromium test and one perf test. Link the red `e2e` run. Revert the commit.
7. Delete the branch `experiment/e2e-shards`.

## Risks

- The shards save one Next.js cache key at the same time. The first save wins. The others log a warning and do not fail.
- The merge run has no `KINSCAPE_TEST_DATABASE_URL`, so it lacks the `database-postgres` project. Vitest then files those results under the first project. The coverage merge does not change. If the log labels matter, the `test` job sets a dummy URL.
- Playwright splits by test count, not by time. In the experiment, shard 3 of 3 took 1 m more than the others. Step 4 records this.

## Proof

| Acceptance check                                                        | Proven by                                                                                                                                                                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e` passes, and fails when a shard or the perf job fails              | `ci-shards.test.ts`; the green runs of step 4; the red run of step 6                                                                                                              |
| Same tests, each once                                                   | `npx playwright test --list` with the CI variables: the union of the shard lists and the perf list equals the one-runner list. Each shard runs `setup`, as _What to change_ needs |
| Slowest e2e job under 5 minutes in 3 runs in a row                      | The job times of step 4                                                                                                                                                           |
| `test` passes; the threshold still fails; Codecov gets the whole report | `ci-shards.test.ts`; the red run of step 5; the Codecov project figure equals `main`'s                                                                                            |
| Slowest `test` job under 4m18s in 3 runs in a row                       | The step 4 times, from the run start to the end of `test`. This also covers each shard job                                                                                        |
| `experiment/e2e-shards` is deleted                                      | `git ls-remote --heads origin experiment/e2e-shards` prints nothing                                                                                                               |

## Out of scope

- The `design` job, which becomes the longest job.
- The ruleset `scripts/github/ruleset-main.json`.

## Deviations

- Big: the tech lead asked for `scripts/ci-container.sh --wait` in this PR. It alters the scope. A second launcher run waits for the first to end, and says so once. Only one launcher at a time may replace a stale lock. The change touches:
  - `scripts/ci-container.sh` and its test;
  - the _Local container_ section of `docs/infrastructure.md`;
  - the word budget of that file (1160 to 1180), in `scripts/word-count.mts` and its test.
- The tech lead chose to keep the setup steps of `e2e-perf` as a copy of the `e2e-shard` steps. `playwright-image.test.ts` checks the browser cache step of both jobs.
- The tech lead chose to run steps 4 to 6 before the merge.
- Step 4: three green runs in a row of `63e731d5` (run 47686923088, attempts 1 to 3), after run 47685103617 failed on a `layers.test.ts` timeout. Times from the run start:

  | Attempt | Slowest `e2e` job | `test` ends | `design` ends |
  | ------- | ----------------- | ----------- | ------------- |
  | 1       | 4m02s             | 3m30s       | 4m20s         |
  | 2       | 3m35s             | 3m42s       | 4m26s         |
  | 3       | 3m32s             | 3m08s       | 5m05s         |

  The single-runner `e2e` took 6m51s to 8m33s, and `test` takes 4m18s. `design` now ends last. Codecov showed 100.00% project coverage, as `main`.

- Steps 5 and 6 ran on throwaway branches and PRs (#1384 and #1385), not as commits on this branch. The red pushes then do not cancel the runs of this PR:
  - #1384, run 47685734000: `test` is red because `lib/red-run.ts` has 0% coverage and the four thresholds fail. `coverage` still ran and passed.
  - #1385, run 47685738459: `e2e-shard (3)` is red on the failing chromium test, `e2e-perf` is red on the failing perf test, and `e2e` is red.
- Both artifact uploads of the `test` jobs set `overwrite: true`. In run 47685103617, a rerun of a failed shard left the old report of the first attempt. The `test` job downloaded it and failed again.
- Step 7: the tech lead deleted `experiment/e2e-shards`. `git ls-remote --heads origin experiment/e2e-shards` prints nothing.
- The tech lead chose not to build a fix for a race in the guard of `scripts/ci-container.sh`. Two launchers must start within milliseconds after a launcher was killed while it held the guard.
- `--list` with the CI variables shows 84, 84 and 83 tests on the three shards, 2 on the perf job and 5 setup tests: 258, as the one-runner list. `fixture-setup` runs only on shard 1, because shard 1 holds each fixture test.
- The blob folder is `.vitest/blob/`, the Vitest 5.1.2 default, not `.vitest-reports/`. Two local shards and `--merge-reports` gave one merged coverage and applied the 100% thresholds.
- The shard upload sets `include-hidden-files: true`, because `upload-artifact` skips a folder with a dot name.
- The `test` job has a checkout and `npm ci`, because the merge reads `vitest.config.mts` and the source files.
- `ci-shards.test.ts`, `ci-postgres.test.ts` and `playwright-failures.test.ts` match `npm run e2e` as a whole command or with arguments. A prefix match also took `npm run e2e:install`.
