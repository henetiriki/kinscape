# Plan: C1310: build-local commits a plan approval that the Approve job skipped

- **Spec:** #1310
- **Status:** approved

## Approach

Rewrite stop check 2 of `.claude/skills/build-local/SKILL.md`. The new check follows [`plans.md` › _In a local session_](../../.claude/rules/topics/plans.md#plan-pr-flow): a plan that `agent-approve.mts` does not commit gets `Status: approved` and the same commit text.

The new stop check 2:

> 2. Run `gh pr view <n> --json author,reviews,headRefOid`. Then do the step for the plan status and the `author.login`:
>    - If the plan says `Status: approved`, continue.
>    - If the plan says `Status: draft` and the `author.login` is `app/kinscape-agent`, stop. Change nothing. The Approve job commits that approval. Ask the tech lead to approve the plan in the PR on GitHub. When the job ends, run steps 1 to 3 of `shared-local-pr.md` and stop checks 1 and 2 again.
>    - If the plan says `Status: draft` and the `author.login` is another login, find a review that has all of these:
>      - the `authorAssociation` `OWNER`;
>      - the state `APPROVED`;
>      - a `commit.oid` that is the `headRefOid`.
>    - If no such review exists, stop. Change nothing. Ask the tech lead to approve the plan in the PR on GitHub. When the tech lead says that they approved it, run steps 1 to 3 of `shared-local-pr.md` and stop checks 1 and 2 again.
>    - If the review exists, ask the tech lead to confirm the approval. Also ask for an answer to each open decision of the plan. If the tech lead says no, stop. Change nothing.
>    - On a yes, do these steps:
>      1. Run step 5 of `shared-local-pr.md`.
>      2. Set `Status: approved`.
>      3. Write each answer in the plan.
>      4. Commit the plan as `plan(<id>): approved by @<login>`. `<id>` is the [plan id](../../.claude/rules/topics/plans.md#item-types). `<login>` is the reviewer.
>      5. Run `git push origin <branch>`.

The second override of the skill gets one more case ([D1](#decisions)):

> - Start from the last CI commit. Build the rows for the case:
>   - If the `author.login` of stop check 2 is not `app/kinscape-agent`, build each row. CI builds no row of that PR.
>   - If no CI build ran, build all hand-back rows.
>   - If a CI build ran, build the hand-back rows that the CI comment lists.
> - Then follow the `build-local` row of the draft-state table.

`gh pr view` gives the `author.login` of `kinscape-agent[bot]` as `app/kinscape-agent`.

Reasons for three details:

- Stop checks run at step 4 of `shared-local-pr.md`, before `git switch <branch>` at step 5. The commit needs the PR branch, so the check runs step 5 first. Step 5 then runs again as a no-op.
- `build.md` says that the plan records its decisions before the build starts. [`plans.md` › Decisions](../../.claude/rules/topics/plans.md#decisions) says that `build-local` records each tech-lead answer in the plan. So the approval commit holds the answers, as an `agent-approve.mts` commit does.
- `<id>` is the plan id, as in `agent-approve.mts`. So stop check 3 finds the `plan(<id>): approved by` commit with either writer.

The push updates `origin/<branch>`, so stop check 3 reads the new commit. `fix-review-local` reads `shared-local-pr.md`, not `build-local`, so this change does not reach it.

## Decisions

**D1 · Rows on a PR that CI does not build** · Decides: Tech lead

On a plan PR that another author than `kinscape-agent[bot]` opened, the Approve job skips. No CI build runs. Which rows does `build-local` build?

- **A.** Each row. The second override gets one more case.
- ~~**B.** Only the hand-back rows. A Chore fixes the other rows later.~~

**Answer: A** (@henetiriki)

**D2 · A race with the Approve job** · Decides: Tech lead

On a `kinscape-agent[bot]` plan PR, stop check 2 can commit the approval while the Approve job runs. Then two writers commit `plan(<id>): approved by`. Do we add a guard?

- **A.** Yes. Stop check 2 stops on a draft plan of a `kinscape-agent[bot]` PR. One sentence.
- ~~**B.** No code. The push fails without a fast-forward in the worst case.~~

**Answer: A** (@henetiriki)

## Alternatives considered

- Read the decision answers (`D1: B`) from the `OWNER` reviews and comments, as `agent-approve.mts` does. Rejected: it copies that parser into a skill. `shared-local-pr.md` says that the session asks the tech lead.
- Accept the latest `OWNER` review only. Rejected: a later `COMMENTED` review would hide the approval. See **Risks**.

## Files that change

| File                                  | New / changed | What                                                                                                                          |
| ------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `.claude/skills/build-local/SKILL.md` | changed       | Stop check 2 commits an `OWNER` approval that CI skipped. The second override builds each row of a PR that CI does not build. |

The row is a hand-back path, so no CI build runs. The tech lead builds it in a local session ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)).

## Order of work

1. Replace stop check 2 and the second override with the text of **Approach**.
2. Run `npm run words`, `npm run format:check` and `npm test -- plan-rule-citations`.

## Risks

- **Unlikely case:** the `OWNER` approves the head commit and then asks for changes on the same commit. The check still finds the approval.
  - Likelihood: low. No past PR shows it.
  - Cost of a fix: one more condition in the check. The tech lead also confirms each approval in the session, and can say no.

## Proof

| Acceptance check                                                                  | Proven by                                                                                                  |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Stop check 2 commits the approval after an `OWNER` approval and a yes             | Review of the new text; the tech lead's next `/build-local` on a plan PR that `henetiriki-bot` opened      |
| Stop check 2 stops when no such review exists                                     | Review of the new text                                                                                     |
| `npm run words` passes                                                            | `npm run words`                                                                                            |
| The links of the new text resolve, and its rule citations name an existing anchor | `scripts/doc-links.mts` (lists `build-local/SKILL.md`) and `scripts/__tests__/plan-rule-citations.test.ts` |

## Out of scope

- `claude-build.yml` and `scripts/agent-approve.mts` (issue Constraints).
- The stop checks of `fix-review-local`.
- The issue status label. `agent-approve.mts` moves it in CI. The `build-local` row of the [draft-state table](../../.claude/rules/topics/pull-requests.md#draft-state) changes no label.

## Deviations

- Big: the second override builds each row of a PR that `kinscape-agent[bot]` did not open. Without it, the rows that are not hand-back paths stay unbuilt ([D1](#decisions)).
- Big: stop check 2 stops on a draft plan of a `kinscape-agent[bot]` PR, so only the Approve job commits that approval ([D2](#decisions)).
- Stop check 2 runs `gh pr view` first and adds `author`, so the D1 and D2 cases read the author.
