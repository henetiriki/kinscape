# Plan: C1466: Run the unit tests in shuffled order in CI

- **Spec:** #1466
- **Requirement IDs:** none
- **Status:** approved

## Approach

Add one job, `test-shuffle`, to `.github/workflows/ci.yml`. It runs the whole Vitest suite once, in a shuffled order, with no coverage. The `test-shard` jobs and the required `test` check stay as they are, in the default order.

- **Steps.** The job has the same checkout, `setup-node` and `npm ci` steps as `test-shard`, with the same SHA pins. Then one run step:

  ```
  npm test -- --coverage.enabled=false --sequence.shuffle.files --sequence.shuffle.tests --sequence.seed=$SEED
  ```

  with `SEED: ${{ github.run_id }}` (D1) and `NO_COLOR: '1'` in `env:`. #1464 ran the suite with the same flags.

- **Seed in the log.** Vitest 5.1.2 prints `Running tests with seed "<seed>"` in its banner when a shuffle is on (`node_modules/vitest/dist/chunks/index.6pLw0FLK.js:8667`). The job adds no echo step.
- **Repeat locally.** A comment above the job gives the command with `<seed>` in place of `$SEED`. Vitest sorts the files by project name and path before the shuffle (`compareSpecifications`), so the same seed gives the same order on each machine.
- **No Postgres.** The job does not run `scripts/ci-postgres.sh`. Without `KINSCAPE_TEST_DATABASE_URL`, `vitest.config.mts` makes no `database-postgres` project. The job then runs the same projects and files as a local `npm test`, so a local run with the seed gives the CI order. The PGlite project still runs each database test.
- **Gate and trigger.** The job has the draft gate of the other jobs: `if: ${{ !github.event.pull_request.draft }}`. It runs on each ready PR and each push to `main`. It has no `needs:` and no `strategy:`.
- **Permissions.** The job sets no `permissions:`, so it keeps the workflow's `contents: read`. Checkout needs only that.
- **Required check.** D3 decides. Under the recommended option, `scripts/github/ruleset-main.json` does not change.
- **Workflow README.** `.github/workflows/README.md` lists the jobs of each workflow. `npm run workflows:diagram` writes it again, and `workflows-diagram.test.ts` fails until it matches.

## Decisions

**D1 · Which seed the job uses** · Decides: Tech lead

The issue says "with a seed", but does not say which seed. No related issue holds a value.

- **A.** `github.run_id`. Each push gets a new order. A rerun of a failed job keeps the order, so a rerun cannot turn a real failure green. The log and the run URL both show the seed.
- **B.** No `--sequence.seed`. Vitest takes `Date.now()` and prints it. Each run and each rerun gets a new order, so a rerun can hide a failure.
- **C.** One fixed seed, such as `20261213`. Each run gets the same order for the same files. A dependence that this seed does not expose stays hidden, and a failure appears only when a new test changes the order.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · A new job or the `test-shard` jobs** · Decides: Tech lead

The issue leaves this to the plan.

- **A.** A new `test-shuffle` job, as _Approach_ says. It adds one runner for about four minutes per run, in parallel with the other jobs. CI still runs the default order in `test-shard`.
- **B.** Add the flags to the `test-shard` run step. It adds no runner. CI then never runs the default order, and a shuffle failure fails the required `test` check. The shards also run the `database-postgres` project and a `--shard` split, so a local run with the seed does not give the CI order.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Whether `test-shuffle` is a required check** · Decides: Tech lead

The issue leaves this to the plan.

