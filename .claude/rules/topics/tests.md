# Test rules

## Write tests

<a id="test-first"></a>**Test first.** In a build, before you write logic that a unit test covers, run the test. See it fail on the behaviour, not on an import error. Paste that failing line in the PR Evidence.

<a id="failing-tests"></a>**Failing tests.** If a test fails, read the error. Fix the code, not the test. If the plan changes the behaviour that a test checks, you can do one of these:

- Change the test.
- Skip it.
- Delete it.
- Loosen an assertion.

List that test as the [files-table rule](plans.md#files-table) says. In each other case, leave a test that looks wrong as it is. Write a "Big:" line that names the test and the reason.

In a conflict resolution, never change a test to make a check pass. In a fix review, if the plan's _Files that change_ table names a test, you can change it. Change no other test. Change only the inputs or the steps of a named test. Never skip, delete or loosen it. If you cannot run a failed e2e test, you can still change a named test. In a fix review, if you judge a finding wrong, change no code.

**Test setup.**

- Put tests in `__tests__`.
- Keep `npm test` at 100% coverage.
- Give each `v8 ignore` a reason.

## Test quality

- Write a test that can fail: no `toBeDefined()` where you know the value.
- Make an `include` pattern in `vitest.config.mts` match each test file.
- If a database adapter exists, test a behaviour on it, not only on the memory adapter.
- Use an existing fake, not a hand-rolled one.
- Tag the test of each shipped behaviour with its requirement (`// MAP-03`).
- Test how a shared component looks in a gallery spec that `e2e/gallery.config.ts` lists.
- Test how it behaves in its Vitest test.
- In an e2e spec on an app route, test each behaviour that jsdom cannot prove.
- Put an e2e test that needs a fixture Account in `e2e/fixture-*.spec.ts`.
- Wait for `settled` or a named response, never `networkidle`.

## Checks per run

Before you report done, run the checks that the table gives your run. Paste the output.

| Run                                   | Checks                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI build, `build-local`               | Affected test file while you iterate. Then the full `npm test` once, `npm run e2e:seeded` once and `npm run design:check` once (`scripts/ci-container.sh e2e` and `scripts/ci-container.sh design:check` in a local session). All of [Commands](../../../AGENTS.md#commands) but `npm run e2e` if you built work |
| Fix review, `fix-review-local`        | All of Commands but `npm run e2e`, with only the affected tests. Run each failed e2e test and each changed e2e spec file with `npm run e2e:seeded` (`scripts/ci-container.sh e2e` in a local session), before and after the fix                                                                                  |
| Resolve conflict                      | Lint, the affected tests and `format:check`                                                                                                                                                                                                                                                                      |
| Review                                | None: `npm` is off ([`review.md`](../../../.github/agent/review.md))                                                                                                                                                                                                                                             |
| Unblock refresh                       | None: `refresh-settings.json` allows no `npm` command                                                                                                                                                                                                                                                            |
| Plan run                              | `npm run words` once, after drafting                                                                                                                                                                                                                                                                             |
| Refine, or a run that changes no file | None                                                                                                                                                                                                                                                                                                             |
| Any other run                         | All of Commands                                                                                                                                                                                                                                                                                                  |

In a CI build or a fix review, the prompt names each failed setup step:

- If a database step failed, run `npm run e2e` in place of `npm run e2e:seeded`.
- If `Install Playwright` failed, run no e2e.
- If the prompt has no sentence about setup steps, run `npm run e2e` in place of `npm run e2e:seeded`.
- Name the failed step and each e2e test that you did not run in the final comment.

In a local session, run `e2e` and the design commands with `scripts/ci-container.sh`. [Local container](../../../docs/infrastructure.md#local-container) gives the setup and the limits. If the launcher prints "Docker did not answer" or does not run the command, say so under Evidence. Name the CI job as the check.
