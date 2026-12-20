# Plan: C1580: Update the branch of one ready auto-merge PR at a time

- **Spec:** #1580
- **Status:** approved

## Approach

A new workflow, `CI: Update the next ready branch` (`.github/workflows/ci-update-branch.yml`), runs a new script, `scripts/update-branch.mts`. Vitest tests each rule of the script.

The workflow:

- has one job, `update`, with `concurrency: { group: ci-update-branch, cancel-in-progress: false }`. Two runs then never update two PRs at once.
- fetches `scripts` and `.nvmrc` of `main` with a sparse checkout, as the `own` job of `claude-run.yml` does. The script uses Node's own modules only, so the job runs no `npm ci`.
- reads with the Actions token. It sets `permissions:` to `contents: read`, `pull-requests: read`, `checks: read` and `statuses: read`. The App's listed permissions in `docs/repo-settings.md` › _Apps_ have no Checks or Statuses read.
- mints the App token in a step with `id: bot`, right before the script step (`app-token.test.ts`). The permissions are `contents: write`, `pull-requests: write` and, if D2 is the recommended option, `workflows: write`.
- starts on the D3 triggers.

No new secret or variable: the job uses `KINSCAPE_APP_CLIENT_ID` and `KINSCAPE_APP_PRIVATE_KEY`.

`scripts/update-branch.mts` exports `run(env, gh, bot, log)`, as `agent-own-pr.mts` does. `gh` reads with `GH_TOKEN`. `bot` writes with `BOT_TOKEN`. The phases are:

1. **List.** `gh pr list --base main --state open --limit 100 --json number,isDraft,isCrossRepository,autoMergeRequest,reviewDecision,mergeable,headRefOid,statusCheckRollup`.
2. **Required checks.** Derive the names from `scripts/github/ruleset-main.json` (`required_status_checks[].context`), imported `with { type: 'json' }`. Do not type them again.
3. **Ready** (pure). A PR is ready if each of these is true:
   - It is open, not a draft, and not from a fork (`isCrossRepository` is false).
   - `autoMergeRequest` is set.
   - `reviewDecision` is `APPROVED`.
   - `mergeable` is `MERGEABLE`. GitHub returns `UNKNOWN` while it computes; the next run then sees the PR.
   - No required check failed. A check run fails on a conclusion other than `SUCCESS`, `NEUTRAL` or `SKIPPED`. A status fails on `FAILURE` or `ERROR`.
4. **Behind.** For each ready PR, `gh api repos/<repo>/compare/main...<headRefOid> --jq .behind_by`. A failed read counts the PR as not behind and logs the exit status.
5. **In flight** (pure). A ready PR that is not behind, with a required check that is pending or has not reported, is in flight. A PR with `mergeable: UNKNOWN` that obeys each other rule counts too. If one exists, log its number and stop.
6. **Order** (pure). Sort the ready PRs that are behind by D1.
7. **Update.** For each PR in order, run `bot(['pr', 'update-branch', '<n>'])`, which merges `main` into the branch. On success, log it and stop. On failure, log the number and the exit status, then try the next PR.

The script exits 0 in each case, so one bad PR never fails the run. It exits 1 only on a bad environment (`GH_REPO`, `BOT_TOKEN`) or a failed list read.

## Decisions

**D1 · Which ready PR counts as the oldest** · Decides: Tech lead

"What to change" says "the oldest PR that is ready", but names no date.

- **A.** The PR that was opened first (`createdAt`). `gh pr list` returns it. The PR number shows the order.
- **B.** The PR whose auto-merge started first (`autoMergeRequest.enabledAt`). `gh pr list` returns it too. The order then follows the order in which people asked to merge.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D2 · An update that brings a workflow change from main** · Decides: Tech lead

If `main` changed a file in `.github/workflows/`, a merge of `main` into a branch needs the App's `workflows: write` permission. Not checked: needs a dry run. On `main`, `scripts/__tests__/app-token.test.ts` lets only `actions-pin-update.yml` and `claude-run.yml` ask for it. The Chore does not say what happens to such a PR.

- **A.** The job asks for `permission-workflows: write`. The test adds `ci-update-branch.yml` to its list. Each PR gets its update. The job runs only the script from `main` and `gh`, with no packages.
- **B.** The job does not ask for it. That update fails, and the run tries the next PR, as the Constraints say. A person clicks **Update branch** on that PR. The test stays as it is.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D3 · What starts the workflow** · Decides: Tech lead

Checks 4 and 5 of "How we'll know it's done" need a run when no push reaches `main`: a required check fails, or a PR becomes ready. The Chore names no trigger.

- **A.** `push` to `main`, `schedule` every 10 minutes, and `workflow_dispatch`. Each is in a family of `scripts/workflows-diagram.mts`. No trigger runs code from a PR head. A failed or a new ready PR waits up to about 10 minutes, or more if GitHub delays the schedule.
- **B.** A, and `workflow_run` on the completion of `CI` and `Claude: Code review`. A failure gets a quicker update. The generator fails on an event that no family holds, so `workflows-diagram.mts` and its test get a fourth family. A Codecov status still waits for the schedule.
- **C.** Events only: `push`, `workflow_run` and `pull_request_target` (`auto_merge_enabled`). An approval or a Codecov status starts no run, so checks 4 and 5 can fail.
- **Other:** your own.

**Answer: C** (@henetiriki)

## Alternatives considered

