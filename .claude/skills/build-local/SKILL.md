---
name: build-local
description: Build an approved KinScape plan PR in this checkout, as the tech lead. Use `/build-local <PR number>` for a plan PR that CI cannot fully build, such as a hand-back.
disable-model-invocation: true
argument-hint: <PR number>
---

# Build local

Build plan PR `<n>` in this checkout. The caller is the tech lead. Follow [`build.md`](../../../.github/agent/build.md) with the overrides below.

Run the steps and rules of [`shared-local-pr.md`](../../../.github/agent/shared-local-pr.md), with the stop checks below as step 4.

## Stop checks

1. Run `git show origin/<branch>:<plan path>` to read the plan. The path is the `plans/` file in the PR files.
2. Do the step for the plan status:
   - If the plan says `Status: approved`, continue.
   - If the plan says `Status: draft`, run `gh pr view <n> --json reviews,headRefOid`. Find a review with the `authorAssociation` `OWNER`, the state `APPROVED` and a `commit.oid` that is the `headRefOid`.
   - If no such review exists, stop. Change nothing. Ask the tech lead to approve the plan in the PR on GitHub. When the tech lead says that they approved it, run steps 1 to 3 of `shared-local-pr.md` and stop checks 1 and 2 again.
   - If the review exists, ask the tech lead to confirm the approval. Also ask for an answer to each open decision of the plan. If the tech lead says no, stop. Change nothing.
   - On a yes, run step 5 of `shared-local-pr.md`. Set `Status: approved`, and write each answer in the plan. Commit the plan as `plan(<id>): approved by @<login>`. `<id>` is the plan file name up to its first `-`, and `<login>` is the reviewer. Then run `git push origin <branch>`.
3. Run `git log origin/<branch> -- <plan path>`. If a commit after the `plan(<id>): approved by` commit changes the plan, show that commit to the tech lead. Ask whether to build.
4. Run the [build-ownership](../../../.claude/rules/topics/scope.md#build-ownership) steps. Run `gh pr view <n> --json comments` to read the comments that the [comment filter](../../../.claude/rules/topics/data.md#comment-filter) gives `build-local`.
5. Run the [stale-facts](../../../.claude/rules/topics/scope.md#stale-facts) check.

## Overrides

- Use the local `gh` token.
- Start from the last CI commit. If no CI build ran, build all hand-back rows. If not, build the hand-back rows that the CI comment lists. Then follow the `build-local` row of the [draft-state table](../../../.claude/rules/topics/pull-requests.md#draft-state).
- Stop check 5 is the stale-facts step of `build.md`. Do not run it again. It runs before the reword step.
- Drop "(plan)" from the title.
