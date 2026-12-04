# Git rules

## Branches

- Work on a branch. The [item-types table](plans.md#item-types) gives its name.
- Before you change anything, check that the change belongs on the checked-out branch.
- For a new branch, run `git fetch origin main` and branch from `origin/main`.
- Put worktrees in `.claude/worktrees/`.

## Commit messages

Write a branch commit as `<type>(<id>): <what changed>`. `<id>` is the id from the item-types table, such as `SC.17`, `B1274` or `C1297`.

| Type     | Use it for                                                                                 |
| -------- | ------------------------------------------------------------------------------------------ |
| `plan`   | Plan-only change. The [plan PR flow](plans.md#plan-pr-flow) gives draft and approval texts |
| `feat`   | Code that a Spec or Chore adds                                                             |
| `chore`  | Process, workflow or budget work of a Chore                                                |
| `design` | A board, the canvas copy or `design/canvas/VERSION`                                        |
| `fix`    | Fix for a review finding or failed check                                                   |
| `build`  | A built plan row                                                                           |
| `docs`   | Docs-only change                                                                           |
| `test`   | Test-only change                                                                           |

A branch commit can also be `<id>: <what changed>` with no type, such as `B.1307: fix the Approve job sparse checkout`.

Only a bot writes a bare `chore: <text>`:

- `chore: export and render design snapshots` (`design-agent-shots.yml`);
- `chore: update repo action pins` (`actions-pin-update.yml`);
- `chore: bump …` (Dependabot).

The squash commit on `main` is the PR title ([title and body](pull-requests.md#title-and-body)) and `(#<n>)`, such as `C.1297: <title> (#1315)`. A revert keeps the `Revert "<title>" (#<n>)` text of GitHub.

## Hooks, push and merge

- Never use `--no-verify`. If a hook fails, fix the code.
- Never push to `main`. Never merge a PR. Never deploy to production.
- In a fix review or a conflict resolution, never rebase. Never force-push.
