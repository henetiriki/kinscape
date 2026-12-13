# Plan: C1461: make the CI e2e and design jobs faster and stable

- **Spec:** #1461
- **Requirement IDs:** none. `scripts/__tests__/ci-shards.test.ts` keeps its `// NFR-01` tag.
- **Status:** approved

## Approach

Change the matrix sizes, the canvas-step condition and the text that names a shard count or number. Then add a hydration wait to each e2e test that acts after a page load.

- **e2e.** Set the `e2e-shard` matrix to `[1, 2, 3, 4]`. The run step does not change: `--shard=$((JOB_INDEX + 1))/$JOB_TOTAL` takes the total from `strategy.job-total`.
- **design.** Set the `design-shard` matrix to `[1, 2, 3, 4]`: 3 shards missed 3m, so the design fallback applies. `DESIGN_SHARD` takes the total in the same way. The `inShard` split of `lib/design/check.mts` does not change.
- **Canvas step.** GitHub expressions have no arithmetic, so the condition names the index of the last shard: `${{ strategy.job-index == 3 }}`. The test derives the expected index from the matrix length. A later count change then fails the test until the condition changes too.
- **Why the last shard.** On `main`, `design/screens.json` has 78 screens. Shard 1 also defines the 2 large-text tests that open no screen (`runsScreenFree`). The `DESKTOP_ONLY` states open at one size only. With 4 shards, the shards hold 53, 51, 49 and 48 tests. So the last shard has the fewest tests.
- **Text.** Update each sentence that names a shard count, a shard number or a "half":
  - the comments of the `e2e-shard`, `design-shard` and `design` jobs;
  - `design/CANVAS.md`, which says "Shard 2 of the `design-shard` job exports again";
  - the comment in `e2e/large-text.spec.ts` that says "Shard 2 does not list them";
  - the test names in `ci-shards.test.ts`.
- **Timing.** CI runs only `words` on a draft, so the PR must be ready for the timed runs. A timed set is one push and 2 reruns of the whole CI run (`gh run rerun <id>`). Read each job time with `gh run view <id> --attempt <n> --json jobs`. Paste the slowest `e2e-shard` and `design-shard` time of each attempt under Evidence.
- **Related issues.** #1381 set 3 e2e shards, and #1398 set 2 design shards with the canvas step on shard 1. Both are closed. D3 records that this Chore replaces those values.
- **Fallbacks.** Follow the issue order:
  - If 4 count shards miss 3m30s, set `PWTEST_SHARD_WEIGHTS: '3:3:3:2'` on the e2e run step. Then time 3 runs again.
  - If 3 design shards miss 3m, set the matrix to 4 shards and the condition to `== 3`. Then time 3 runs again.
  - If a fallback also misses, D1 and D2 apply.
- **Hydration waits.** Before hydration, a click or key press has no handler, and hydration puts back the first render:
  - After a `page.goto` or `page.reload` that a click, fill, key press or tap follows, await `settled`.
  - `goTo` waits until `kinscapeMap` exists, then types the date. `settled` waits for each query, so a test that holds a load would wait forever.
  - A wait for `kinscapeMap`, `mark` or a poll of the map already proves hydration. Those sites stay as they are.
  - The keyboard-focus test checks the box border of a `search` field, as of a `text` field.

## Decisions

**D1 · What to do if a fallback also misses its target** · Decides: Tech lead

The issue gives one fallback for each job: the weights for e2e and a fourth shard for design. It does not say what happens if the fallback also misses 3m30s or 3m. #1381 (e2e under 5m) and #1398 (design under 3m30s) hold older targets and no further fallback. No option changes them.

- **A.** Keep the fastest setting that the timings show. Leave the PR a draft, with the timings under Evidence. The tech lead then files a follow-up Chore or relaxes the target in the issue. The build adds no more shards.
- **B.** Add one more shard to the job that misses. Then time 3 runs again. Repeat until the job meets its target. Each shard adds about 50 s of runner setup.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Which e2e setting to keep under D1** · Decides: Tech lead

The weights gave no clear gain over the count split. Keep 4 count shards and drop `PWTEST_SHARD_WEIGHTS`. The tech lead files a follow-up Chore for a split by test time.

**Answer: drop the weights** (@henetiriki). The PR stays ready, not a draft: CI runs about 50 s faster than before, so the tech lead merges it.

**D3 · The shard values of #1381 and #1398** · Decides: Tech lead

#1381 set 3 e2e shards. #1398 set 2 design shards and the canvas step on shard 1. This Chore sets 4 e2e shards, 4 design shards and the canvas step on the last shard.

- **A.** #1461 replaces both values. Edit neither issue, because both are closed.
- **B.** Edit #1381 and #1398 to name the new values.

**Answer: A** (@henetiriki)

## Files that change

