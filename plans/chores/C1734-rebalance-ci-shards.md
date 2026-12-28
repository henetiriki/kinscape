# Plan: C1734: Run 5 e2e shards, 3 unit-test shards and 2 shuffle shards in CI

- **Spec:** #1734
- **Status:** approved

## Approach

All changes are in `.github/workflows/ci.yml`, its README row and `scripts/__tests__/ci-shards.test.ts`. No app code or test in `e2e/` changes.

**e2e.** Set the `e2e-shard` matrix to `[1, 2, 3, 4, 5]` and `PWTEST_SHARD_WEIGHTS` to `'67:73:168:56:88'`. The run step does not change: `--shard=$((JOB_INDEX + 1))/$JOB_TOTAL` takes the total from `strategy.job-total`. Playwright 1.66.1 reads the variable in `node_modules/playwright/lib/cli/testActions.js`. `node_modules/playwright/lib/runner/index.js` fails the run if the count of weights differs from the shard total.

On `main`, `npm run e2e:seeded -- --list --project=chromium --project=fixture` gives 457 tests: 5 setup tests and 452 shardable tests. The sum of the weights is 452, so each weight is the exact test count of its shard. Before the build, the build runs the list again. If the count differs from 452, it calculates new weights with the steps of the `ci.yml` comment.

**Unit tests.** Set the `test-shard` matrix to `[1, 2, 3]`. The `test` gate downloads `test-blob-*`, so it merges any count of shards.

**Shuffle.** Rename the job `test-shuffle` to `test-shuffle-shard`. Give it `strategy: { fail-fast: false, matrix: { shard: [1, 2] } }`. Its run step becomes:

`npm test -- --coverage.enabled=false --sequence.shuffle.files --sequence.shuffle.tests --sequence.seed=$SEED --shard=$((JOB_INDEX + 1))/$JOB_TOTAL`

Its `env:` adds `JOB_INDEX: ${{ strategy.job-index }}` and `JOB_TOTAL: ${{ strategy.job-total }}`. `SEED` stays `${{ github.run_id }}`, so both shards get the same seed. The job keeps its draft `if:` and starts no Postgres.

Vitest 5.1.2 splits the files before it sorts them (`node_modules/vitest/dist/chunks/index.6pLw0FLK.js`):

- `BaseSequencer.shard` sorts the files by a SHA-1 hash of the path, then slices them. The seed does not change the split.
- `RandomSequencer.sort` then shuffles only the files of that shard, with the seed.

So a local run with the same seed and `--shard=<n>/2` gives the CI order of shard `n`.

**Shuffle gate.** A new job `test-shuffle`, after `test-shuffle-shard`, built like the `e2e` gate:

- `needs: test-shuffle-shard`;
- `if: ${{ !cancelled() && !github.event.pull_request.draft }}`;
- `permissions: {}` and no checkout;
- one step `Fail unless every shard passed`: `test "$SHARDS" = success`, with `SHARDS: ${{ needs.test-shuffle-shard.result }}`.

The required check `test-shuffle` of `scripts/github/ruleset-main.json` is now this gate. The file does not change.

**Comments in `ci.yml`.**

- `test-shard`: "Runs one half of the automated tests" becomes "Runs one shard of the automated tests".
- `test-shuffle-shard`: each shard runs its part of the suite in a shuffled order. The repeat command gets `--shard=<n>/2`, where `<n>` is the number of the failed shard. The sentence about the required check moves to the gate.
- `e2e-shard`: "One of four shards" becomes "One of 5 shards".
- The weight steps above "Run the end-to-end tests":
  1. Read the time of each test from the logs of the 5 shards of the 3 newest green `main` runs. Take the mean time of each test.
  2. List the tests in the order of Playwright: fixture first, then chromium, each in file order.
  3. Cut the list into 5 blocks with about the same test time.
  4. Count the tests of each block.

The `design-shard` comment "One of four shards" stays: the Chore does not change the `design-shard` jobs.

**README.** `npm run workflows:diagram` writes the CI row. The job list gets `test-shuffle-shard · test-shuffle` in the place of `test-shuffle`.

**Timing.** CI runs only `words` on a draft, so the PR must be ready for the timed runs. A timed set is one push and 2 reruns of the whole CI run (`gh run rerun <id>`).

- Job time: `gh run view <id> --attempt <n> --json jobs`, for each `e2e-shard`, `test-shard` and `test-shuffle-shard` job.
- Test time of an e2e shard: the sum of the times that the `list` reporter prints for each `chromium` and `fixture` test of that shard log. The `setup` and `fixture-setup` tests do not count.

