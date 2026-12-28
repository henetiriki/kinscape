# Plan: B1749: A comment that tags Claude gets no 👀, and the issue or PR body does

- **Spec:** #1749
- **Requirement IDs:** None (CI tooling)
- **Status:** draft

## Approach

`claude-code-action` v1.0.298 adds no reaction in tag mode: `src/modes/tag/index.ts` and `src/github/operations/comments/create-initial.ts` only post or update a comment. So a `respond` run gets no 👀 on the comment that tags Claude. Two other steps add 👀 to the thread body and leave it there:

- `Show that the run started` in `claude-run.yml` (plan, build, fix and resolve runs);
- `Show that the review started` in `claude-code-review.yml`.

The fix has two parts:

1. Delete the `reactions` call from those two steps. Each step still posts its "Planning…", "Building…", "Fixing…", "Resolving…" or "Reviewing…" comment.
2. Add a step `Show that the respond run started` to the `run` job of `claude-run.yml` (D3). It has `if: inputs.kind == 'respond'` and `continue-on-error: true`. It comes right after `Create the bot's token`, before `Prepare the workspace`. The App token adds the 👀, so it comes from the bot that answers. The `github` context is the caller's, so the step reads the event of `claude-respond.yml` through `env:`:
   - `EVENT`: `github.event_name`;
   - `COMMENT_ID`: `github.event.comment.id`;
   - `REVIEW_ID`: `github.event.review.node_id`.

The step picks the target from `EVENT`:

| Event                         | Target                                          |
| ----------------------------- | ----------------------------------------------- |
| `issue_comment`               | `issues/comments/$COMMENT_ID/reactions`         |
| `pull_request_review_comment` | `pulls/comments/$COMMENT_ID/reactions`          |
| `issues`                      | `issues/$THREAD/reactions`, the issue body (D1) |
| `pull_request_review`         | GraphQL `addReaction` on `$REVIEW_ID` (D2)      |
| any other                     | nothing                                         |

`PullRequestReview` implements `Reactable` in the GraphQL schema, so `addReaction` takes its node id. The REST API has no reaction endpoint for a review.

Then fix the comments in the four files that the Bug names, so each one says what the code does.

## Decisions

**D1 · What a new issue that tags Claude gets** · Decides: Tech lead

`claude-respond.yml` also runs on `issues` (`opened`, `assigned`) when the title or body names `@claude`. The tag is then in the issue body, and no comment exists. What does the issue get?

- **A.** 👀 on the issue body. The respond step calls `issues/$THREAD/reactions`. This is a `respond` run, so the Bug's rule on body reactions does not apply. An `assigned` event adds 👀 again, which GitHub keeps as one reaction per account.
- **B.** No reaction. Only the comment of tag mode shows that the run started. The step skips the `issues` event.
- **Other:** your own.

Recommended: A, because the body is the text that tags Claude, so 👀 on it answers that tag. B costs one `case` line less and loses the signal on a new issue.

**D2 · What a PR review that tags Claude gets** · Decides: Tech lead

`claude-respond.yml` also runs on `pull_request_review` (`submitted`) when the review text names `@claude`. What does the review get?

- **A.** 👀 on the review, with `gh api graphql` and the `addReaction` mutation on `github.event.review.node_id`. The App token has `pull-requests: write`, which this needs.
- **B.** No reaction. The step skips the `pull_request_review` event. Only the comment of tag mode shows that the run started.
- **C.** 👀 on the PR body. This is the body reaction that the Bug removes, and it stays after the run.
- **Other:** your own.

Recommended: A, because the review is the text that tags Claude. B costs one `case` line less and loses the signal on a review.

**D3 · Where the respond reaction comes from** · Decides: Tech lead

Which job adds the 👀 to the comment that tags Claude?

- **A.** A step in the `run` job of `claude-run.yml`, with the App token. The 👀 shows when the run starts, after any run on the same thread ends (`concurrency: thread-<n>`). It comes from the bot that answers.
- **B.** A new job in `claude-respond.yml`, with the workflow token (`github-actions[bot]`). The 👀 shows at once, also while the run waits. The job needs its own copy of the long `if:` of `respond`, a third copy after `run-name`.
- **Other:** your own.

Recommended: A, because it keeps each start signal in one workflow and one condition. B shows the 👀 sooner while another run holds the thread, at the cost of a third copy of the condition.

## Alternatives considered

- Delete each body 👀 when the run ends. The body still gets 👀 while a run is in progress. That 👀 still answers no tag, and the start comment already shows the run.
- Another pin of `claude-code-action` that reacts in tag mode. No version that adds a reaction is known, and a pin change is a dependency change.

## Files that change

No existing test fails from this change. The test `in claude-run.yml is not shown on a respond run` keeps its assertion.

