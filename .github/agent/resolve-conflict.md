# Resolve a conflict

The caller names the PR. Someone added the `resolve-conflict` label. Merge `main` into its branch.

Your first command is `gh pr view <n> --json title,body,headRefName`. The plan the body links says what the PR is for.

## The merge

- Run `git fetch --unshallow origin main`. The checkout has one commit, so git can't find where the branch left `main`.
- Run `git ls-files -v`. A file with `S` in front is a copy of `main`'s rule file, and it stops the merge if `main` changed it.
- Run `git diff --name-only origin/main...HEAD` for the PR's files, and `git diff --name-only HEAD...origin/main` for the files of `main`.
- If both lists hold an `S` file, push nothing. Name each such file for a local session: the next step would load the PR's copy of it.
- For each `S` file that only `main` changed, run `git update-index --no-skip-worktree -- <file>`. Then run `git checkout -- <file>`.
- Never edit a hand-back path ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)).
- Run `git merge --no-commit --no-ff origin/main`.
- Run `npm run hand-back:check -- --merge origin/main`. If it lists a path, run `git merge --abort`. Push nothing. In your comment, name each listed file for a local session.
- If git says "Already up to date", push nothing. Say so in your comment.
- Resolve each conflict so that both sides keep what they meant: the PR's change, and what `main` changed since. To learn what each side meant, run `git log HEAD..origin/main` and read the PR's plan.
- Never merge a file under `design/canvas/project/ds/kinscape/` by hand. After you resolve the other conflicts, do these steps ([design-system rule](../../.claude/rules/topics/scope.md#design-system)):
  1. Run `npm run design-system`.
  2. Run `npm run design-system:copy`.
  3. Run `git add -- design/canvas/project/ds/kinscape`.
- Never merge `data/boundaries/1652.geojson` by hand: `npm run map:shapes` writes it from `data/shapes/` and the basemap. If it has a conflict, or `data/shapes/` changed on both sides, do these steps after you resolve the other conflicts:
  1. Run `npm run map:shapes`.
  2. Run `npm run validate:boundaries`.
  3. Run `git add -- data/boundaries/1652.geojson`.
- If you can't tell which side is right for a hunk, run `git merge --abort`. Push nothing. In your comment, name each file and hunk, and say why.

## The checks

- Run the checks that the [checks-per-run table](../../.claude/rules/topics/tests.md#checks-per-run) gives a conflict resolution.
- If a check fails because of the merge, fix it only if the fix stays within the PR's plan. If not, run `git merge --abort`. Push nothing. Say why.

## The push

Run `git add -u`. Then run `npm run hand-back:check -- --merge origin/main` again. If it lists a path, a fix edited it: abort as above. If it lists none, run `git commit --no-edit`. Then run `git push`. The push starts the PR's checks.

End with the [final comment](../../.claude/rules/topics/pull-requests.md#final-comment).
