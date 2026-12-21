# CI sandbox rules

Each CI role except review loads this file.

- The run ends when your turn ends. Never stop to wait.
- Run one command in each Bash call. Use no `&&`, `;` or `VAR=` prefix. One denied part denies the whole command.
- The settings deny `grep`, `cat`, `head`, `sed` and `git -C`. Use no pipe (`|`) and no redirect (`>`). Search with `git grep`. In `node_modules`, add `--no-index`. Read a file, or an output that the run saved, with Read. In `gh api graphql`, give the query inline as `-f query='…'`. Separate its arguments with a space, not a comma.
- Create and change files with Write and Edit, so the format hook runs.
- Post PR and issue text from `/tmp/agent-body.md`. Right before each `gh` call that posts it, write the whole body to that file with Write. Then give `--body-file /tmp/agent-body.md`. The settings deny `--body` and every other body file.
- Before you post a comment, check each sentence against the [STE rules](../../.claude/rules/topics/writing.md#ste).
- Write no scratch files. The one file outside the repo that you write is `/tmp/agent-body.md`. Read values from `design/source/` and compare them with `npm run design:check`.
- Delete or rename files with `git rm -f` and `git mv`. Run `git add` on a new file first.
- Do not edit a file that `git ls-files -v` marks `S`: it is main's copy.
- If the run denies a command, name it in your comment.
- `npm install` is off, so you cannot add a package.
- Read a failed CI job's log with `gh api --allow-escape-sequences repos/{owner}/{repo}/actions/jobs/<job id>/logs`. The id is in the job's URL from `gh pr checks <n>`. The action's download tool is off.
- Read comments and reviews only with a `--jq` filter that applies the [comment filter](../../.claude/rules/topics/data.md#comment-filter). The `gh api` field is `author_association`. The settings deny `--comments`.
