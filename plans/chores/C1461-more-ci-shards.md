# Plan: C1461: add one CI shard to the e2e and design jobs

- **Spec:** #1461
- **Requirement IDs:** none. `scripts/__tests__/ci-shards.test.ts` keeps its `// NFR-01` tag.
- **Status:** approved

## Approach

Change only the matrix sizes, the canvas-step condition and the text that names a shard count or number.

- **e2e.** Set the `e2e-shard` matrix to `[1, 2, 3, 4]`. The run step does not change: `--shard=$((JOB_INDEX + 1))/$JOB_TOTAL` takes the total from `strategy.job-total`.
- **design.** Set the `design-shard` matrix to `[1, 2, 3]`. `DESIGN_SHARD` takes the total in the same way. The `inShard` split of `lib/design/check.mts` does not change.
- **Canvas step.** GitHub expressions have no arithmetic, so the condition names the index of the last shard: `${{ strategy.job-index == 2 }}`. The test derives the expected index from the matrix length, so a later count change fails the test until the condition changes too.
- **Why the last shard.** On `main`, `design/screens.json` has 78 screens. With 3 shards, each shard gets 26 screens. Shard 1 also defines the 2 large-text tests that open no screen (`runsScreenFree`). The `DESKTOP_ONLY` states open at one size only. So the shards hold 68, 68 and 65 tests. With 4 shards, they hold 53, 51, 49 and 48. In both cases the last shard has the fewest tests.
- **Text.** Update each sentence that names a shard count, a shard number or a "half":
  - the comments of the `e2e-shard`, `design-shard` and `design` jobs;
  - `design/CANVAS.md`, which says "Shard 2 of the `design-shard` job exports again";
  - the comment in `e2e/large-text.spec.ts` that says "Shard 2 does not list them";
  - the test names in `ci-shards.test.ts`.
- **Timing.** CI runs only `words` on a draft, so the PR must be ready for the timed runs. A timed set is one push and 2 reruns of the whole CI run (`gh run rerun <id>`). Read each job time with `gh run view <id> --attempt <n> --json jobs`. Paste the slowest `e2e-shard` and `design-shard` time of each attempt under Evidence.
- **Related issues.** #1381 set 3 e2e shards, and #1398 set 2 design shards with the canvas step on shard 1. Both are closed. This Chore replaces those values, so the build edits neither issue.
- **Fallbacks.** Follow the issue order:
  - If 4 count shards miss 3m30s, set `PWTEST_SHARD_WEIGHTS: '3:3:3:2'` on the e2e run step, and time 3 runs again. The test then checks that the number of weights equals the shard count: Playwright 1.65.2 throws on a mismatch (`node_modules/playwright/lib/runner/index.js`).
  - If 3 design shards miss 3m, set the matrix to 4 shards and the condition to `== 3`. Then time 3 runs again.
  - If a fallback also misses, D1 applies.

## Decisions

**D1 · What to do if a fallback also misses its target** · Decides: Tech lead

The issue gives one fallback for each job: the weights for e2e and a fourth shard for design. It does not say what happens if the fallback also misses 3m30s or 3m. #1381 (e2e under 5m) and #1398 (design under 3m30s) hold older targets and no further fallback. No option changes them.

- **A.** Keep the fastest setting that the timings show. Leave the PR a draft, with the timings under Evidence. The tech lead then files a follow-up Chore or relaxes the target in the issue. The build adds no more shards.
- **B.** Add one more shard to the job that misses, and time 3 runs again, until the job meets its target. Each shard adds about 50 s of runner setup.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Which e2e setting to keep under D1** · Decides: Tech lead

The weights gave no clear gain over the count split. Keep 4 count shards and drop `PWTEST_SHARD_WEIGHTS`. The tech lead files a follow-up Chore for a split by test time.

**Answer: drop the weights** (@henetiriki). The PR stays ready, not a draft: CI runs about 50 s faster than before, so the tech lead merges it.

## Files that change

