# Local PR steps

1. Run `gh pr view <n> --json title,body,headRefName,labels,isDraft,state,files`. If the PR is not open, stop.
2. Run `git status --porcelain`. If it prints a line, stop. Change nothing.
3. Run `git fetch origin <branch>`. Then run `git fetch origin main`.
4. Run the skill's stop checks.
5. Run `git switch <branch>`. Then run `git pull --ff-only origin <branch>`.

Rules for every step:

- Run each `git push`, `git pull`, `git fetch` and `gh` command alone.
- Run `git push origin <branch>`, not a bare `git push`. A bare push writes an upstream to `.git/config`, which the sandbox denies.
- Run `e2e` and each `design:*` command only as `scripts/ci-container.sh <npm script>`, from the project root. Put each extra argument after the script name, as in `scripts/ci-container.sh design:check -g "design: Map"`. The sandbox exclusion matches only this form.
- Do not check Docker before you run the launcher. Do not run `docker info`, `which docker` or a socket check. The launcher checks Docker itself.
- Write a PR body to a file. Pass the file with `--body-file`.
- If a stop needs no decision, report it in the session. Post no PR comment. Examples:
  - a dirty tree;
  - a plan that is not approved;
  - the `fix-review` label.
- If a decision is for the tech lead, ask in the session. Post no decision to the PR as a comment or an open question. This replaces each line of the agent file that says one of these:
  - "comment why";
  - "ask in the PR";
  - "reply that it is for a person".
