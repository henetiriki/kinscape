# Plan: C1584: Balance the CI e2e shards by test time

- **Spec:** #1584
- **Status:** draft

## Approach

Playwright 1.66.0 cuts the ordered list of shardable tests into blocks by count. `filterForShard` in `node_modules/playwright/lib/runner/index.js` gives shard `i` about `weight[i] × total ÷ sum` tests. `resolveShardWeightsOption` in `node_modules/playwright/lib/cli/testActions.js` reads the weights from `PWTEST_SHARD_WEIGHTS`. It accepts only non-negative integers.

`playwright.config.ts` sets `fullyParallel: true`, so each test is its own group. The setup projects do not count: Playwright detaches them before it shards. On `main`, `npm run e2e:seeded -- --project=chromium --project=fixture --list` gives 402 tests: 5 setup tests and 397 shardable tests. The weights `93:173:56:75` add up to 397, so each weight is the exact test count of its shard.

The build does these steps:

1. Read the 4 `e2e-shard` logs of the newest `main` CI run with `gh api --allow-escape-sequences repos/{owner}/{repo}/actions/jobs/<job id>/logs`. The `list` reporter prints the time of each test.
2. If the `--list` count is still 397 and the times give the same cut points, keep `93:173:56:75`. If not, calculate new weights with the 4 steps of the Chore.
3. Set the weights in the `env:` of the step "Run the end-to-end tests" of the `e2e-shard` job.
4. Add a comment above the step. It says that the weights balance the test time of the shards. It gives the 4 steps that calculate them.
5. Add a test to `ci-shards.test.ts` that compares the count of weights with the count of shards.

## Decisions

**D1 · Is `PWTEST_SHARD_WEIGHTS` a new environment variable?** · Decides: Tech lead

[`security.md` › New infrastructure](../../.claude/rules/topics/security.md#new-infrastructure) asks for a row in `docs/infrastructure.md` for a new variable, and a Blocking tech-lead decision. The Chore does not name either. `docs/infrastructure.md` lists the test-only variables that KinScape code reads, such as `E2E_SPLIT` and `DESIGN_SHARD`. It does not list the ones that only a tool reads in one CI step, such as `NO_COLOR`, `SEED` and `JOB_TOTAL` of `ci.yml`.

- **A.** No. It is a Playwright setting of one CI step, like `NO_COLOR`. The `ci.yml` comment documents it. The build adds no row. Cost: none.
- **B.** Yes. The build adds a test-only row to `docs/infrastructure.md`. Cost: one row, and the infrastructure page then also lists a variable that no KinScape code reads.
- **Other:** your own.

Recommended: A, because the variable needs no service, secret or Vercel setting, and the step comment is the one place that a reader of the weights looks.

**D2 · What does the build do if the slowest shard misses 5m?** · Decides: Tech lead

The Chore asks for under 5m in 3 runs in a row. It does not say what follows a miss. The C1461 plan kept the count split after `3:3:3:2` missed its target. The estimate gives shard 1 about 4m35s (see Risks), and shard 1 took 4m48s in one cited run and 5m35s in the other.

- **A.** Calculate the weights again, once, from the shard logs of the failed branch run. Time 3 more runs. If the slowest shard still misses 5m, keep the weights only if each run beats the slowest shard of the newest `main` run. Write a "Big:" line with the 4 job times of each run. The PR stays a draft. Cost: up to 3 more CI runs.
- **B.** Drop the weights. Keep the count split, as C1461 did. Write a "Big:" line. Cost: shard 4 stays between 5m30s and 6m30s.
- **Other:** your own.

Recommended: A, because the weights come from test times and one more cut from fresh logs fixes most of the error of an estimate. B is cheaper, but it keeps the slow shard 4.

## Alternatives considered

- Move slow tests between spec files, or rename files to change their order: the Chore forbids a change to a test in `e2e/`.
- A fifth shard: the Chore keeps 4 shards.
- The weights `3:3:3:2` of C1461: they did not come from test times, and they gave no clear gain.

## Files that change

| File                                  | Origin  | New / changed | What                                                                                              |
| ------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`            | planned | changed       | `PWTEST_SHARD_WEIGHTS` in the `env:` of "Run the end-to-end tests", and a comment. Hand-back path |
| `scripts/__tests__/ci-shards.test.ts` | planned | changed       | The count of e2e weights equals `shards('e2e-shard')`                                             |

## Order of work

1. The tech lead builds both rows in one local session (`build-local`). A CI build of the test row alone pushes a test that fails until `ci.yml` has the weights.
2. Write the test. Run it, and see it fail because the step has no weights.
3. Time the tests from the newest `main` run. Set the weights and the comment in `ci.yml`.
4. Run the test again, and the checks of `build-local`.
5. Mark the PR ready, so that the `e2e-shard` jobs run. Time 3 runs in a row. Put the 4 job times of each run in the PR body.

## Risks

- **Small margin.** A straight line through the shard times of run 50660919015 gives about 97 s of setup and 0.32 s of job time per second of test time. Shard 1, with an estimate of 560 s, then takes about 4m35s. One slow runner can pass 5m. D2 covers a miss.
- **The suite grows.** Playwright scales each weight by the new count ÷ 397, so the cut points move a little with each new test. Each test still runs once. The step comment says how to calculate the weights again.
- **An upgrade drops the variable.** Playwright then splits by count again, and each test still runs. The test of this plan still passes, because it reads only `ci.yml`.

## Proof

| Acceptance check                                     | Proven by                                                                                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| The slowest `e2e-shard` job takes under 5m, 3 runs   | The PR body: a table of the 4 job times of each of 3 runs in a row, from `gh pr checks`                                                         |
| Each `chromium` and `fixture` test runs once         | The sum of the 4 shard counts, without the `setup` and `fixture-setup` tests of each shard, equals the `--list` count without the 5 setup tests |
| `ci-shards.test.ts` fails on a count mismatch        | The new test. Its failing line before the `ci.yml` edit goes in the PR Evidence                                                                 |
| `npm test`, lint, typecheck, `format:check`, `words` | The output of each in the PR Evidence                                                                                                           |

## Out of scope

- `e2e-perf`, the `design-shard` jobs, the Playwright projects and the tests in `e2e/`.
- A check that the weights add up to the `--list` count. The Chore does not ask for it.

## Deviations
