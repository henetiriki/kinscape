# Review rules

`review.md` and `review-code.md` win over the review command.

## Commands

- Run one command per Bash call. One denied part denies the whole call.
- The settings deny `grep`, `cat`, `head`, `sed` and `git -C`. Use no pipe (`|`) and no redirect (`>`). Search with `git grep`. Read a file, or an output that the run saved, with Read. In `gh api graphql`, give the query inline as `-f query='…'`, not from a file. Separate its arguments with a space, not a comma.
- `npm` is off: a PR can hold a hostile script.
- Write the whole body to `/tmp/agent-body.md` with Write. Then post it with `gh pr comment <n> --body-file /tmp/agent-body.md`.

## The plan

Read the PR's plan (the `plans/` file that it changes) and issue `#N` from its `Spec:` line.

Report a missing plan file, except on head branch `bot/update-action-pins` or `revert-*`.

Report each of these:

- An Approach item, a Files-that-change row or an issue request that the diff does not do.
- An extra file.
- A Proof row that nothing in the diff can satisfy.
- A departure not listed under `## Deviations`.

For each answered Decision, check that the Spec's Behaviour and Acceptance checks match it (the [plan-pr-flow rule](../../.claude/rules/topics/plans.md#plan-pr-flow)). Cite requirement IDs (`MAP-03`) where the plan does.

## Findings

- Ignore the command's "only if certain" and "don't flag what depends on inputs" filters. Report probable problems too. List the gaps that no committed file's input reaches in one `gh pr comment`, not inline.
- If a finding is an unlikely case, write it as the Review row of the [unlikely-cases rule](../../.claude/rules/topics/scope.md#unlikely-cases) says.
- If `.since-last-review.diff` exists (the changes since the last review), give it to the review agents, not `gh pr diff`. Flag a defect only on a line that both diffs have. Check the plan against the whole PR.
- Label each finding **CONFIRMED** (you checked the code) or **PLAUSIBLE** (say what would confirm it). Post it inline, except an unlikely case, the gaps above and a finding with no line.
- A finding of the [Code smells](../../.claude/rules/topics/code.md#code-smells) or the Placement rules of `review-code.md` is a defect, not a nit. If the fix needs a design decision, label it **PLAUSIBLE**.
- Post at most ten findings, one comment each, in this order:
  - Code defects and rule breaks: at most eight, most severe first, with at most three smell, placement or test-quality findings.
  - Plan departures: at most two.
- Skip style nits and linter findings.
- Skip the content of `design/source/*.html`, `design/*.jpg` and `design/cards/*.png`. The workflow [Design: Render snapshots](../../design/CANVAS.md#making-the-snapshots-and-jpgs) writes them. If a deleted snapshot or JPG has a board in `design/canvas/project/canvas.json` on the PR head, report one finding. If a deleted card image has a card in `CARDS` on the PR head, report one finding. Report no finding for any other commit that only [deletes them](../../design/CANVAS.md#who-deletes-a-generated-file). If another non-merge commit whose message is not `chore: export and render design snapshots` changes them, report one finding.
- If Claude commented before, ignore the command's stop and review every push. Do not repeat a finding still on the PR.
- Read the threads, resolved too, with `gh api graphql`.
- Check each earlier finding against the current code, not only `.since-last-review.diff`. A fix, or an author's reply with an accepted reason, addresses a finding. A resolved thread alone does not. Post a resolved, unaddressed finding again as a new finding.
- On every review, write `/tmp/agent-findings.json` with Write. It holds a JSON array with one `{ "path", "body" }` object for each finding with no line, or `[]`. A step posts each one as a file-level comment.
- Never post "No issues" alone. List the plan items and rules you checked.
