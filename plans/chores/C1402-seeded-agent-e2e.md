# Plan: C1402: Give fix-review and build runs the seeded e2e, and let fix review change a planned test

- **Spec:** #1402
- **Status:** approved

## Approach

**The runner.** `claude-fix-review.yml` passes `playwright: true`, so its run installs the browser. `claude-run.yml` gets these steps after `Install Playwright` and before `Show that the run started`. Each step has `continue-on-error: true`:

1. `Start Postgres` (`id: postgres`): `scripts/ci-postgres.sh e2e`. It runs if `inputs.kind == 'fix' || inputs.kind == '' && !inputs.plan`. Plan, respond and resolve runs skip it.
2. `Migrate the database` (`id: migrate`): `npm run db:migrate`, if `steps.postgres.outcome == 'success'`.
3. `Seed the synthetic Account and Tree` (`id: seed`): `node scripts/seed-ci.mts`, if `steps.migrate.outcome == 'success'`.
4. `Name the failed setup steps` (`id: setup`), if `steps.postgres.outcome != 'skipped'`. Step 1 alone holds the rule for which runs get a database. Its `env:` gets `steps.<id>.outcome` of `Install Playwright` (new `id: browser`) and of steps 1 to 3. It writes `sentence` to `$GITHUB_OUTPUT`:
   - with a failed step: ` These setup steps failed: <names>.`;
   - with none: ` No setup step failed.`

The step names and the commands are those of the CI `e2e-shard` job. `Run Claude Code` gets `prompt: ${{ inputs.prompt }}${{ steps.setup.outputs.sentence }}`. A respond run skips step 4, so its prompt stays empty and tag mode keeps the comment as the prompt.

