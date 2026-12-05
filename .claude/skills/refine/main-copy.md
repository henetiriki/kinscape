# A copy of `main`

`SKILL.md` links here. The skill reads each repo fact from a copy of `origin/main`, not from the checked-out branch.

Do none of these in the checkout:

- switch the branch;
- reset;
- stash;
- edit a file.

The one exception is the pull of _Start_ step 2.

## Start

Do these steps before the first question of each mode:

1. Run `git fetch origin main`. If it fails, say one line with the error and the date from `git log -1 --format=%cs origin/main`. Then continue. Keep the start commit: `git rev-parse origin/main`.
2. Make the copy:
   - The checkout is "main with no change" if `git branch --show-current` prints `main` and `git status --porcelain` prints nothing. An untracked file is a change. For such a checkout, keep the old commit: `git rev-parse HEAD`. Then run `git pull --ff-only origin main`. Use the checkout as the copy.
   - In each other case, or if the pull fails, make a new folder in the scratchpad. Run `git archive origin/main | tar -x -C <folder>`. If the checkout has `node_modules`, run `ln -s <checkout>/node_modules <folder>/node_modules`.
3. Read each repo fact from the copy. Run each dry run in a scratch copy, never in the checkout. If the copy is the checkout, make a scratch copy as step 2 says. If a dry run needs `node_modules` and the copy has none, write `Not checked: no node_modules`. Never run `npm ci` or `npm install` in a scratch copy: the link writes into the checkout.
4. Find the loaded files that differ from the copy. The paths are `.claude/skills/refine`, `.claude/rules`, `AGENTS.md` and `CLAUDE.md`:
   - After a pull, run `git diff --name-only <old commit> HEAD -- <paths>`.
   - In each other case, run `git diff --name-only origin/main -- <paths>`. Then run `git ls-files --others --exclude-standard -- <paths>`.

   For each file in the output, do these steps:
   - If the copy has the file, read it from the copy. Follow the new text.
   - If the copy has no such file, do not follow its loaded text.

   Name the files in one line, such as "Read 2 changed files from main: SKILL.md, plans.md. Not on main: old.md". Do not stop.

## Step 8

`SKILL.md` step 8 does these steps:

1. Run `git fetch origin main`. If it fails, say one line as _Start_ step 1 says. Use the start commit. Then continue.
2. If `git rev-parse origin/main` differs from the start commit, do these steps:
   - Make a new copy, as _Start_ step 2 says.
   - List the new commits with `git log --oneline <start commit>..origin/main`.
   - Run `git diff --name-only <start commit> origin/main`. For each file in the output that the draft cites, read its facts from the new copy. Ask about each changed fact as a check-round question.
   - Keep the new commit as the start commit.

Then `SKILL.md` step 8 runs the Spec checks on the copy.
