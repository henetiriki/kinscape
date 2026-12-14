# Plan: C1470: Pin the surviving mutants of server with tests

- **Spec:** #1470
- **Requirement IDs:** None: test tooling. Each new test carries the tag of its neighbours in the file, such as `// NFR-03`.
- **Status:** approved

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

The tests of `sessions.mts:47` and `91` count the calls on a store from `memorySessions()`. They wrap its `find` and `remove` with `vi.spyOn`, and use no hand-rolled store.

## Decisions

The Chore holds D1 (answered: B).

**D2 · Who builds the Chore** · Decides: Tech lead

Phases 1 and 3 each run all of `server/**`: about 4 hours on a CI runner. `Run Claude Code` in `.github/workflows/claude-run.yml` stops at 45 minutes. The CI sandbox also denies the `VAR=` prefix of `KINSCAPE_MUTATE`. #1469 D2 and #1468 D1 decided the same question for their scopes.

- **A.** The tech lead builds the whole Chore in a local session (`build-local`). The CI build writes no test and adds `hand-back`. Cost: one local session with two runs of about 4 hours.
- **B.** The CI build writes the 10 tests of the table above, and adds `hand-back`. A local session runs phases 1 and 3, and kills the other survivors. Cost: two sessions. The local baseline must run on `origin/main`, before the CI tests.
- **C.** Split the Chore into one Chore for each `server/` folder. Cost: one plan and one PR for each folder. The two store files of `trees` hold 1,818 lines, so a run of that folder alone can still pass 45 minutes.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Where the reason for an equivalent mutant goes** · Decides: Tech lead

The Chore asks for one line in the plan for each equivalent mutant. The plan budget is 1,500 words. The old run had 183 survivors, and `fixtures.mts` held 95 of them.

- **A.** Write one line for each kind of reason, under a new `## Equivalent mutants` section. The line names each mutant of that kind as `file:line` and its mutator, as #1467 and #1469 did. Cost: none.
- **B.** Write one line for each mutant. Cost: the plan can pass its budget, and the [too-big rule](../../.claude/rules/topics/scope.md#too-big) then stops the build.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · The size of the diff** · Decides: Tech lead

`CAP` in `scripts/pr-checks.mts` is 660 changed lines, and test files count. Tests for up to 183 survivors can pass the cap.

- **A.** Accept the size. A collaborator adds `size: accepted` if the diff passes the cap.
- **B.** Split the Chore, as D2 C does.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A `// Stryker disable` comment on an equivalent mutant. The Chore forbids a change to a source file.
- Tests only on the memory adapter. The Chore asks for a behaviour test on the database adapter too.

## Files that change

| File                                         | New / changed | What                                                        |
| -------------------------------------------- | ------------- | ----------------------------------------------------------- |
| `server/auth/__tests__/throttle-contract.ts` | Changed       | The 7 throttle tests                                        |
| `server/auth/__tests__/session-contract.ts`  | Changed       | The 4 boundary tests of `sessions.mts` and its stores       |
| `server/auth/__tests__/sessions.test.ts`     | Changed       | The call-count tests of `sessions.mts`                      |
| `server/auth/__tests__/sign-in.test.ts`      | Changed       | The tests of `supabase-sign-in.mts`                         |
| `server/auth/__tests__/fixtures.test.ts`     | Changed       | The tests of `fixtures.mts` and `synthetic.mts`             |
| `server/boundaries/__tests__/load.test.ts`   | Changed       | The tests of `load.mts`                                     |
| `server/db/__tests__/database.test.ts`       | Changed       | The test of `createPgDb`                                    |
| `server/db/__tests__/migrate.test.ts`        | Changed       | The test of the `cause` of a failed migration               |
| `server/trees/__tests__/contract.ts`         | Changed       | Tests of the survivors of both tree stores                  |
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

## Equivalent mutants

The score of `KINSCAPE_MUTATE='server/**' npm run mutate` over 1,816 valid mutants:

| Run                       | Score  | Killed | Timeout | Survived | Errors |
| ------------------------- | ------ | ------ | ------- | -------- | ------ |
| Phase 1, before the tests | 89.81% | 1,613  | 18      | 185      | 0      |
| Phase 3, after the tests  | 97.08% | 1,734  | 29      | 53       | 0      |

53 survivors stay. Each kind has its count, its places and its reason.

- **An undefined id or key that finds nothing** (15): `memory-store.mts` 225, 227, 245 (5), 246, 247, 289, 293, 294, 530, 572, 604. `Map.get(undefined)` and `Set.has(undefined)` find nothing, and `added` and `updated` refuse an undefined id.
- **A guard that a refusal makes the same** (8): `memory-store.mts` 607 (2). A refused Place gives a refused write with the same error. Also an optional chain on a value that exists whenever the code reaches it: 249, 343, 492, 511, 516, 614.
- **A state that no call reaches** (5): `memory-store.mts` 571 (2), because a read-only Tree holds no Place names. Also a default that no read returns: `memory-store.mts` 710 and 711, `memory-throttle.mts` 5.
- **A comparison that the other branch makes the same** (2): `memory-store.mts` 180, because equal values return earlier. `throttle.mts` 27, because the extra loop steps read `undefined` and `NaN` compares false.
- **A view that returns its row** (4): `repository.mts` 81, 86, 142 and 211. `view(viewer, undefined)` returns `undefined`.
- **A value that no reader uses** (2): `sessions.mts` 114, because `endedSessionCookie` sets the value to `''`. `database-store.mts` 428, because `Object.assign` replaces the default.
- **A later step that gives the same result** (5): `sessions.mts` 78 (2) and 84, because `TOKEN_FORMAT` refuses `"undefined"` and an empty `catch` returns `undefined`. `attempt.mts` 65 (2), because `result.ok` throws and the outer `catch` gives `unavailable`.
- **A column pair that stays consistent** (5): `database-store.mts` 67 (2), because a qualifier is null only with its date. Also 107 and 111, because a parent has no dates, and 113, because an update never changes the type.
- **`selectAll('')`** (2): `database-store.mts` 169 and 779 select the same columns.
- **A read that gives the same value** (3): `load.mts` 23 (a non-object gives the same error), 28 (`{}` has no `json`) and 32 (a Buffer parses as UTF-8).
- **A helper argument that is only compared with `'child'`** (2): `fixtures.mts` 172 and 173.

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

- A run of `server/**` took 32 to 38 minutes in a local session, not 4 hours. The build ran the whole scope after each batch of tests, in place of one run for each file.
- The sandbox denies the ESLint scan of `.claude/worktrees/`. `layers-config.test.ts` and `sonarjs-test-rules-config.test.ts` fail in the dry run for that reason. Both runs used an untracked config that skips those two files. It is not in the commit.
- The throttle contract holds 7 new tests, not 8: lines 25 and 28 of `memory-throttle.mts` share one test.
- The call-count tests of `sessions.mts` are in `sessions.test.ts`. `session-contract.ts` holds 4 boundary tests. The table of Files that change lists each edited test file, because `pr-checks` reads exact paths.
- The build cut the survivor table and the CI measurements of Approach to fit the word budget. The tests and the reasons are in the diff and in **Equivalent mutants**.
- Five worker crashes (`SIGTRAP`) happened in phase 3 and one in phase 1. Stryker restarted each worker, and no run ended with an error count.