| File                                   | New / changed | What                                                                                                                                                                                                                                                                                                 |
| -------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`             | changed       | Hand-back path: the tech lead builds this row in a local session. `e2e-shard` matrix to 4 shards and `design-shard` matrix to 3. Canvas step `if:` to `strategy.job-index == 2`. Comments at the `e2e-shard`, `design-shard`, canvas-step, upload and `design` jobs. A fallback edits the same lines |
| `scripts/__tests__/ci-shards.test.ts`  | changed       | Expect 4 e2e shards and 3 design shards. Expect the canvas step on index `shards('design-shard') - 1`. Rename "shard 2" and "half" in the test names. A weights fallback adds a check that the weights count equals the shard count                                                                  |
| `design/CANVAS.md`                     | changed       | "Shard 2 of the `design-shard` job" → "The last shard of the `design-shard` job"                                                                                                                                                                                                                     |
| `e2e/large-text.spec.ts`               | changed       | Comment only: "Shard 2 does not list them" → "The other shards do not list them"                                                                                                                                                                                                                     |
| `plans/chores/C1461-more-ci-shards.md` | changed       | Timings and deviations                                                                                                                                                                                                                                                                               |

## Order of work

1. CI build: change `ci-shards.test.ts`. Run it, and see it fail on the shard counts. Paste the failing line under Evidence.
2. CI build: edit `design/CANVAS.md` and the `e2e/large-text.spec.ts` comment. Push. Leave the PR a draft with `hand-back` ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)).
3. Tech lead, local session: edit `ci.yml`. Run `ci-shards.test.ts` and see it pass. Run the checks of [Commands](../../AGENTS.md#commands) but `npm run e2e`.
4. Tech lead: mark the PR ready. Time 3 runs, as _Approach_ says.
5. If a job misses its target, apply its fallback, update the test, and time 3 runs again.
6. If a fallback misses, follow D1.

## Risks

- `PWTEST_SHARD_WEIGHTS` has no docs. A Playwright bump can drop it with no error, and the shards then split by count again. The weights check of the test catches only a count mismatch. The e2e timings of a later PR show a drop.
- One run can be slow for reasons outside the repo, such as a busy runner. The 3 timed runs reduce this risk.
- Each extra shard adds one runner with about 50 s of setup. A run then uses about 2 more runner minutes.

## Proof

| Acceptance check                                                              | Proven by                                                                                                                                 |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e` and `design` pass, and fail when one shard fails                        | The CI run of the PR; the gate tests of `ci-shards.test.ts` (unchanged)                                                                   |
| The e2e shards run each `chromium` and `fixture` test once; `e2e-perf` as now | The sum of the shard logs' test counts equals the `--list` count of `--project=chromium --project=fixture`; `ci-shards.test.ts` perf test |
| The design shards run each test once; one `design-check` artifact             | `check.test.ts` `inShard` tests (unchanged); the artifact holds 78 screen folders                                                         |
| Only the last design shard runs the canvas step                               | `ci-shards.test.ts`                                                                                                                       |
| Slowest `e2e-shard` under 3m30s, 3 runs in a row                              | Job times of 3 attempts under Evidence                                                                                                    |
| Slowest `design-shard` under 3m, 3 runs in a row                              | Job times of 3 attempts under Evidence                                                                                                    |
| A run with no shard runs every test                                           | `shardFor` test of `check.test.ts` (unchanged); no change to `package.json` or `scripts/ci-container.sh`                                  |

## Out of scope

- `test-shard`, `e2e-perf`, the Playwright projects and the `DESIGN_SHARD` split.
- The required checks and `scripts/github/ruleset-main.json`.

## Deviations

- Big: the slowest `e2e-shard` misses 3m30s. 4 count shards: 4m15s (run 49131698234). Weights `3:3:3:2`: 4m18s, 4m13s and 3m32s (run 49132387749, attempts 1 to 3). D1 and D2 keep 4 count shards.
- The design fallback applies: 4 shards, canvas step on index 3 (e0a1776f). 3 shards took 3m20s. 4 shards took 2m44s, 2m52s and 2m56s.
- D2 drops the weights and their check in `ci-shards.test.ts`.
