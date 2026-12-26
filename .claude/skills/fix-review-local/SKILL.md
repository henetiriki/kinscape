---
name: fix-review-local
description: Fix the reviewer's findings on a KinScape PR in this checkout, as the tech lead. Use `/fix-review-local <PR number>` for a draft PR. Use it also for a finding that a CI fix review left for a local session.
disable-model-invocation: true
argument-hint: <PR number>
---

# Fix review local

Fix the review of PR `<n>` in this checkout. The caller is the tech lead. Follow [`fix-review.md`](../../../.github/agent/fix-review.md) with the overrides below.

Run the steps and rules of [`shared-local-pr.md`](../../../.github/agent/shared-local-pr.md), with the stop checks below as step 4.

## Stop checks

1. If the PR is ready and has the `fix-review` label, stop. Change nothing. CI fixes that review.

## Overrides

- Edit the file that a finding names. A hand-back path and the plan can be that file.
- Skip the `hand-back:check` step of `fix-review.md`.
- Run each design system step that `fix-review.md` leaves for a local session.
- Run `npm run review:threads:local` in place of `npm run review:threads` for `list`, `reply` and `resolve`. It needs `GH_TOKEN`.
- Reply on a thread in one line. For a fixed thread, say what changed.
- List the findings before you change a file.
- Ask the tech lead about each finding of these kinds:
  - a finding that you would judge wrong;
  - a finding that you would leave for a person;
  - a fix that is a design decision.
- If a fix is a [big departure](../../../.claude/rules/topics/pull-requests.md#big-departures) from the plan, make it.
- Ask every question before the first fix.
- Fix a clear finding without a question.
- The tech lead's answer decides each asked finding. Leave a thread open only if the tech lead says so.
- If the merge fails or the second push fails, also tell the tech lead in the session.