| File                                         | Origin  | New / changed | What                                                                                                                                                               |
| -------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.github/workflows/claude-run.yml`           | planned | changed       | Delete the `reactions` call from `Show that the run started`. Add `Show that the respond run started`. Fix the comments of lines 9–11 and 306–308. Hand-back path  |
| `.github/workflows/claude-code-review.yml`   | planned | changed       | Delete the `reactions` call from `Show that the review started`. Fix the comment of lines 135–136. Hand-back path                                                  |
| `.github/workflows/claude-respond.yml`       | planned | changed       | Fix the comment of lines 53–54: the runner adds 👀 to the text that tags Claude, and tag mode posts the comment. Hand-back path                                    |
| `scripts/__tests__/working-signal.test.ts`   | planned | changed       | Fix the comments of lines 9 and 33. Add the tests of _Proof_. Run the step with `runScript` (`scripts/__tests__/run-script.ts`) and a `gh` that logs its arguments |
| `scripts/__tests__/load-agent-files.test.ts` | planned | changed       | Fix the comment of lines 1776–1778: tag mode posts its own comment, and the runner adds 👀                                                                         |
| `plans/bugs/B1749-tag-comment-reaction.md`   | planned | new           | This plan                                                                                                                                                          |

## Order of work

The three workflow rows are hand-back paths. A CI build does steps 1 and 4 for the two test files. The tech lead does steps 2 and 3 in a local session.

1. Write the new tests in `working-signal.test.ts`. Run them on `main`. Each one fails on its assertion: no respond step, and a `reactions` call in each start step. Keep that line as Evidence.
2. Change `claude-run.yml` and `claude-code-review.yml`. The tests pass.
3. Fix the comment of `claude-respond.yml`.
4. Fix the comments of the two test files.
5. Run the checks of the run (`.claude/rules/topics/tests.md`).
6. After the merge, `actions-pin-update.yml` opens a PR that moves the `claude-run.yml@…` pin of each caller. The fix takes effect when that PR merges.

## Risks

- **The pin.** Each caller runs `claude-run.yml` at a pinned commit. Until the pin PR merges, plan, build, fix and resolve runs still add the body 👀, and a `respond` run adds none. `claude-code-review.yml` is not called by pin, so its fix takes effect at the merge.
- **A failed reaction.** A deleted comment, a rate limit or a missing permission makes `gh api` fail. `continue-on-error: true` keeps the run going, and a test checks it.
- **Event text in the script.** The step reads only ids, and only through `env:` (`.claude/rules/topics/security.md` › Workflows). No comment or review body reaches the shell.
- **Unlikely case: a respond run that waits.** With D3 A, a tag on a thread with a 45-minute build gets 👀 only when that build ends. Likelihood: low; most tags come on a thread with no run in progress. Cost of a fix: D3 option B.

## Proof

| Acceptance check                                                           | Proven by                                                                                                                                        |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Expected 1: a comment that tags Claude gets 👀 when a `respond` run starts | New test: the respond step, with `EVENT=issue_comment`, calls `repos/owner/repo/issues/comments/<id>/reactions` with `content=eyes`              |
| Expected 1: an inline review comment gets 👀 on its own endpoint           | New test: with `EVENT=pull_request_review_comment`, the step calls `repos/owner/repo/pulls/comments/<id>/reactions`                              |
| Expected 2: no plan, build, fix, resolve or review run adds 👀 to a body   | New test: `Show that the run started` and `Show that the review started` contain no `reactions`                                                  |
| Expected 2: the start comments still show                                  | Existing tests of `working-signal.test.ts`, unchanged                                                                                            |
| Expected 3: a failed reaction does not fail the run                        | New test: the respond step has `continue-on-error: true`, and `if: inputs.kind == 'respond'`                                                     |
| Expected 4: `/recheck` still adds 👀 to its own comment                    | `scripts/__tests__/review-recheck.test.ts` › `reacts with eyes…`, unchanged                                                                      |
| Expected 5: the comments of the four files say what the code does          | Review of the diff                                                                                                                               |
| A new issue and a PR review (D1, D2)                                       | New tests: `EVENT=issues` calls `issues/42/reactions`; `EVENT=pull_request_review` calls `graphql` with the node id; another event calls nothing |
| The step comes before the work                                             | New test: `Show that the respond run started` comes after `Create the bot's token` and before `Prepare the workspace`                            |
| The fix works on GitHub                                                    | After the pin PR merges: tag Claude on an issue comment and on an inline review comment; each gets 👀 from the bot                               |

## Out of scope

- The 👀 that earlier runs left on issue and PR bodies.
- Deleting the respond 👀 when the run ends.
- A reaction on the `/recheck` comment: it stays as it is.

## Deviations
