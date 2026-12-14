# Plan: C1470: Pin the surviving mutants of server with tests

- **Spec:** #1470
- **Requirement IDs:** None: test tooling. Each new test carries the tag of its neighbours in the file, such as `// NFR-03`.
- **Status:** draft

## Approach

Add tests that kill the surviving mutants of `server/**`. Change no source file and no existing assertion. Each new test is a new `it` block in an existing test file.

The work has three phases:

1. **Baseline.** Run `KINSCAPE_MUTATE='server/**' npm run mutate -- --reporters json,clear-text --disableBail` on `main`, before the new tests. Record its score and its survivors. This score is the bar of the rerun (Chore D1).
2. **Kill.** For each file with a survivor, add tests. Start with the files that the Chore names. After each file, run Stryker on that file only (`npm run mutate -- --mutate <file> --reporters clear-text --disableBail`). See each survivor killed, or write its reason under `## Equivalent mutants` (D3).
3. **Rerun.** Run the command of phase 1 again. Its score must be higher than the score of phase 1.

**Where a test goes.** A store behaviour goes in the contract file, so that it runs on the memory adapter and on the database adapter (PGlite, and Postgres in CI):

- `server/trees/__tests__/contract.ts` (`runTreeStoreContract`): the survivors of `memory-store.mts` and `database-store.mts`.
- `server/auth/__tests__/throttle-contract.ts` (`runThrottleContract`): the survivors of `memory-throttle.mts` and `throttle.mts`.
- `server/auth/__tests__/session-contract.ts` (`runSessionContract`) or `sessions.test.ts`: the survivors of `sessions.mts`.

A survivor in one adapter file only gets a contract test too. The test then proves that the other adapter acts the same.

**`fixtures.mts`.** The Constraints let its survivors stay. Before a reason, read the `coveredBy` of each survivor in `reports/mutation/mutation.json`. If a test covers it, kill it. If no test covers it, record it as a Stryker artifact.

**What the plan run measured on `main`.** A CI runner ran these:

- A dry run of `server/**`: 2,034 mutants in 25 files. The first test run took 2 minutes 44 seconds.
- A full run of `sessions.mts`, `memory-throttle.mts` and `throttle.mts`: 135 mutants in 16 minutes 23 seconds. Score 87.90%, with 15 survivors. At this rate, one run of all of `server/**` takes about 4 hours.

**The known survivors of the three auth files.** 10 survivors are test gaps:

| File:line                | Mutant                                     | Kill it with                                                                       |
| ------------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| `memory-throttle.mts:14` | `remove` ignores the email key             | Two emails fail at the same time. Forget one. The other still counts               |
| `memory-throttle.mts:17` | `if (true)` before `splice`                | Forget a failure that no row holds. The other rows stay                            |
| `memory-throttle.mts:22` | `>=` to `>` in `removeBefore`              | A failure exactly 30 minutes old stays after `removeBefore`                        |
| `memory-throttle.mts:25` | no sort in `since`                         | Add failures out of time order. `since` gives them in time order                   |
| `memory-throttle.mts:28` | `-` to `+` in the sort                     | The same test as line 25                                                           |
| `memory-throttle.mts:26` | `since` ignores its date                   | A failure before the date is not in the result                                     |
| `throttle.mts:12`        | `toLowerCase` to `toUpperCase`             | `emailKey(' A@Example.test ')` equals the SHA-256 hex of `a@example.test`          |
| `throttle.mts:31`        | `< WINDOW` to `<= WINDOW`                  | Five failures with exactly 15 minutes from the first to the fifth: `mayTry` allows |
| `sessions.mts:47`        | a malformed token reaches `store.find`     | `resumeSession` with a malformed token makes no `find` call                        |
| `sessions.mts:91`        | `endSession` removes for a malformed token | `endSession` with a malformed token makes no `remove` call                         |

The tests of `sessions.mts:47` and `91` count the calls on a store from `memorySessions()`. They wrap its `find` and `remove` with `vi.fn`, and use no hand-rolled store.

5 survivors are likely equivalent. The build confirms each one before it records the reason:

- `memory-throttle.mts:5`: a start row `"Stryker was here"` has no `emailKey` or `failedAt`, so no method returns it.
- `sessions.mts:78`: `resumeSession` refuses `undefined`, because `TOKEN_FORMAT` does not match `"undefined"`.
- `sessions.mts:84`: an empty `catch` also returns `undefined`.
- `sessions.mts:114`: `endedSessionCookie` replaces the value with `''`.
- `throttle.mts:27`: the extra loop steps read `undefined`, and each comparison with `NaN` is false.

## Decisions

The Chore holds D1 (answered: B).

**D2 · Who builds the Chore** · Decides: Tech lead

Phases 1 and 3 each run all of `server/**`: about 4 hours on a CI runner. `Run Claude Code` in `.github/workflows/claude-run.yml` stops at 45 minutes. The CI sandbox also denies the `VAR=` prefix of `KINSCAPE_MUTATE`. #1469 D2 and #1468 D1 decided the same question for their scopes.