| File                                   | New / changed | What                                                                                                                                                                                                                              |
| -------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`             | changed       | Hand-back path, built in a local session. `e2e-shard` and `design-shard` matrices to 4 shards. Canvas step `if:` to `strategy.job-index == 3`. Comments at the `e2e-shard`, `design-shard`, canvas-step, upload and `design` jobs |
| `scripts/__tests__/ci-shards.test.ts`  | changed       | Expect 4 e2e shards and 4 design shards. Expect the canvas step on index `shards('design-shard') - 1`. Rename "shard 2" and "half" in the test names                                                                              |
| `design/CANVAS.md`                     | changed       | "Shard 2 of the `design-shard` job" → "The last shard of the `design-shard` job"                                                                                                                                                  |
| `e2e/design.spec.ts`                   | changed       | The keyboard-focus test waits for `settled` before the first Tab. It checks the box border of a `search` field, as of a `text` field                                                                                              |
| `e2e/map-points.ts`                    | changed       | `goTo` waits for `kinscapeMap` before it types the Map date                                                                                                                                                                       |
| `e2e/session.ts`                       | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/account-menu.spec.ts`             | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/date-dock.spec.ts`                | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/dialog.spec.ts`                   | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/fixture-accounts.spec.ts`         | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/fixture-filters.spec.ts`          | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/fixture-people.spec.ts`           | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/fixture-pin-form.spec.ts`         | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/fixture-pins.spec.ts`             | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/map-click.spec.ts`                | changed       | Hydration waits (_Approach_). `atJohannesburg` drops a wait that `goTo` now makes                                                                                                                                                 |
| `e2e/map-zoom.spec.ts`                 | changed       | Hydration waits (_Approach_), with its own `settled`                                                                                                                                                                              |
| `e2e/navigation.spec.ts`               | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/person-form.spec.ts`              | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/pin-edit.spec.ts`                 | changed       | Hydration waits (_Approach_). The held-load test drops a wait that `goTo` now makes                                                                                                                                               |
| `e2e/pin-form.spec.ts`                 | changed       | Hydration waits (_Approach_). It drops its copy of `goTo`                                                                                                                                                                         |
| `e2e/pins.spec.ts`                     | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/relationships.spec.ts`            | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/smoke.spec.ts`                    | changed       | Hydration waits (_Approach_)                                                                                                                                                                                                      |
| `e2e/large-text.spec.ts`               | changed       | Comment only: "Shard 2 does not list them" → "The other shards do not list them"                                                                                                                                                  |
| `plans/chores/C1461-more-ci-shards.md` | changed       | Timings and deviations                                                                                                                                                                                                            |

## Order of work

1. CI build: change `ci-shards.test.ts`. Run it. See it fail on the shard counts. Paste the failing line under Evidence.
2. CI build: edit `design/CANVAS.md` and the `e2e/large-text.spec.ts` comment. Push.
3. Local session: edit `ci.yml`. Run `ci-shards.test.ts`. See it pass. Run the checks of [Commands](../../AGENTS.md#commands) but `npm run e2e`.
4. Time 3 runs, as _Approach_ says.
5. If a job misses its target, apply its fallback. Update the test. Then time 3 runs again.
6. If a fallback misses, follow D1 and D2.
7. Add the hydration waits. Push. Time 3 runs, as _Approach_ says.

## Risks

- One run can be slow for reasons outside the repo, such as a busy runner. The 3 timed runs reduce this risk.
- Each extra shard adds one runner with about 50 s of setup. A run then uses about 2 more runner minutes.
- `settled` waits for each query. A later test that holds a load and calls `settled` hangs until the test timeout. The timeout names `settled.ts`.

## Proof

| Acceptance check                                                              | Proven by                                                                                                                                 |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e` and `design` pass, and fail when one shard fails                        | The CI run of the PR; the gate tests of `ci-shards.test.ts` (unchanged)                                                                   |
| The e2e shards run each `chromium` and `fixture` test once; `e2e-perf` as now | The sum of the shard logs' test counts equals the `--list` count of `--project=chromium --project=fixture`; `ci-shards.test.ts` perf test |
| The design shards run each test once; one `design-check` artifact             | `check.test.ts` `inShard` tests (unchanged); the artifact holds 78 screen folders                                                         |
| Only the last design shard runs the canvas step                               | `ci-shards.test.ts`                                                                                                                       |
| Slowest `e2e-shard` under 3m30s, 3 runs in a row                              | Not met: the "Big:" line under _Deviations_                                                                                               |
| Slowest `design-shard` under 3m, 3 runs in a row                              | Job times of 3 attempts under Evidence                                                                                                    |
| Each action after a page load waits for hydration                             | The diff; a scan of `e2e/` for a load that an action follows with no wait                                                                 |
| `e2e` and `design` pass 3 runs in a row with no rerun                         | The 3 timed runs under Evidence                                                                                                           |
| A run with no shard runs every test                                           | `shardFor` test of `check.test.ts` (unchanged); no change to `package.json` or `scripts/ci-container.sh`                                  |

## Out of scope

- `test-shard`, `e2e-perf`, the Playwright projects and the `DESIGN_SHARD` split.
- The required checks and `scripts/github/ruleset-main.json`.
- `dev-pages.spec.mts`: Node runs it, so it cannot import `settled.ts`. A follow-up can move `settled` to a `.mts` file.

## Deviations

- Big: the slowest `e2e-shard` misses 3m30s. 4 count shards: 4m15s (run 49131698234). Weights `3:3:3:2`: 4m18s, 4m13s and 3m32s (run 49132387749, attempts 1 to 3). D1 and D2 keep 4 count shards.
- The design fallback applies: 4 shards, canvas step on index 3 (e0a1776f). 3 shards took 3m20s in run 49131698234. 4 shards took 2m44s, 2m52s and 2m56s.
- D2 drops the weights and their check in `ci-shards.test.ts`.
- At the tech lead's request, #1461 now covers the e2e waits. The keyboard-focus test of `e2e/design.spec.ts` pressed Tab before the loads ended. It failed when the search field loaded first, because a `search` field shows focus as a box border (run 49135063542).
- `goTo` of `e2e/map-points.ts` typed the Map date before hydration, so the date stayed on today. `fixture-filters.spec.ts:365` then saw 3 of 10 Pins (run 49136249027).
- `goTo` waits for `kinscapeMap`, not `settled`. With `settled`, `pin-edit.spec.ts:231` hung on its held load, and 3 `map-click` tests failed (run 49137137183). The old timing passed them.
