# Plan: C1406: Split the Review check from the Claude review, and re-run only the count

- **Spec:** #1406
- **Status:** approved

## Approach

Each new job runs `main`'s copy of a #1407 script from a sparse checkout of `main` (`scripts`, `.nvmrc`), with `actions/setup-node` on that `.nvmrc`. The `sparse-imports` test then checks the imports of each script.

1. **`claude-code-review.yml`** (What to change 1, 3, 7):
   - The `claude-review` job keeps its id, its `if:` and its steps, and gets the name `Run Claude`. The tests that read `jobs['claude-review']` then stay valid.
   - The `Fail on open findings` step goes.
   - `Keep Claude's output` gets `continue-on-error: true`. A failed upload then does not fail `Run Claude`, as item 1 says "fails only when". With no upload, the next push reviews the whole PR, as today.
   - After `Run Claude Code`, two steps run when `steps.claude-review.outcome == 'success'`:
     - a sparse checkout of `main` into `.main`, and Node;
     - `node .main/scripts/review-findings.mts "$PR_NUMBER" /tmp/agent-findings.json`, with `GH_TOKEN`, `GH_REPO` and `PR_NUMBER` in `env:`. A missing file or a failed post fails the step and the job.
   - A new job `count`, named `Review`:
     - `needs: claude-review`, and `if: !cancelled() &&` today's condition. A draft still skips both jobs.
     - `permissions`: `contents: read`, `pull-requests: read`.
     - Step 1 fails with `::error::Run Claude failed, so Review is red.` when `needs.claude-review.result` is not `success` (Acceptance check 5). The job then checks out nothing.
     - Then the sparse checkout of `main`, Node, and `node scripts/review-count.mts "$PR_NUMBER"`.
   - `summary` (`Review result`) keeps `needs: claude-review`.
   - The changes-since step reads the conclusion of the `Run Claude` job of a red run, in place of the gate step. A red run counts only if `Run Claude` succeeded. The artifact check stays.
   - The comments name the two jobs and drop the `Earlier findings still open` text.
2. **`review.md`** (What to change 2, 3):
   - The `Earlier findings still open` bullet goes. A new bullet keeps its last three sentences: check against the current code; a fix or an accepted reason addresses a finding; a resolved thread alone does not. It adds: post a resolved, unaddressed finding again as a new finding.
   - The inline bullet says: post each finding inline, except an unlikely case, the gaps, and a finding with no line.
   - A new bullet: on every review, write `/tmp/agent-findings.json` with Write. It holds a JSON array with one `{ "path", "body" }` object for each finding with no line, or `[]`. A step posts each one as a file-level comment.
3. **`review-settings.json`**: the Write hook allows `/tmp/agent-body.md` and `/tmp/agent-findings.json`, by exact match. The deny reason names both.
4. **`claude-recheck.yml`** (What to change 4), on `issue_comment` `created`:
   - `run-name` repeats the job's `if:`: `Recheck: <PR title>` or `Skipped Recheck: <PR title>`. A test checks that the two match.
   - Job `recheck`, named `Recheck`. Its `if:`: `github.event.issue.pull_request`, `github.event.issue.state == 'open'`, an `OWNER`, `MEMBER` or `COLLABORATOR` author, and `startsWith(github.event.comment.body, '/recheck')`.
   - `permissions`: `actions: write`, `contents: read`, `issues: write`, `pull-requests: read`.
   - Step 1 reads the body from `env:` and drops its first 8 characters. If any text other than whitespace is left, the job ends green. It posts nothing.
   - Then a 👀 reaction on the comment (`continue-on-error`), the sparse checkout and Node.
   - Then `node scripts/review-rerun.mts "$PR"`, with stdout and stderr in one variable. Exit 0 posts nothing. Exit 2 or 1 posts the script's line as one PR comment, with `gh api … -f body=`.
5. **`claude-respond.yml`** (What to change 5): a job `rerun`, named `Re-run Review`, with `needs: respond`. Its `if:` is `github.event.issue.pull_request || github.event.pull_request`, so it runs after a respond job that succeeded, on a PR. `permissions`: `actions: write`, `contents: read`, `pull-requests: read`. It runs the script with `GH_TOKEN: ${{ github.token }}`. Exit 2 ends green, and the line stays in the log. Exit 1 fails the job.
6. **`respond.md`** (What to change 6): a new bullet. For a request to address review findings, fix each finding that needs a change. Reply on each thread with `npm run review:threads -- reply`. Resolve each thread that you fixed or judged wrong with `npm run review:threads -- resolve`. Leave a thread for a person open. A respond run reads repo files from the PR branch, so the bullet holds the two steps and does not link to `fix-review.md`.
7. **Docs and diagram** (What to change 8):
   - `docs/building.md` step 4: to clear a wrong finding, reply with the reason, resolve the thread and comment `/recheck`.
   - The _Required status checks_ row: `Review` is red while a finding is open or `Run Claude` failed.
   - `npm run workflows:diagram` writes `.github/workflows/README.md`.

## Alternatives considered

- Add `fix-review.md` to the `agent_files` of the respond run. Rejected: its first command, its push and its final comment clash with a respond run.
- Rename the job id `claude-review`. Rejected: `review-condition`, `working-signal` and `review-gate` read it, and the id shows on no check.
- Make exit 1 of the respond follow-up green. Rejected: a red job shows the case of Constraint 9, where `GITHUB_TOKEN` cannot re-run the job.