- **A.** The tech lead builds the whole Chore in a local session (`build-local`). The CI build writes no test and adds `hand-back`. Cost: one local session with two runs of about 4 hours.
- **B.** The CI build writes the 10 tests of the table above, and adds `hand-back`. A local session runs phases 1 and 3, and kills the other survivors. Cost: two sessions. The local baseline must run on `origin/main`, before the CI tests.
- **C.** Split the Chore into one Chore for each `server/` folder. Cost: one plan and one PR for each folder. The two store files of `trees` hold 1,818 lines, so a run of that folder alone can still pass 45 minutes.
- **Other:** your own.

Recommended: A, because one session then owns the baseline, the tests and the rerun, as in #1469. B saves the tech lead the 10 auth tests, but it splits the work between two sessions.

**D3 · Where the reason for an equivalent mutant goes** · Decides: Tech lead

The Chore asks for one line in the plan for each equivalent mutant. The plan budget is 1,500 words. The old run had 183 survivors, and `fixtures.mts` held 95 of them.

- **A.** Write one line for each kind of reason, under a new `## Equivalent mutants` section. The line names each mutant of that kind as `file:line` and its mutator, as #1467 and #1469 did. Cost: none.
- **B.** Write one line for each mutant. Cost: the plan can pass its budget, and the [too-big rule](../../.claude/rules/topics/scope.md#too-big) then stops the build.
- **Other:** your own.

Recommended: A, because it keeps the plan in its budget and names each mutant.

**D4 · The size of the diff** · Decides: Tech lead

`CAP` in `scripts/pr-checks.mts` is 660 changed lines, and test files count. Tests for up to 183 survivors can pass the cap.

- **A.** Accept the size. A collaborator adds `size: accepted` if the diff passes the cap.
- **B.** Split the Chore, as D2 C does.
- **Other:** your own.

Recommended: A, because each test is small and the Chore has one purpose.

## Alternatives considered

- A `// Stryker disable` comment on an equivalent mutant. The Chore forbids a change to a source file.
- Tests only on the memory adapter. The Chore asks for a behaviour test on the database adapter too.

## Files that change

| File                                         | New / changed | What                                                        |
| -------------------------------------------- | ------------- | ----------------------------------------------------------- |
| `server/auth/__tests__/throttle-contract.ts` | Changed       | The 8 throttle tests of the table                           |
| `server/auth/__tests__/session-contract.ts`  | Changed       | The 2 call-count tests of `sessions.mts`                    |
| `server/trees/__tests__/contract.ts`         | Changed       | Tests of the survivors of both tree stores                  |
| `server/**/__tests__/*.test.ts`              | Changed       | Tests of the survivors of each other file                   |
| `plans/chores/C1470-pin-server-mutants.md`   | Changed       | Status, `## Equivalent mutants`, the two scores, deviations |

## Order of work

1. Run phase 1 on `main`. Paste the score table in the PR Evidence. Keep `reports/mutation/` out of the commit: `.gitignore` ignores it.
2. For each file with a survivor, start with the files that the Chore names:
   1. Add the tests. Run the test file, and see it pass.
   2. Run Stryker on the file. Paste its survivor count in the PR Evidence.
   3. Write each survivor that stays under `## Equivalent mutants`, with its reason.
3. Run `npm test`, and see 100% coverage.
4. Run phase 1 again. Paste the score table in the PR Evidence.
5. Run the checks of the `build-local` row of `.claude/rules/topics/tests.md`.

## Risks

- A Stryker worker can crash on a mutant. In the plan run, the mutant `''` for `'base64url'` in `sessions.mts:22` stopped a worker with `SIGTRAP`. Stryker restarts the worker. Compare the counts of the two runs, and name a crash in the PR Evidence.
- A test of a store on the database adapter can depend on the test order. CI shuffles the unit tests (#1466). Give each new test its own `fresh()` database or `setup()`.
- Static mutants in `fixtures.mts` run the whole suite for each mutant. A narrowed run of `fixtures.mts` alone takes long. Read `coveredBy` from the phase 1 report, not from a new run.

## Proof

| Acceptance check                                                | Proven by                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| Each survivor of the baseline run is killed, or has a reason    | The Stryker run of each file (step 2), and `## Equivalent mutants` |
| The rerun score of `server/**` is higher than the baseline (D1) | The score tables of steps 1 and 4, in the PR Evidence              |
| `npm test` stays at 100% coverage                               | `npm test` (step 3)                                                |
| No source file and no existing assertion changes                | The PR diff holds only new `it` blocks and this plan               |

## Out of scope

- The 4 `SERVER_ONLY` entry points: `stryker.config.mjs` does not mutate them (#1465).
- The `ArrowFunction` mutants: `stryker.config.mjs` excludes them in every scope (#1465).
- The nightly mutation run (#1472).

## Deviations