- **Merge queue.** GitHub offers it only to a repo that an organisation owns.
- **`--rebase` update.** It rewrites the PR's commits, and `dismiss_stale_reviews_on_push` can then drop the approval.
- **Shell and `jq` in the workflow.** No test covers the rules, and a hand-back path holds all the logic.
- **A third-party action.** The _Allowed actions_ setting blocks it.

## Files that change

The CI build cannot edit `.github/workflows/**` (`HAND_BACK` in `scripts/hand-back.mts`). The tech lead builds those rows in a local session.

| File                                          | Origin     | New / changed | What                                                                                                                                                 |
| --------------------------------------------- | ---------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/update-branch.mts`                   | planned    | New           | The script of _Approach_                                                                                                                             |
| `scripts/__tests__/update-branch.test.ts`     | planned    | New           | Each ready rule, the fork rule, in flight, the D1 order, continue on a failed update and a failed compare, bad environment; fakes for `gh` and `bot` |
| `scripts/types.ts`                            | planned    | Changed       | `UpdateBranchPr`: the `gh pr list` fields that the script reads                                                                                      |
| `docs/repo-settings.md`                       | planned    | Changed       | _Suggest updating PR branches, auto-merge_ row: name the workflow and that it updates one ready auto-merge PR at a time                              |
| `.github/workflows/ci-update-branch.yml`      | planned    | New           | Hand-back. The workflow of _Approach_                                                                                                                |
| `.github/workflows/README.md`                 | planned    | Changed       | Hand-back. `npm run workflows:diagram`                                                                                                               |
| `scripts/__tests__/app-token.test.ts`         | planned    | Changed       | Add `ci-update-branch.yml:update` to the bot jobs. If D2 is the recommended option, add the file to the `permission-workflows` allow-list too        |
| `scripts/workflows-diagram.mts`               | additional | Changed       | A `Workflow runs` family for `workflow_run`, and the `workflows` filter in the table                                                                 |
| `scripts/__tests__/workflows-diagram.test.ts` | additional | Changed       | A new test for that family; no existing test changes                                                                                                 |

## Order of work

1. CI build: write the failing tests, then `scripts/update-branch.mts` and its type.
2. CI build: change `docs/repo-settings.md`. Push. Add `hand-back`.
3. Local session: add the workflow, change `app-token.test.ts` in the same commit (the test reads the workflow files), and run `npm run workflows:diagram`.
4. After the merge, the tech lead runs the workflow once by hand with two ready PRs behind `main`.

## Risks

- **The approval does not survive an update.** The ruleset sets `dismiss_stale_reviews_on_push` and `require_last_push_approval`. If GitHub counts the merge of `main` as a new reviewable push, no PR merges with no manual step. Check 6 of the Chore tests this. If it fails, the Chore cannot meet check 2, and the tech lead decides what follows.
- **A required check that never reports holds the queue.** A ready PR that is up to date stays in flight while a required check has not reported. Likelihood: low; each required check runs on each `pull_request` push. Fix cost: an age limit on "in flight", about 10 lines and a test. No code now.
- **Two check runs with one name.** The rollup does not give the app id of the ruleset, so the script matches on the name only. Likelihood: low; no other workflow on `main` has a job with a required check's name. Fix cost: a filter on `workflowName`. No code now.

## Proof

| Acceptance check                                                     | Proven by                                                                                 |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| With two ready PRs behind `main`, one run updates the older          | `update-branch.test.ts` (D1 order, stop after one success); the tech lead's run in step 4 |
| The required checks run, and it merges with no manual step           | The tech lead's run in step 4: the checks start on the bot's push                         |
| After that merge, the workflow updates the next PR                   | The `push` trigger or the `CI` run on `main`; `update-branch.test.ts` (next PR updated)   |
| If the updated PR fails a required check, the next PR gets an update | D3 trigger; `update-branch.test.ts` (a failed required check is not in flight)            |
| A PR that becomes ready with no push to `main` gets an update        | D3 trigger; the tech lead's run in step 4                                                 |
| The approval survives an update                                      | The tech lead confirms on the PR of step 4                                                |
| Constraint: the App token                                            | `app-token.test.ts`                                                                       |
| Constraint: the ruleset stays                                        | No row changes `scripts/github/ruleset-main.json`; `scripts/check-github.sh`              |
| Constraint: one PR at a time                                         | `update-branch.test.ts` (in flight stops the run); the concurrency group                  |
| Constraint: no fork PR                                               | `update-branch.test.ts` (`isCrossRepository`)                                             |
| Constraint: continue after a failed update                           | `update-branch.test.ts` (first update fails, second succeeds)                             |

## Out of scope

- A change to the `main` ruleset or to a repo setting.
- An update of a PR that has no auto-merge.

## Deviations

- D3 C needs a diagram family for `workflow_run`, so `scripts/workflows-diagram.mts` and its test change.
- The workflow also has `workflow_dispatch`, so the tech lead can run step 4 by hand.
- The Actions token also has `actions: read`, because `gh` asks for the workflow run of each check. Not checked: needs a run on GitHub.
- Under D3 C, an approval or a Codecov status starts no run. Check 5 of #1580 now names the events that start an update. A failure of only a Codecov check can also wait for the next run.
- A PR with `mergeable: UNKNOWN` can be in flight, but gets no update. A `push` run can thus update nothing. The run that follows `CI` on `main` then updates the next PR.
