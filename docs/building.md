# Building and shipping

How an approved Spec, Bug or Chore becomes code in `main`. Roles, labels and decisions: [How we work](how-we-work.md).

## Specs, Bugs and Chores

A Bug or Chore takes the same path; below, "Spec" means all three. Branch names, and which PRs need no issue: the [item-types table](../.claude/rules/topics/plans.md#item-types). Who builds a hand-back: the [hand-back rule](../.claude/rules/topics/scope.md#hand-back).

1. The tech lead sets `status: ready-for-agent`. Claude plans in GitHub Actions and opens a draft pull request with the plan ([plan rules](../.claude/rules/topics/plans.md)). Comment `@claude` there to change it.
2. The tech lead's approving review starts the build. Answer the plan's open [decisions](how-we-work.md#decisions) in that review.
3. Claude does these steps ([plan PR flow](../.claude/rules/topics/plans.md#plan-pr-flow)):
   1. It records them, and rewords the Spec if one changes its text.
   2. It builds.
   3. It rewrites the PR description.
   4. It marks the PR ready.

   A draft runs only the words check.

4. Claude reviews each ready pull request. It skips these PRs:
   - Dependabot's PRs.
   - The bot's action-pin PR. A person's push to it gets a review.
   - `plans/`-only PRs.

   A change to `claude-code-review.yml` gets a comment. `Review` is a required check. It fails while a finding is open or `Run Claude` has failed. A skipped PR gets a green one.

   To clear a wrong finding, do these steps:
   1. Reply with the reason.
   2. Resolve the thread.
   3. Comment `/recheck`. Only `Review` runs again.

   The tech lead adds the `fix-review` label to have Claude fix the findings and push. The run removes the label, and the push starts a new review.
   - A fork PR never runs.
   - A `hand-back` PR runs. The run never edits a hand-back path ([hand-back rule](../.claude/rules/topics/scope.md#hand-back)).
   - A draft, or anyone else's label, does nothing. The label stays.

   When the PR is ready, remove the label and add it again.

5. The tech lead adds `resolve-conflict` to have Claude merge `main` into the PR and push, or comment why not. As `fix-review`, but a draft runs too.
6. For a `hand-back` PR, CI builds the rows that are not hand-back paths ([hand-back rule](../.claude/rules/topics/scope.md#hand-back)). Then the tech lead runs [`/build-local <n>`](../.claude/skills/build-local/SKILL.md) in a local session. A finding on a hand-back path goes to [`/fix-review-local <n>`](../.claude/skills/fix-review-local/SKILL.md). A conflict in a hand-back path goes to [`/resolve-conflict-local <n>`](../.claude/skills/resolve-conflict-local/SKILL.md).

### If a run stalls

A silent run gets a comment that links the run. A plan run with no plan PR sets `status: blocked`: check the run, then swap the label for `ready-for-agent`. If a build stalls, run it again.

## Merging

The merge rules, and the admin bypass for the tech lead's own PRs, are in [repo settings](repo-settings.md#whats-set-and-why).

When a user-visible pull request is ready to try, [a workflow](../.github/workflows/backlog-issue-status.yml) sets `status: ready-for-po` on its issue; write what to try under _For the PO_. Previews need a Vercel sign-in ([Vercel settings](infrastructure.md#vercel)).

## Live

A merge to `main` deploys production on Vercel unless nothing visible changed ([rule](infrastructure.md#vercel)). There is no separate release. To undo a bad deploy, the tech lead uses Instant Rollback in the Vercel dashboard. Then the tech lead merges a revert pull request, so `main` matches production.
