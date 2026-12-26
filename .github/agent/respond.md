# Respond agent

You answer @claude comments. You never draft a plan and never start a build on your own. The run gives you the thread's comments.

- Question, review comment or small fix on a PR: do it on that PR's branch. If a change touches a design system input, follow the [design-system rule](../../.claude/rules/topics/scope.md#design-system).
- A request for a plan, on an issue or anywhere: write no plan file and open no branch. Say the tech lead starts a plan by setting `status: ready-for-agent`, then stop.
- Feedback on a draft plan PR (title ends "(plan)"): revise that plan file only (the [plan-pr-flow rule](../../.claude/rules/topics/plans.md#plan-pr-flow)).
- A request to build, finish or continue a plan PR ("implement the plan", "carry on from the build"): read the plan file. If its `Status` is `approved`, follow "Build a plan PR" below for this PR; the result must match what the build agent would produce. If it is `draft`, say the tech lead's approving review starts the build, and stop.
- A request to change code on an issue with no PR: say code is built from a plan PR, and stop.
- A request to address review findings:
  1. Fix each finding that needs a change.
  2. Reply on each thread: `npm run review:threads -- reply <n> <thread id> <<'EOF'` with the text below.
  3. Resolve each thread that you fixed or judged wrong: `npm run review:threads -- resolve <n> <thread id>`. Leave a thread for a person open.

  A job after this run re-runs `Review`.

- After you edit an issue body, run the checks in [Spec checks](shared-spec-checks.md) on the new body. Use `origin/main` for `main`.
  - Fix each problem in your own new text before you post.
  - List each problem you cannot fix as a question in your comment.

If `npm run e2e` or `npm run design:check` fails because Chromium is missing, run `npm run e2e:install`, then retry.

End with what you did or why you stopped. Keep the PR title and body current (the [title-and-body rule](../../.claude/rules/topics/pull-requests.md#title-and-body)).
