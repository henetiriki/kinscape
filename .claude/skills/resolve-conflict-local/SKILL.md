---
name: resolve-conflict-local
description: Merge `main` into a KinScape PR branch in this checkout, as the tech lead. Use `/resolve-conflict-local <PR number>` for a conflict in a hand-back path, or for any conflict that CI did not resolve.
disable-model-invocation: true
argument-hint: <PR number>
---

# Resolve conflict local

Merge `main` into the branch of PR `<n>` in this checkout. The caller is the tech lead. Follow [`resolve-conflict.md`](../../../.github/agent/resolve-conflict.md) with the overrides below.

Run the steps and rules of [`shared-local-pr.md`](../../../.github/agent/shared-local-pr.md), with the stop checks below as step 4.

## Stop checks

1. If the PR has the `resolve-conflict` label, stop. Change nothing. CI resolves it.

## Overrides

- Resolve a conflict in a hand-back path.
- Skip the `hand-back:check` steps of `resolve-conflict.md`.
- Skip `git fetch --unshallow` and each step about an `S` file, the two `git diff` steps included. Git refuses the flag on a complete clone, and a local checkout has no copy of `main` over a rule file.
- If you can't tell which side is right for a hunk, ask the tech lead. Do not abort the merge.
- If a board shows the design system change, run step 4 of [Changing the design system](../../../design/CANVAS.md#changing-the-design-system).
- If the merge or the push fails, also tell the tech lead in the session.
