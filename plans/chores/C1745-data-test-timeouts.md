# Plan: C1745: Remove the CI timeouts of three data-loading unit tests

- **Spec:** #1745
- **Requirement IDs:** [MAP-06](../../docs/requirements.md#map-06), [MAP-07](../../docs/requirements.md#map-07), [BND-03](../../docs/requirements.md#bnd-03)
- **Status:** draft

## Approach

Only test files change. No code under `lib/`, `server/`, `features/` or `scripts/` changes, so the validator stays as it is.

**"passes the shipped data files".** #1742 deleted this test on `main` (`ec59d8e`). The plan has no row for it, as the Chore says.

**"keeps a country name out of the label features".** Delete the test from `lib/domain/map/__tests__/features.test.ts`. `app/__tests__/polities-route.test.ts` › "holds the names, parents and types of the data, and no label of the country" asserts the same on the route body (lines 181 to 186). That test has the tag `// MAP-07, BND-03`. Add `MAP-06` to its tag, so the label check keeps its requirement tag. `features.mts` has no code for a country: the country gets no label because `south-africa` has no Boundary version.

**`useChain` tests.** In `features/map/components/__tests__/useChain.test.tsx`, add `const APP_FILE = boundaryFile(APP, []);` after `const APP = loadAppData();`. `appChain` passes `APP_FILE` to `onData`. The five tests that call `appChain` then share one file. Vitest builds a module-level constant when it collects the file, and no test limit applies there. `lookupOf` reads the file and changes none of it, so the tests share it safely, also in the shuffled job.

**The `20_000` limit.** `features.test.ts` › "gives chainOn the rows of the data on the file of `loadAppData()`" calls `lookupFrom(loadAppData())`. `lookupFrom` is `lookupOf(boundaryFile(input, []))`. The deleted test did only `boundaryFile(loadAppData(), [])`, and the Chore gives it 4.2 s on `main` and 5.4 s on a PR. So this test does more work than a test that already passes the 5 s default limit. The test still needs its limit. D1 holds the choice.

**Timing.** CI runs only `words` on a draft, so the PR must be ready for the timed runs. A timed set is one push and two reruns of the whole CI run (`gh run rerun <id>`). For each run, the build reads the time of each `test-shard` job and the time of the three files from the shard logs.

## Decisions

**D1 · The limit of the `loadAppData()` chain test** · Decides: Tech lead

The test does the work of the deleted test and `lookupOf`, so it takes more than 5 s on a loaded shard.

- **A.** Keep `20_000`. One file does not change.
- **B.** Move `loadAppData()` and the lookup to module level in `features.test.ts`, and remove `20_000`. Each run of the file pays the cost when Vitest collects the file, also when no test reads the data.
- **Other:** your own.

Recommended: A, because the limit names the real cost of the test, and a module-level build in this file only moves that cost out of the limit. No other test of the file shares the data.

## Alternatives considered

- Raise the 5 s default limit of the `useChain` tests: the Chore forbids a raised timeout.
- Build the file in a `beforeAll` hook: the hook has its own 10 s limit, so a loaded shard can still fail it.

## Files that change

| File                                                  | Origin  | New / changed | What                                                                                                       |
| ----------------------------------------------------- | ------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `lib/domain/map/__tests__/features.test.ts`           | planned | changed       | Failing-tests rule: delete "keeps a country name out of the label features". Keep `20_000` (D1 A)          |
| `features/map/components/__tests__/useChain.test.tsx` | planned | changed       | Failing-tests rule: one module-level `APP_FILE`, which `appChain` passes to `onData`. No assertion changes |
| `app/__tests__/polities-route.test.ts`                | planned | changed       | The tag of "holds the names, parents and types of the data, and no label of the country" adds `MAP-06`     |

## Order of work

1. Change `useChain.test.tsx`. Run it, and see each test pass.
2. Delete the test of `features.test.ts`. Add the tag in `polities-route.test.ts`.
3. Run `npm test` once. Check 100% coverage. Run the other checks of a CI build.
4. Mark the PR ready. Time three runs in a row, as _Timing_ says. Put a table of the times in the PR body.

## Risks

- **A slow `lookupOf` render.** Each `appChain` test still runs `lookupOf` and a render on the full data. If a timed run shows a `useChain` test near 5 s, the build writes a "Big:" line with the times. It raises no limit.
- **A slow `features.test.ts` chain test.** With D1 A, a run above 20 s fails. The Chore's table gives the shared work 5.4 s at most, so the margin is about 3 times.

## Proof

| Acceptance check                                                    | Proven by                                                                                                |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| No test of these files fails on a timeout in three CI runs in a row | The PR body: the `test-shard` job times and the test times of the three files in one push and two reruns |
| `npm test` keeps 100% coverage                                      | The `npm test` output in the PR Evidence, and the `test` gate                                            |
| No timeout is raised                                                | The diff: no limit changes, and `20_000` stays (D1 A)                                                    |
| The shipped data check still runs                                   | The `boundaries` job of `ci.yml` runs `npm run validate:boundaries`                                      |
| The country label check still runs                                  | `polities-route.test.ts` › "holds the names, parents and types of the data, and no label of the country" |

## Out of scope

- `scripts/validate-boundaries.mts` and the cost of `checkOverlaps` (#1744).
- The shard count and the Vitest limits in `vitest.config.mts`.
