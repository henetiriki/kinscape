# Plan: B1688: e2e-perf fails on date-dock.spec.ts:81 since #1680

- **Spec:** #1688
- **Requirement IDs:** [NFR-01](../../docs/requirements.md#nfr-01)
- **Status:** draft

## Approach

**The cause.** The test passes its 30 s Playwright limit. No redraw entry is missing. The limit is the default test `timeout`: `ciLimits` in `scripts/playwright-failures.mts` sets only the 10 s `expect` limit and `workers`. The `e2e-perf` job logs show this:

- Run 51924410627 (last good): the test took 27.5 s.
- Runs 51946091932 and 51949562929 (`main`, `f1ebf06`): the `1910-05-21` and `1994-04-17` batches print their `redraw ms` lines. The `2006-02-19` batch starts at about 21 s, and the test stops at 30.1 s.
- On 51949562929 the stop is at `map-points.ts:438`, the `page.evaluate` after the wait.
- Each redraw is under 900 ms. The test makes 60 redraws, so it needs about 25 to 31 s on a CI runner.
- With the memory adapters (no Pins), the test passes locally in 22.8 s.

**The fix (D2 A).** The test calls `test.slow()` first, as `navigation.spec.ts:279` and `gallery-looks.spec.ts:398` do. Its limit becomes 90 s. A comment gives the reason: "60 redraws take up to 31 s on a CI runner, against a 30 s limit." The 60 steps, the 2500 ms cap and the one Polity request stay. No app code changes.

## Decisions

**D1 · "The other 6 perf tests" in Acceptance check 2** · Decides: PO

Acceptance check 2 says "the other 6 perf tests". `main` has 6 tests tagged `@perf`: `areas.spec.ts:111`, `date-dock.spec.ts:83` and `pins.spec.ts:697`, `:732`, `:799` and `:830`. So 5 others exist. The "6 passed" line of the job counts these 5 and the `setup` sign-in (`auth.setup.ts:25`). No related issue holds a value for this.

- **A.** Read the check as "the 5 other `@perf` tests and the `setup` sign-in". The build rewords the check. Cost: one line of the issue.
- **B.** Keep the words. Cost: none. The check then names a count that `main` does not have.
- **Other:** your own.

Recommended: A, because the check then names the tests that the job runs.

**D2 · The cause and the fix** · Decides: Tech lead

"What happened" says that the entry never arrives, and that the failure is a missing entry. The job logs show that the whole test passes its 30 s limit in the third batch (_Approach_). The logs do not confirm #1680 as the cause. The `redraw ms` sums are:

- the 1910 batch: 6.2 s good, 6.0 s failing;
- the 1994 batch: 6.4 s good, 8.2 s failing;
- the 2006 batch: 9.0 s good.

No related issue holds a value for this.

- **A.** Give the test `test.slow()` and a comment. Its limit becomes 90 s. Cost: two lines in `date-dock.spec.ts`. The 2500 ms cap stays the guard for each redraw.
- **B.** Split the test into three tests, one for each boundary date. Each test stays under 30 s. Cost: about 25 lines. Each test loads the page and opens the Click popup, so the job takes about 6 s more.
- **C.** Find and undo a slowdown in the app code of #1680. Cost: profiling runs on the seeded Postgres, which only CI has. The sums above show no clear slowdown, and the test stays at the edge of its limit.
- **Other:** your own.

Recommended: A, because the limit then fits 60 redraws, and one page load proves one Polity request across all three dates. B also works. It loses that single request check across the three dates.

## Alternatives considered

- A `timeout` on the `perf` project in `playwright.config.ts`. It also lifts the limit of the 5 other perf tests, which take 3 to 12 s.

## Files that change

| File                    | Origin  | New / changed | What                                                   |
| ----------------------- | ------- | ------------- | ------------------------------------------------------ |
| `e2e/date-dock.spec.ts` | planned | changed       | `test.slow()` and its reason in the NFR-01 test (D2 A) |

## Order of work

1. Add `test.slow()` and its comment at the start of the test at `date-dock.spec.ts:81`.
2. Run `npm run e2e:seeded -- e2e/auth.setup.ts e2e/date-dock.spec.ts --project=setup --project=perf --no-deps`.
3. Reword Acceptance check 2 of #1688 as D1 says.

## Risks

- 60 redraws at the 2500 ms cap take 150 s, which passes 90 s. The test then fails on its limit, not on the cap. Likelihood: low, because the slowest step on record is 900 ms. Fix cost: a `test.setTimeout` from the cap, about three lines.
- The memory adapters hold no Pins, so a local run proves little. The `e2e-perf` job on the ready PR is the proof.
- The extra time of the 1994 batch since #1680 stays unexplained (D2 C).

## Proof

| Acceptance check                                                       | Proven by                                        |
| ---------------------------------------------------------------------- | ------------------------------------------------ |
| Given `main`, `e2e-perf` passes, and `e2e/date-dock.spec.ts:81` passes | The `e2e-perf` job on the ready PR               |
| Given the fix, the other perf tests still pass (D1)                    | The same job: `areas.spec.ts` and `pins.spec.ts` |

## Out of scope

- The app code of #1680 (D2 C).