An e2e shard can have a mean test time more than 15% over the mean of the 5. Then the build does the 3 steps of the Chore.

## Alternatives considered

- A custom Vitest sequencer that splits by test time: the Chore forbids it.
- Keep 4 e2e shards and only change the weights: shard 2 alone holds 685 s of test time in the cited runs, and 4 shards give each about 600 s.
- Put the gate check in the draft-gate lists of `ci-postgres.test.ts`. The Chore names `ci-shards.test.ts`. That file already checks the `if:` of the `e2e` and `test` gates.

## Files that change

| File                                  | Origin  | New / changed | What                                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`            | planned | changed       | Hand-back path. The 3 matrices, the weights, the rename to `test-shuffle-shard`, its `--shard` and `env:`, the new `test-shuffle` gate, and the comments                                                                                                                                                      |
| `.github/workflows/README.md`         | planned | changed       | Hand-back path. `npm run workflows:diagram` writes the job list of the CI row                                                                                                                                                                                                                                 |
| `scripts/__tests__/ci-shards.test.ts` | planned | changed       | Failing-tests rule: 5 e2e shards, 3 test shards. The shuffle test reads `test-shuffle-shard`: 2 shards, `fail-fast: false`, the `--shard` flag and the `env:`. New test: the `test-shuffle` gate needs `test-shuffle-shard`, reads its result, has `permissions: {}`, the `if:` of `coverage` and no checkout |

## Order of work

1. CI builds the test row. The tech lead builds the hand-back rows in a local session (`build-local`). The tests fail until `ci.yml` changes.
2. Run the `--list` count. If it is not 452, calculate new weights from the 3 newest green `main` runs.
3. Change `ci-shards.test.ts`. Run it, and see it fail on the shard counts and the missing gate. Paste the failing lines in the PR Evidence.
4. Change `ci.yml`. Run `npm run workflows:diagram`.
5. Run `npx vitest list --filesOnly --shard=<n>/<total>` for each shard of 3 and of 2. Check that the lists hold each test file once.
6. Run the checks of `build-local`.
7. Mark the PR ready. Time 3 runs in a row, as _Timing_ says. Put the tables in the PR body.

## Risks

- **Margin.** The cited runs give each new e2e shard 475 s to 486 s of test time. One slow runner can still put a shard more than 15% over the mean. The 3 steps of the Chore cover a miss.
- **The suite grows.** Playwright scales each weight by the new count ÷ 452, so the cut points move a little with each new test. Each test still runs once.
- **Uneven unit shards.** Vitest splits by hash, so one `test-shard` or `test-shuffle-shard` can hold more slow files. The Chore sets no time target for these jobs.
- **Required check.** If the gate has a different name, the ruleset waits for a `test-shuffle` check that never reports, and no PR can merge. `ci-shards.test.ts` reads the gate by its job id `test-shuffle`.
- **An upgrade drops the weights variable.** Playwright then splits by count, and each test still runs once.

## Proof

| Acceptance check                                                                 | Proven by                                                                                                                                       |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| The job time of each `e2e-shard`, `test-shard` and `test-shuffle-shard`, 3 runs  | The PR body: a table of the job times of each run, from `gh run view --json jobs`                                                               |
| The test time of each e2e shard; no shard more than 15% over the mean of the 5   | The PR body: the test time of each shard in each run, the mean over the 3 runs and its percentage over the mean of the 5                        |
| Each `chromium` and `fixture` test runs once                                     | The sum of the 5 shard counts, without the `setup` and `fixture-setup` tests of each shard, equals the `--list` count without the 5 setup tests |
| `vitest list --filesOnly --shard` gives each file once, for 3 and for 2 shards   | The PR Evidence: the file count of each shard list, and the count of unique files of the merged list, which equals the count without `--shard`  |
| `ci-shards.test.ts` fails on a changed shard count or a gate that reads no shard | The changed tests. Their failing lines before the `ci.yml` edit go in the PR Evidence                                                           |
| `npm test`, lint, typecheck, `format:check`, `words`                             | The output of each in the PR Evidence                                                                                                           |

## Out of scope

- `e2e-perf`, the `design-shard` jobs, the Playwright projects and the tests in `e2e/`.
- `scripts/github/ruleset-main.json`: the gate keeps the name `test-shuffle`.
- A custom Vitest sequencer and a time target for a job.

## Deviations

- In the first 3 timed runs, shard 5 had a mean test time 24.8% over the mean of the 5. As step 1 of the Chore says, the weights are now `76:83:175:49:69`, from the logs of those 3 runs. The 3 more timed runs follow.