- **A.** Not required. A red job shows on the PR and on `main`, and the build and review runs see it. A merge can still go through with it red.
- **B.** Required. Add `{ "context": "test-shuffle", "integration_id": 15368 }` to `scripts/github/ruleset-main.json`. The tech lead then runs `scripts/setup-github.sh`, which needs an admin token. If D1 is A, a new seed can expose an older dependence on a PR that did not add it, and that PR cannot merge until a fix lands.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                      | New / changed | What                                                                                                                                                                          |
| ----------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`                | changed       | Hand-back path, built in a local session. New `test-shuffle` job, with a comment that gives the local repeat command                                                          |
| `.github/workflows/README.md`             | changed       | Hand-back path, built in a local session. `npm run workflows:diagram` adds `test-shuffle` to the CI row                                                                       |
| `scripts/__tests__/ci-shards.test.ts`     | changed       | New test in "the test jobs of ci.yml": the run step and `env:` of `test-shuffle`, the draft gate of `image`, no `strategy`, no `needs`, no `permissions` and no Postgres step |
| `plans/chores/C1466-shuffled-test-job.md` | changed       | Evidence of the three done checks, and deviations                                                                                                                             |

## Order of work

1. CI build: add the `test-shuffle` test to `ci-shards.test.ts`. Run it. See it fail because the job is missing. Paste the failing line under Evidence. Push.
2. Local session: add the job to `ci.yml`. Run `npm run workflows:diagram`. Run `ci-shards.test.ts` and `workflows-diagram.test.ts`. See them pass.
3. Local session: run the job's command once with a seed. See it pass and print the seed.
4. Local session: run the checks of [Commands](../../AGENTS.md#commands) but `npm run e2e`. Push, and mark the PR ready so that CI runs.
5. Record the PR run: the `test-shuffle` job, its seed line and its time.
6. Scratch check: branch `scratch/C1466-order-dependence` from the Chore branch. Add one test file with five tests that each add one to a shared counter and expect their own position. A shuffle passes all five only with a chance of 1 in 120. Open a ready PR to `main`, so that CI runs. Record the failed `test-shuffle` run and its seed. Close the PR and delete the branch.
7. After the merge, record the first `test-shuffle` run on `main`.

## Evidence

Failing test before the job exists (order of work, step 1):

```
AssertionError: expected undefined to be 'npm test -- --coverage.enabled=false …' // Object.is equality
 ❯ scripts/__tests__/ci-shards.test.ts:149:23
```

After the job exists (order of work, steps 2 and 3): `ci-shards.test.ts` and `workflows-diagram.test.ts` pass. The job command with seed `26121301` passes locally in 62 s: 358 files, 8617 tests, and the banner line `Running tests with seed "26121301"`.

PR run (step 5): [`test-shuffle`](https://github.com/henetiriki/kinscape/actions/runs/49156808882/job/151216270745) passed in 2 min 38 s. Its log has `Running tests with seed "49156808882"`: 358 files, 8618 tests, 139 s.

Scratch run (step 6): PR #1495 added `scripts/__tests__/scratch-order.test.ts`. [`test-shuffle`](https://github.com/henetiriki/kinscape/actions/runs/49158088451/job/151220243006) failed with seed `49158088451`: 4 of 5 scratch tests failed, and the other jobs passed. I closed the PR and deleted the branch.

Step 7 stays open until the merge.

## Risks

- A seed can expose an older order dependence that #1464 did not find. The seed in the log lets a Bug name the order. D3 decides whether that blocks a merge.
- The job can take longer than the other jobs and make the CI run slower. #1464 recorded about four minutes for a full shuffled run, on a local machine. The PR run shows the CI time.
- The order of the tests in a file repeats for a seed. Which files run at the same time depends on the worker count, so a dependence across files can need the CI worker count to repeat. Each file runs in its own worker, so such a dependence is unlikely.

## Proof

| Acceptance check                                                   | Proven by                                                                    |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| A PR run shows the shuffle job and its seed in the log             | The PR's CI run: the job and its `Running tests with seed` line, in Evidence |
| The job passes on `main`                                           | The PR run on the merge commit, and the first run on `main` after the merge  |
| A scratch branch with an order-dependent test fails the job        | Order of work step 6: the failed run and its seed, in Evidence               |
| Pinned actions, fewest `permissions:`, the app on a required check | `ci-shards.test.ts`; the diff; D3                                            |

## Out of scope

- A shuffled run of the `database-postgres` project or of the e2e tests.
- A change to `test-shard`, `test` or the coverage job.