## Files that change

| File                                         | New / changed | What                                                                                                                                                                                 |
| -------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.github/workflows/claude-code-review.yml`   | Changed       | Approach 1                                                                                                                                                                           |
| `.github/workflows/claude-recheck.yml`       | New           | Approach 4                                                                                                                                                                           |
| `.github/workflows/claude-respond.yml`       | Changed       | Approach 5                                                                                                                                                                           |
| `.github/workflows/README.md`                | Changed       | `npm run workflows:diagram`                                                                                                                                                          |
| `.github/agent/review.md`                    | Changed       | Approach 2                                                                                                                                                                           |
| `.github/agent/review-settings.json`         | Changed       | Approach 3                                                                                                                                                                           |
| `.github/agent/respond.md`                   | Changed       | Approach 6                                                                                                                                                                           |
| `docs/building.md`                           | Changed       | Step 4                                                                                                                                                                               |
| `docs/repo-settings.md`                      | Changed       | _Required status checks_ row                                                                                                                                                         |
| `scripts/__tests__/review-gate.test.ts`      | Changed       | Delete the gate tests. Test the `Run Claude` and `Review` jobs, the findings steps and `continue-on-error`. The changes-since fixtures name `Run Claude`                             |
| `scripts/__tests__/review-workflow.ts`       | Changed       | Adds `countJob()`                                                                                                                                                                    |
| `scripts/__tests__/review-recheck.test.ts`   | New           | The `Recheck` `if:` and run-name over check 7's cases; the trim step; the post step for exit 0, 1 and 2; the `rerun` job's `if:`, `needs`, permissions and checkout                  |
| `scripts/__tests__/expression.ts`            | Changed       | Adds `startsWith`, which ignores case as GitHub does                                                                                                                                 |
| `scripts/__tests__/review-rerun.test.ts`     | Changed       | A re-run test with the job names that `claude-code-review.yml` has                                                                                                                   |
| `scripts/__tests__/agent-settings.test.ts`   | Changed       | The equal-hooks test becomes a test of each hook                                                                                                                                     |
| `scripts/__tests__/load-agent-files.test.ts` | Changed       | The `review.md` test checks the findings file and the new-finding sentence, and no `Earlier findings still open`; the keep-output test allows `continue-on-error` on the review call |
| `scripts/__tests__/review-condition.test.ts` | Changed       | The pin-PR condition has three copies: the run-name and the `if:` of each job                                                                                                        |
| `scripts/__tests__/sparse-imports.test.ts`   | Changed       | Lists the four new sparse checkouts                                                                                                                                                  |

## Order of work

1. CI builds the rows outside `.github/`. The tests fail on the behaviour until the hand-back rows land.
2. The tech lead builds the `.github/` rows in a local session, and runs `npm run workflows:diagram`.
3. The tech lead runs check 9, and adds `size: accepted`.
4. After the merge, the tech lead runs checks 1 to 8 on a test PR, and links each run in a comment on the PR.

## Risks

- Not checked: a count-only re-run keeps the artifact of the first attempt in `runs/<id>/artifacts`. Check 8 proves it after the merge.
- Not checked: `GITHUB_TOKEN` with `actions: write` can re-run a job. Constraint 9 covers a failure.
- Unlikely case: a `@claude` comment on a fork PR. Its `pull_request_review` token is read-only, so the `rerun` job fails. Likelihood: low, because the team works on branches. Cost of a fix: one `if:` clause.
- Unlikely case: a review-thread reply that starts with `/recheck` starts nothing, because the workflow reads only `issue_comment`. Check 7 names an issue, which only `issue_comment` has. Cost of a fix: one more trigger.

## Proof

| Acceptance check | Proven by                                                            |
| ---------------- | -------------------------------------------------------------------- |
| 1                | A linked test-PR run; `review-recheck.test.ts`                       |
| 2                | A linked test-PR run; the `rerun` tests in `review-recheck.test.ts`  |
| 3                | A linked test-PR run; `review-gate.test.ts` (the findings steps)     |
| 4                | A linked test-PR run; `load-agent-files.test.ts`                     |
| 5                | A linked test-PR run; `review-gate.test.ts` (step 1 of `Review`)     |
| 6                | Linked runs; `review-rerun.test.ts` (#1407) gives each line          |
| 7                | `review-recheck.test.ts` (the `if:` and the trim step); linked runs  |
| 8                | A linked test-PR run; `review-gate.test.ts` (the changes-since step) |
| 9                | The test PR on this branch, and this PR's own `Review`               |
| 10               | `npm test`                                                           |

## Deviations

- Two old tests checked text that this plan removes. The build changed `review-condition.test.ts` (three copies of the pin-PR condition) and the keep-output and `All earlier findings addressed` tests of `load-agent-files.test.ts`.
- `Run Claude` posts the findings in its last steps, after the output upload and the missing-review report, so that a failed post turns the job red last.
- Issue item 6 says "steps 3 and 4 of `fix-review.md`". `respond.md` holds the reply and resolve steps and does not name that file (Approach 6).
- The `Check the comment` step of `Recheck` sets `rerun=true` or `rerun=false`, and each later step reads it.

## Out of scope

- The scripts of #1407.
- The permissions of the Claude App.
