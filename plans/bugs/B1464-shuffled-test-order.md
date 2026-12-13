# Plan: B1464: Four tests fail when the tests run in shuffled order

- **Spec:** #1464
- **Requirement IDs:** [NFR-09](../../docs/requirements.md#nfr-09) (the tag of the `db` test)
- **Status:** approved

## Approach

Each failing test reads state that another test in its file leaves. Give each test the steps that make that state itself. Change no code under test.

- **`db` › "refuses to open a database under the memory adapters".** `db()` in `server/db/database.mts` keeps one module-level `instance`. If "opens once from KINSCAPE_DATABASE_URL" runs first, `db()` returns that handle and does not throw. The test calls `vi.resetModules()` and then imports `@ks/server/db/database.mts` again. The new module has no `instance`, so `db()` reads the stubbed environment. `server/__tests__/adapters.test.ts` uses the same pattern.
- **`cli` › "changed lists everything with no published file, and only the index when it matches".** `cli(['changed'])` needs `project/checksums.json` in `dir`. Only the "checksums writes project/checksums.json" test writes it. The test calls `cli(['checksums'], root, dir)` as its first step. `checksums` skips the index, so no other `cli` test changes the result.
- **`cli` › "stamp reads icons the artifact already holds from --published"** (D1). The test copies the index in `dir` as the published file. Only after "stamp writes the index with who ran it and the icon records" does that index hold icon records. Run alone, the test fails with "project/assets/Icons/kse-baptism-christening.svg: no upload and no published record". The test first calls `stampWithUploads()`. Then it copies the index. The `cli` describe holds that helper. It writes `uploads.json` and runs `cli(['stamp', '--by', 'Test Person', '--uploads', uploads], root, dir)`. "stamp writes the index with who ran it and the icon records" calls the helper too, so the setup has one home (D3).
- **`people` layout › "renders its page for a signed-in Account"** (D2). `PeopleLayout` calls `requireSession().catch(…)`. The `requireSession` mock returns `undefined` until `setup()` sets a resolved value. Run alone, the test fails with "Cannot read properties of undefined (reading 'catch')". The test calls `await setup()` as its first step.

The change skips, deletes or loosens no test. Each assertion stays as it is.

## Decisions

**D1 · A third order-dependent test** · Decides: Tech lead

The issue names two tests and says "Change only the inputs or the steps of these two tests". On `main`, `cli` › "stamp reads icons the artifact already holds from --published" also depends on an earlier test. Run alone with `-t "reads icons the artifact"`, it fails. Seeds 20261213 and 1 run it after "stamp writes the index…", so the issue's run did not find it. #1466 runs the shuffle in CI with any seed, so a later seed can fail it.

- **A.** Also change the steps of the third test: stamp with uploads first, then copy the index. The issue's "two tests" becomes three, and _Files that change_ is the same two files. About five more lines in one test.
- **B.** Change only the two named tests. The three seeds pass. The third test fails on a later seed in the #1466 job, and a new Bug fixes it then.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · A fourth order-dependent test** · Decides: Tech lead

With seed 2, the full suite fails `app/people/__tests__/person-pages.test.tsx` › "the layout" › "renders its page for a signed-in Account". Run alone with `-t`, it fails the same way. Seeds 20261213 and 1 pass. The seed 2 check cannot pass until this test makes its own session.

- **A.** Leave the test. File a new Bug. The seed 2 check stays open.
- **B.** Also change the steps of this test: call `setup()` first. _Files that change_ gains one file. About one line.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D3 · One home for the stamp setup** · Decides: Tech lead

A review thread finds that the third test copies three lines of "stamp writes the index with who ran it and the icon records": the `uploads` path, the `uploadsFor` write and the `stamp` call. The helper changes the steps of that test, which the plan did not name.

- **A.** Accept the copy. Resolve the thread. No change to the unnamed test.
- **B.** Extract `stampWithUploads` in the `cli` describe. Both tests call it. _Files that change_ names the unnamed test. #1464 names a fifth test. About six lines.
- **Other:** your own.

**Answer: B** (@henetiriki)

## Files that change

| File                                              | New / changed | What                                                                                                                                                                                                         |
| ------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `server/db/__tests__/database.test.ts`            | changed       | "refuses to open a database under the memory adapters" resets the modules and imports `database.mts` again                                                                                                   |
| `scripts/__tests__/design-system-publish.test.ts` | changed       | "changed lists everything…" runs `checksums` first; "stamp reads icons the artifact already holds from --published" stamps with uploads first (D1); both stamp tests call one `stampWithUploads` helper (D3) |
| `app/people/__tests__/person-pages.test.tsx`      | changed       | "renders its page for a signed-in Account" calls `setup()` first (D2)                                                                                                                                        |

## Order of work

1. Show each failure and paste its line in Evidence:
   - the two named tests: their two files shuffled with seed 20261213;
   - the third test: `npm test -- --coverage.enabled=false scripts/__tests__/design-system-publish.test.ts -t "reads icons the artifact"`.
2. Change the `db` test. Run its file shuffled with seed 20261213.
3. Change the two `cli` tests. Run their file shuffled with seed 20261213. Run each of the two tests alone with `-t`.
4. Change the `people` layout test (D2). Run it alone with `-t`.
5. Run the full suite shuffled with seeds 20261213, 1 and 2: `npm test -- --coverage.enabled=false --sequence.shuffle.files --sequence.shuffle.tests --sequence.seed=<seed>`.
6. Run the checks of the build row in the [checks table](../../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- `vi.resetModules()` gives later tests in the file a new module registry. The other tests use the static import, so they keep the first module. The `db` describe's `afterEach` still clears the stubbed environment.
- A full shuffled run takes about four minutes. On `main`, seed 1 failed only the `changed` test.

## Proof

| Acceptance check                                                        | Proven by                                                              |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| The full suite passes shuffled with three seeds, one of them `20261213` | Order of work step 5, with seeds 20261213, 1 and 2; output in Evidence |
| The full suite still passes in the default order                        | `npm test` in the build, and CI's test shards                          |
| `npm test` stays at 100% coverage                                       | `npm test` thresholds in `vitest.config.mts`                           |
| Each test passes in any order (expected behaviour)                      | Order of work steps 2, 3 and 4                                         |

## Out of scope

- The shuffled CI job: #1466.
- `server/db/database.mts` and `scripts/design-system-publish.mts`: the code is correct; only the tests depend on order.
