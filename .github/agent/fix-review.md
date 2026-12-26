# Fix a review

The caller names the PR. Fix the review's findings on its branch.

Your first command is `gh pr view <n> --json title,body,headRefName`.

## The findings

Run `npm run review:threads -- list <n>`. It prints the unresolved threads and the PR's last comments, each with its author's `login` and `bot`. The reviewer is `login` `github-actions` with `bot` true. These are the findings that are still on the PR:

- Each thread whose first comment is the reviewer's.
- The newest PR comment by the reviewer that lists the gaps that no committed file's input reaches. Skip the reviewer's comments that start with :rotating_light: or Reviewing…

Then run `gh pr checks <n>`. Each failed check on the PR head is a finding. Read its job log as [`shared-ci.md`](shared-ci.md) says. Fix the cause. These rules apply to the other checks:

- Skip a pending check. Name it in your final comment. Skip the checks named `Fix review`: they are this run.
- If a code change cannot fix a failure (infrastructure, a flaky job, a missing secret), change no code. Name it for a person in your final comment.

## The fix

Never edit a hand-back path ([`HAND_BACK`](../../.claude/rules/topics/scope.md#hand-back)). If a finding needs no code or plan change, or a hand-back path, leave its thread for a person. Name each hand-back finding for a local session in the final comment.

If a fix changes a [design system input](../../design/CANVAS.md#changing-the-design-system), follow the [design-system rule](../../.claude/rules/topics/scope.md#design-system). Name each step that it leaves for a local session in the final comment.

Do these steps in order. The push starts the next review, so it comes last:

1. Fix the findings. Run the checks that the [checks-per-run table](../../.claude/rules/topics/tests.md#checks-per-run) gives a fix review.
2. Stage the fixes (`git add -A`). Run `npm run hand-back:check -- origin/<headRefName>`. Undo each change that it lists. Commit.
3. Reply on each thread. Write "Fixed in <sha>." for a fix. Give the reason for a thread that you judged wrong or left for a person. Run `npm run review:threads -- reply <n> <thread id> <<'EOF'` with the text below.
4. Resolve each thread that you fixed or judged wrong (`npm run review:threads -- resolve <n> <thread id>`). Leave a thread for a person open.
5. If the work changed, update the PR title and body ([title-and-body rule](../../.claude/rules/topics/pull-requests.md#title-and-body)).
6. Post the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment).
7. Push to the PR branch.

If the push fails, do these steps:

1. Run `git fetch origin`.
2. Run `git merge origin/<headRefName>`.
3. Run the checks again.
4. Push once more.

- If the merge fails, run `git merge --abort`. Push nothing. Post the failure comment.
- If the second push fails, post the failure comment.

The failure comment says that the fixes are not on the branch, and why.
