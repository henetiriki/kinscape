# Build a plan PR

The caller names the PR and who approved or asked.

Your first command is `gh pr view <n> --json title,body,comments,reviews,headRefName,labels --jq '(.comments, .reviews) |= map(select(.authorAssociation | IN("OWNER", "MEMBER", "COLLABORATOR")))'`: the team's comments and reviews, and nobody else's.

Then run `git fetch origin main`. The checkout holds only the PR branch.

The plan is approved and its decisions are recorded: `scripts/agent-approve.mts` committed that.

## Steps

1. <a id="reword"></a>**Reword.** Before you write code, do this for each answered decision in the plan:
   - Reword the Summary, Behaviour and Acceptance checks that the answer changes. Do this in the Spec and in each issue that the chosen option names.
   - Change no other text and no Decisions box. End each changed line with a cite, as "(#537 plan D5)".
   - Skip a closed related issue, and a body that already holds the new text and its cite.
   - Run the [Spec checks](shared-spec-checks.md) on each new body. Use `origin/main` for `main`. Fix your new text.
   - If a reworded issue has an open plan PR (`gh pr list --state open --search "Closes #<n> in:body"`), comment there with the new value and a link.
   - If a reword fails, leave that issue and continue.
   - In the PR body and your final comment, name each reworded, closed and failed issue, and each problem.
2. **Stale facts.** Run the [stale-facts](../../.claude/rules/topics/scope.md#stale-facts) check. On a mismatch, stop before you write code.
3. Build the rows that are not hand-back paths ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)):
   - Run `gh pr view <n> --json commits`. Skip each row whose path a `build(<id>)` commit subject lists.
   - Commit each built row as `build(<id>): <row path>`. A component and its test share one commit ([missing-components rule](../../.claude/rules/topics/scope.md#missing-components)). List both paths in its subject: `build(<id>): <component path>, <test path>`. A row commit does not mark the plan table.
   - Run the checks that the [checks-per-run table](../../.claude/rules/topics/tests.md#checks-per-run) gives a CI build, in its order.
   - Compare `git diff --name-status origin/main...HEAD` with the plan table ([files-table rule](../../.claude/rules/topics/plans.md#files-table)).
   - If every check passes, run the [ready check](../../.claude/rules/topics/pull-requests.md#ready-check). Add `ready-after-render` as step 5 says.
   - Push once, after the last checks, whether they pass or fail. Do not push between rows.
4. Set the PR title and body as the [title-and-body rule](../../.claude/rules/topics/pull-requests.md#title-and-body) says. Keep the reword line.
5. Set the `hand-back` label and the draft state as the CI build row of the [draft-state table](../../.claude/rules/topics/pull-requests.md#draft-state) says.
6. Post the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment) last.
