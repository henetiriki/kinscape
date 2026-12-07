# Plan: C1398: Shard the CI design job into 2 shards

- **Spec:** #1398
- **Requirement IDs:** [NFR-05](../../docs/requirements.md#nfr-05), [NFR-06](../../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The required check `design` becomes a gate job over 2 shard jobs, as `e2e` and `test` did in #1381.

**The split (D1).** A shard gets the screens of `design/screens.json` whose index, modulo the total, is the shard number minus 1. Neighbours in `screens.json` share a route and a state, so this order gives each shard a mix. With today's 56 screens, each shard gets 28. Shard 1 runs 28 design tests and 48 large-text tests. Shard 2 runs 28 and 44.

The two large-text tests that open no screen run on shard 1 only. Each shard also runs the 5 `setup` tests, because Playwright does not shard a dependency project.

If D1 is A, the split works like this:

- `lib/design/check.mts` gets two pure helpers. `shardFor(value)` parses `DESIGN_SHARD` (`<n>/<total>`). With no value, it gives shard 1 of 1. A bad value throws, as an unknown `DESIGN_SCREENS` name does.
- `inShard(items, shard)` keeps each item whose index fits the shard.
- `wantedScreens` in `e2e/design-open.ts` applies `DESIGN_SCREENS` first, then `inShard`.
- `e2e/large-text.spec.ts` defines its two screen-free tests only on shard 1, so shard 2 does not list them.

`npm run design:check` and `scripts/ci-container.sh design:check` set no `DESIGN_SHARD`, so they run every screen.

**ci.yml.** The `design` job becomes two jobs:

- `design-shard`: `needs: image`, the draft `if:` of `image`, `strategy.fail-fast: false` and `matrix.shard: [1, 2]`. It keeps today's container and steps.
  - "Check that the HTML snapshots match the canvas" gets `if: ${{ strategy.job-index == 1 }}`.
  - "Run the design check" runs `DESIGN_SHARD=$((JOB_INDEX + 1))/$JOB_TOTAL npm run design:check`, with `JOB_INDEX` and `JOB_TOTAL` from `strategy` through `env:`.
  - The results upload is `design-part-${{ strategy.job-index }}`, with `overwrite: true`. A rerun of a failed shard then replaces its half (#1381 _Deviations_).
  - The failure upload is `design-failures-${{ strategy.job-index }}`, with today's paths.
  - "Restore the Next.js build cache" does not change. It only restores.
- `design`: `needs: design-shard`, `if: ${{ !cancelled() && !github.event.pull_request.draft }}` and `permissions: {}`. It has no checkout. Its steps:
  1. Download `design-part-*` with `merge-multiple: true` into `test-results/design`. Each screen has its own folder, so the halves do not clash.
  2. Upload that folder as `design-check`, with `overwrite: true`.
  3. Fail unless `needs.design-shard.result` is `success`.

  Steps 1 and 2 run with `if: ${{ !cancelled() }}`, so a failed shard still gives the artifact. The halves stay, so a rerun of one shard merges again with the other half.

Each shard writes its own design table to its step summary (`e2e/design-reporter.ts`).

## Decisions

**D1 · How a shard picks its screens** · Decides: Tech lead

Playwright's `--shard` cuts by test count in file order, so it puts all 56 `design-check` tests in shard 1. The shards must split the screens instead. The two large-text tests that open no screen must also run once. How does a shard get its screens?

- **A.** A new test-only variable `DESIGN_SHARD=<n>/<total>`, as _Approach_ says. Two helpers in `lib/design/check.mts` with Vitest tests, a change to `wantedScreens` and `large-text.spec.ts`, and a row in `docs/infrastructure.md`.
- **B.** No new variable. Each shard step builds `DESIGN_SCREENS` from `screens.json` with a `node` command in `ci.yml`. Shard 2 adds `--grep-invert` for the two screen-free tests. Only `ci.yml` and its tests change.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Playwright's `--shard=<n>/2`: it saves about 35 s ([#1398](https://github.com/henetiriki/kinscape/issues/1398) _Why_).
- Two shards by check (`design-check` on one, `large-text` on the other): the `design-check` shard takes about 2m08s of tests, which leaves the other shard idle for half that time.
- Contiguous halves of `screens.json`: today they balance too (47 and 45 large-text tests). A new block of desktop-only screens at the end then lands on one shard.
- `actions/upload-artifact/merge` with `delete-merged`: a rerun of one shard then loses the other half.

## Files that change

| File                                            | New / changed | What                                                                                                                                                       |
| ----------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`                      | Changed       | Hand-back. The jobs of _Approach_. The comments of `e2e-shard` and `gallery` that name the `design` job                                                    |
| `.github/workflows/README.md`                   | Changed       | Hand-back. `npm run workflows:diagram` output                                                                                                              |
| `lib/design/check.mts`                          | Changed       | If D1 is A: `shardFor` and `inShard`                                                                                                                       |
| `lib/design/types.ts`                           | Changed       | If D1 is A: the `Shard` type                                                                                                                               |
| `lib/design/__tests__/check.test.ts`            | Changed       | If D1 is A: the parse, the default, a bad value, and that 2 shards of 56 items hold each item once                                                         |
| `e2e/design-open.ts`                            | Changed       | If D1 is A: `wantedScreens` applies the shard                                                                                                              |
| `e2e/large-text.spec.ts`                        | Changed       | If D1 is A: the two screen-free tests run on shard 1 only                                                                                                  |
| `scripts/__tests__/ci-shards.test.ts`           | Changed       | The `design-shard` matrix, `fail-fast`, the shard command, the shard-2 canvas step, the part uploads, and the `design` gate with its merge and no checkout |
| `scripts/__tests__/playwright-failures.test.ts` | Changed       | Failing-tests rule: the failure artifact and the `design-check` upload move from `design` to `design-shard` and the gate                                   |
| `scripts/__tests__/ci-postgres.test.ts`         | Changed       | Failing-tests rule: the draft gates add `design-shard` and the `design` gate                                                                               |
| `scripts/__tests__/steps.ts`                    | Changed       | `runs` skips leading `NAME=value` words, so the shard step is found by `npm run design:check`                                                              |
| `playwright.config.ts`                          | Changed       | The comment that names the CI `design` job                                                                                                                 |
| `docs/infrastructure.md`                        | Changed       | The `KINSCAPE_MEMORY_ADAPTERS` and `E2E_SPLIT` rows name `design-shard`. If D1 is A, a `DESIGN_SHARD` row                                                  |
| `scripts/word-count.mts`                        | Changed       | Raises the `docs/infrastructure.md` word budget for the `DESIGN_SHARD` row                                                                                 |
| `scripts/__tests__/word-count.test.ts`          | Changed       | Failing-tests rule: the budget that the test expects                                                                                                       |
| `design/CANVAS.md`                              | Changed       | "The `design` job exports again" names shard 2 of `design-shard`                                                                                           |

If the `docs/infrastructure.md` row passes its word budget, `scripts/word-count.mts` and its test raise the budget.

## Order of work

1. CI build: if D1 is A, write the helper tests first and see them fail. Then add the helpers and change `wantedScreens` and `large-text.spec.ts`.
2. CI build: change the three `scripts/__tests__` files. Run them, and see them fail on the missing jobs.
3. CI build: change the comments and docs. Run `npm run design:check -- --list` with no shard, with `DESIGN_SHARD=1/2` and with `DESIGN_SHARD=2/2`. Record the counts. Push. Label the PR `hand-back`.
4. Tech lead, local session: change `ci.yml`. Run `npm run workflows:diagram`. Run the affected tests.
5. Push. Rerun the CI workflow until three runs in a row pass. Record the slowest `design-shard` time of each run in the PR.
6. On a throwaway branch and PR, push a commit that breaks one screen of shard 2. Link the red `design` run. Push a commit that changes one `design/source` snapshot. Link the second red `design` run.

## Risks

- Shard 2 holds the canvas step. Shard 1 holds two more tests. Run 47759923118 had about 1m52s outside the tests. Half of its 2m51s of tests gives about 3m20s, near the 3m30s limit. Step 5 records the times. A third shard is a scope change.
- `download-artifact` with `permissions: {}` reads the artifacts of its own run through the runner token. Step 5 proves it.
- A shard that fails before its upload leaves no part. The gate then uploads a half, or nothing, and still fails.

## Proof

| Acceptance check                                                                   | Proven by                                                                                                                       |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `design` passes, and fails when a shard or the canvas step fails                   | `ci-shards.test.ts`; the green runs of step 5; the two red runs of step 6                                                       |
| The two shards run each test of `npm run design:check`, each once                  | `check.test.ts` (if D1 is A); the `--list` counts of step 3: 76 and 72 tests plus 5 `setup` on each shard, 148 plus 5 with none |
| `npm run design:check` and `scripts/ci-container.sh design:check` run every screen | The no-shard `--list` of step 3; `ci-container.sh` passes no `DESIGN_SHARD`                                                     |
| One `design-check` artifact, with a folder for each screen                         | `ci-shards.test.ts`; the artifact list of a step 5 run holds one `design-check` with 56 folders                                 |
| Slowest `design-shard` job under 3m30s in 3 runs in a row                          | The times of step 5                                                                                                             |
| No design job runs on a draft PR                                                   | `ci-postgres.test.ts` draft gates                                                                                               |

## Out of scope

- The threshold in `design/screens.json` and the large-text widths.
- `scripts/github/ruleset-main.json`.
- The `gallery` job.

## Deviations

- `e2e/design-open.ts` also exports `runsScreenFree`, which `large-text.spec.ts` calls to define its two screen-free tests on shard 1 only.
- `scripts/word-count.mts` and its test raise the `docs/infrastructure.md` budget from 1180 to 1230 words, for the `DESIGN_SHARD` row.
- `runs` in `scripts/__tests__/steps.ts` skips leading `NAME=value` words, so it finds the shard step, which starts with `DESIGN_SHARD=`.
- The canvas step runs on shard 2, not shard 1. Shard 1 took 3m31s and 3m44s in two CI runs. Shard 2 has fewer tests. Issue #1398 still says shard 1.
- Step 3 counts: with no shard, `npm run design:check -- --list` gives 153 tests (148 plus 5 `setup`). The local session ran the shards: `DESIGN_SHARD=1/2` gives 76 tests (28 design, 48 large-text) and `2/2` gives 72 (28 and 44), each plus 5 `setup`.