`scripts/ci-postgres.sh` writes only its three variables to `$GITHUB_ENV` (D1 of #1402: A). No step writes `KINSCAPE_MEMORY_SIGN_IN` there. So `npm test` and `npm run design:check` run without it, and `design:check` keeps the `design` project.

**The script.** `package.json` gets `"e2e:seeded": "KINSCAPE_MEMORY_SIGN_IN=1 playwright test"`. With the flag, `playwright.config.ts` runs `pins.spec.ts` and drops the `design` project, as in the CI `e2e-shard` job. The fixture server on port 3002 keeps the memory adapters, so `fixture-pins.spec.ts` runs too. The allow list keeps `Bash(npm run:*)`, which covers the new script.

**The rules** (`.claude/rules/topics/tests.md`):

- _Failing tests_: "In a conflict resolution, never change a test to make a check pass. In a fix review, if the plan's _Files that change_ table names a test, you can change it. Change no other test. Change only the inputs or the steps of a named test. Never skip, delete or loosen it. If you cannot run a failed e2e test, you can still change a named test." The sentence "In a fix review, if you judge a finding wrong, change no code." stays.
- The CI build row: the full `npm test` once, `npm run e2e:seeded` once and `npm run design:check` once. A local session runs `scripts/ci-container.sh e2e` and `scripts/ci-container.sh design:check`. The row says "All of Commands but `npm run e2e`": the build runs no third e2e suite.
- The fix-review row: all of Commands but `npm run e2e`, with only the affected tests. Run each failed e2e test and each changed e2e spec file with `npm run e2e:seeded`, before and after the fix. A local session uses `scripts/ci-container.sh e2e`.
- A paragraph under the table for a CI build or fix review. The prompt names each failed setup step:
  - If a database step failed, run `npm run e2e` in place of `npm run e2e:seeded`.
  - If `Install Playwright` failed, run no e2e.
  - Name the failed step and each e2e test that you did not run in the final comment.

The conflict-resolution sentence keeps the meaning that `main` has: a merge can still resolve a conflict inside a test file. This reading changes less than a ban on each test edit.

## Decisions

**Reverses C467 D2.** [C467 D2](C467-fix-review-label.md) chose A: a fix review installs no browser, because CI runs e2e after the push. #1402 reverses that choice, so `claude-fix-review.yml` passes `playwright: true`.

**D3 · The word budget of `tests.md`** · Decides: Tech lead

`tests.md` has about 435 words, and its budget in `scripts/word-count.mts` is 440. The new text adds about 130 words.

- **A.** Raise the budget to the new count, rounded up to the next 10. One line in `scripts/word-count.mts`.
- **B.** Put the paragraph of failed setup steps in `.github/agent/shared-ci.md`, which only CI runs load. The `tests.md` budget then rises by about 70 words. The rule for which e2e command to run then has two homes.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Set `KINSCAPE_MEMORY_SIGN_IN` in the job env, not in an npm script. D1 of #1402 chose A against it: 2 tests of `server/__tests__/adapters.test.ts` fail with the flag in the env.
- Compute the sentence in the `prompt:` expression. Four outcomes in one expression are hard to read and to test. A bash step runs under `runScript` in the tests.

## Files that change

| File                                         | New / changed | What                                                                                                                                                                                                                                             |
| -------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.github/workflows/claude-fix-review.yml`    | Changed       | Hand-back. `playwright: true`; delete "No browser: CI runs e2e after the push."                                                                                                                                                                  |
| `.github/workflows/claude-run.yml`           | Changed       | Hand-back. `id: browser` on `Install Playwright`; the four steps of the Approach; the prompt; the comments of `Install Playwright` and the workspace step                                                                                        |
| `.claude/rules/topics/tests.md`              | Changed       | Hand-back. _Failing tests_, the CI build and fix-review rows, the paragraph of failed setup steps                                                                                                                                                |
| `package.json`                               | Changed       | The `e2e:seeded` script                                                                                                                                                                                                                          |
| `playwright.config.ts`                       | Changed       | Comments only: the seeded Postgres and `KINSCAPE_MEMORY_SIGN_IN=1` also come from `npm run e2e:seeded` in the fix and build runs                                                                                                                 |
| `docs/infrastructure.md`                     | Changed       | The `KINSCAPE_MEMORY_SIGN_IN` row names the fix and build runs and `npm run e2e:seeded`. The `KINSCAPE_DATABASE_CA_FILE` row names the fix and build runs. The `KINSCAPE_MEMORY_ADAPTERS` row names the port 3002 server of `npm run e2e:seeded` |
| `e2e/pins.spec.ts`                           | Changed       | Comment only: the seeded Postgres also comes from `npm run e2e:seeded` in the fix and build runs                                                                                                                                                 |
| `scripts/word-count.mts`                     | Changed       | The `tests.md` budget, if D3 is A, and the `docs/infrastructure.md` budget                                                                                                                                                                       |
| `scripts/__tests__/word-count.test.ts`       | Changed       | Expects the new `tests.md` and `docs/infrastructure.md` budgets                                                                                                                                                                                  |
| `scripts/__tests__/expression.ts`            | Changed       | `evaluate` takes an optional `inputs` object, so a test runs an `if:` that reads `inputs`                                                                                                                                                        |
| `scripts/__tests__/load-agent-files.test.ts` | Changed       | The fix-review test expects `playwright: true`. The two tests that quote the old _Failing tests_ sentence quote the new text. New tests: see [Proof](#proof)                                                                                     |

## Order of work

1. CI build: the tests first. See them fail on the missing steps and text. Then `package.json`, `playwright.config.ts`, `docs/infrastructure.md`, `expression.ts` and the budget. The new workflow and rule tests stay red until step 2.
2. The tech lead, in a local session: the three hand-back rows. Then all of Commands, with `scripts/ci-container.sh e2e`.
3. After the merge, `actions-pin-update.yml` moves the pins of `claude-run.yml`. The PR body keeps `Closes #1402`, because `scripts/pr-checks.mts` needs it, so the merge closes #1402. The tech lead reopens #1402, runs the live fix-review check, and then closes it.

## Risks

- `claude-code-action` may not pass the `$GITHUB_ENV` database variables to Claude's Bash tool. Not checked: needs a dry run. The live fix-review check of step 3 proves it. If it fails, `npm run e2e:seeded` fails at the server start and the agent names it.
- A build now runs the full seeded e2e on one runner, not on three shards. With `design:check`, the run may come near the 45-minute timeout of the `run` job. The longest build so far took 17 minutes.
- The `@perf` tests run on a runner that Claude also uses. A slow runner can fail one. The agent names it in the final comment, and CI `e2e-perf` stays the check.
- A fix run now runs `scripts/ci-postgres.sh` and `scripts/seed-ci.mts` from the PR branch. Claude already runs code from that checkout, and only the owner starts a fix run on a branch of this repo.

## Proof

| Acceptance check                                                                       | Proven by                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude-fix-review.yml` passes `playwright: true`                                      | `load-agent-files.test.ts` › the fix-review workflow                                                                                                                                                |
| `claude-run.yml` starts, migrates and seeds Postgres before Claude, fix and build only | New test: the three steps, their commands and order, before `Run Claude Code`, each `continue-on-error`. `evaluate` of the `if:` is true for a fix and a build, false for plan, respond and resolve |
| The failed-step sentence, fix and build only                                           | New test: `runScript` of the step with each outcome set; the `prompt:` text; the `if:` text                                                                                                         |
| The _Failing tests_ text, the two rows, the final-comment note                         | New test on `tests.md`; the two changed quotes                                                                                                                                                      |
| `package.json` has `e2e:seeded`; no workflow writes the flag to `$GITHUB_ENV`          | New test: the script text, and no line in `.github/workflows/` or `.github/actions/` names both `KINSCAPE_MEMORY_SIGN_IN` and `GITHUB_ENV`                                                          |
| The live fix-review run on a test PR                                                   | The tech lead, after the pin move (Order of work step 3)                                                                                                                                            |
| A build's `npm run e2e:seeded` includes `e2e/pins.spec.ts`                             | `playwright.config.ts` empties `seededOnly` under the flag; the first build after the pin move                                                                                                      |
| A build's `design:check` still runs the `design` project                               | The `$GITHUB_ENV` test above; `design:check` is `playwright test --project=design`                                                                                                                  |

## Out of scope

- `claude-resolve-conflict.yml` keeps no browser and no Postgres.
- The `KINSCAPE_DATABASE_DIRECT_URL` row of `docs/infrastructure.md`, which names only local runs of `db:migrate`.

## Deviations

- The new `docs/infrastructure.md` text has 1242 words. `scripts/word-count.mts` raises its budget from 1230 to 1250, and `scripts/__tests__/word-count.test.ts` expects 1250.
- The new `tests.md` text has 591 words. `scripts/word-count.mts` raises its budget from 440 to 600 (D3: A), and `scripts/__tests__/word-count.test.ts` expects 600.
- Step 4 of the Approach reads `steps.postgres.outcome`. It does not repeat the run rule of step 1.
- The `KINSCAPE_MEMORY_ADAPTERS` row of `docs/infrastructure.md` also changes. It names the port 3002 server of `npm run e2e:seeded`, because the row lists the same flag.
- A prompt with no sentence about setup steps comes from a `claude-run.yml` that has no Postgres steps. `tests.md` tells that run to use `npm run e2e`. The tech lead chose this fix for the unlikely case that a fix or build run starts before the pin move.
