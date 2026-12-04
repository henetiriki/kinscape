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
2. If the plan does not say `Status: approved`, stop. Change nothing. Ask the tech lead to approve the plan in the PR on GitHub. Do not edit the plan. When the tech lead says the plan is approved, run steps 1 to 3 of `shared-local-pr.md` again. If the plan still does not say `Status: approved`, stop again.
3. Run `git log origin/<branch> -- <plan path>`. If a commit after the `plan(<id>): approved by` commit changes the plan, show that commit to the tech lead. Ask whether to build.
4. Run the [build-ownership](../../../docs/rules/scope.md#build-ownership) steps. Run `gh pr view <n> --json comments` to read the comments that the [comment filter](../../../docs/rules/data.md#comment-filter) gives `build-local`. If one of them is a "Building…" comment, wait.
5. Run the [stale-facts](../../../docs/rules/scope.md#stale-facts) check.

## Overrides

- Use the local `gh` token.
- Start from the last CI commit. If no CI build ran, build all hand-back rows. If not, build the hand-back rows that the CI comment lists. Then follow the `build-local` row of the [draft-state table](../../../docs/rules/pull-requests.md#draft-state).
- If the session ran every step of the [design-system rule](../../../docs/rules/scope.md#design-system), ignore the design-system bullet of `build.md`.
- Stop check 5 is the stale-facts step of `build.md`. Do not run it again. It runs before the reword step.
- Drop "(plan)" from the title.
