# Plan: C1332: /refine reads latest main before the first question, and offers a status after a draft Spec's refine

- **Spec:** #1332
- **Status:** approved

## Approach

Each changed file is a hand-back path (`scripts/hand-back.mts:42`). The tech lead builds the plan in a local session.

**1. Latest `main` (new file `main-copy.md`).** `SKILL.md` has a budget of 1160 words, and `wc -w` gives 1079 words now. The new steps take about 250 words, so they go in a new file. The new file has the 740-word budget of the skills folder. `SKILL.md` gets two short links to it.

`main-copy.md` has two sections.

_Start._ `SKILL.md` runs it after the model check on line 10, before the mode list. Thus the step runs before the first question of each mode, and before the skill reads a mode file. The steps are the four steps of the issue, with these commands:

1. Run `git fetch origin main`. If it fails, say one line with the error and the date from `git log -1 --format=%cs origin/main`. Then continue. Keep the start commit: `git rev-parse origin/main`.
2. Make the copy:
   - The checkout is "main with no change" if `git branch --show-current` prints `main` and `git status --porcelain` prints nothing. An untracked file is a change. Keep the old commit: `git rev-parse HEAD`. Then run `git pull --ff-only`. Use the checkout.
   - In each other case, or if the pull fails, make a new folder in the scratchpad. Run `git archive origin/main | tar -x -C <folder>`. If the checkout has `node_modules`, link it into the folder with `ln -s`.
3. Read each repo fact from the copy. Run each dry run in a scratch copy, never in the checkout. If the copy is the checkout, make a scratch copy as step 2 says. A dry run with no `node_modules` writes `Not checked: no node_modules`.
4. Find the loaded files that differ from the copy. The paths are `.claude/skills/refine`, `.claude/rules`, `AGENTS.md` and `CLAUDE.md`:
   - After a pull, run `git diff --name-only <old commit> HEAD -- <paths>`.
   - In each other case, run `git diff --name-only origin/main -- <paths>` and `git ls-files --others --exclude-standard -- <paths>`.

   For each file in the output, read it from the copy. Follow the new text. Name the files in one line, such as "Read 2 changed files from main: SKILL.md, plans.md". Do not stop.

_Step 8._ `SKILL.md` step 8 replaces "Run `git fetch origin main`" with a link to this section. The section does these steps:

1. Run `git fetch origin main`. If it fails, say one line as Start step 1 says. Use the start commit. Then continue.
2. If `git rev-parse origin/main` differs from the start commit, do these steps:
   - Make a new copy, as Start step 2 says.
   - List the new commits with `git log --oneline <start commit>..origin/main`.
   - Run the Spec checks on the new copy.
   - For each file that the draft cites, check `git diff --name-only <start commit> origin/main`. Ask about each changed fact as a check-round question.
   - Keep the new commit as the start commit.

`SKILL.md` step 8 then runs the Spec checks "against the copy" in place of "against `origin/main`". `SKILL.md:63` and `evidence.md:11` do not change (#1332 D1).

**2. A status label (`filing.md`).** Write step 7 already reads the labels, and it asks about `status: draft` when a plan file or an open plan PR exists. Step 7 gets a second case for the other Specs. In `spec` mode, the skill asks the label question of the issue if each of these holds:

- The edit of step 3 worked.
- The issue has `status: draft`.
- Read step 3 found no plan file, and Read step 4 found no open plan PR.
- Links step 2, run again after Write step 6, shows no open blocker.

Links step 2 lacks the state of a blocker. Its query gets `state` in the `blockedBy` nodes. The question has the three options of the issue, in the order of the issue (#1332 D2). The skill judges "changes what the user sees" from the Behaviour and UX box, as `docs/how-we-work.md:8` says. After the answer, the skill swaps the label with `gh issue edit <n> --remove-label 'status: draft' --add-label '<label>'`. "Keep `status: draft`" changes nothing.

`chore.md` follows Write too, so the case starts "In `spec` mode". `slice-intent.md` follows only Write steps 2 to 5, so it does not get the question.

## Alternatives considered

- **Raise the `SKILL.md` budget in `scripts/word-count.mts`.** The issue names no budget change, and `SKILL.md` would grow by a quarter. A new file keeps the budget.
- **`git worktree add` in place of `git archive`.** A worktree writes to the checkout's `.git` folder, and the issue names `git archive`.
- **A new Write step 8 for the label.** Step 7 already reads the labels and the plan file, so a second case in step 7 reads each fact once.

## Files that change

| File                                     | New / changed | What                                                                                                |
| ---------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| `.claude/skills/refine/main-copy.md`     | New           | Sections _Start_ and _Step 8_                                                                       |
| `.claude/skills/refine/SKILL.md`         | Changed       | A link to _Start_ after line 10. Step 8 links to _Step 8_ and runs the Spec checks against the copy |
| `.claude/skills/refine/filing.md`        | Changed       | Links step 2 query reads the blocker `state`. Write step 7 gets the label case                      |
| `scripts/__tests__/refine-skill.test.ts` | Changed       | New cases pin the _Start_ link, the `blockedBy` `state` and the label case                          |

## Order of work

1. Write `main-copy.md`.
2. Edit `SKILL.md`.
3. Edit `filing.md`.
4. Run `npm run words` and `npm run format:check`.
5. Do the dry runs of _Proof_ in a throwaway clone in the scratchpad. Its `origin` is a local bare copy of the repo, so a test can move `main` or break the fetch.

Each row is a hand-back path. Thus no CI build runs. The tech lead builds each row in a local session.

## Risks

- **Unlikely case: a local `main` with a commit that `origin/main` lacks.** The failure: `origin/main` did not move, so `git pull --ff-only` works, and the skill reads a fact that is not on `main`. The likelihood: low, because the [git rules](../../.claude/rules/topics/git.md#branches) put each change on a branch. The cost of a fix: one check that `HEAD` equals `origin/main` after the pull. The plan builds no check.
- **A scratch copy uses the `node_modules` of the checkout.** On a branch with other packages, a dry run can use other versions than `main`. The risk is low: most dry runs read files or run a script with no new package.
- **A pattern file that changed on `main`.** The files in `.claude/rules/` other than `topics/` are links to `docs/patterns/`, so `git diff` does not name a change to the target. Claude Code loads those files only when a session reads a matching path, not before the skill runs.
- **The word budgets.** `filing.md` has 1159 words by `wc -w`, of a budget of 1290. The label case adds about 90 words. Step 4 of _Order of work_ checks each budget.

## Proof

`refine-skill.test.ts` pins the new skill text. Each check is also a `/refine` run in a local session by the tech lead. The PR Evidence holds the lines that each run printed.

| Acceptance check                      | Proven by                                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| A branch with other refine files      | `/refine chore` on a branch of the clone that edits `chore.md`: the "Read 1 changed file from main" line, and facts from a scratch copy |
| Clean `main`                          | `/refine chore` on a clean `main` of the clone that is a commit behind: the pull runs before the first question                         |
| `main` with an uncommitted change     | `/refine chore` on `main` of the clone with an edit: a scratch copy, and `git status` shows the same edit after the run                 |
| The fetch fails                       | `/refine chore` with `origin` set to a missing path: the one line with the error and the date, and the run goes on                      |
| `main` moved after the first question | A commit to the bare copy after Q1: step 8 lists it, checks the new copy and asks about the changed fact                                |
| The label question on a draft Spec    | `/refine spec` on a draft Spec with no blocker, plan file or plan PR: the question, and the label after the answer                      |
| No label question                     | `/refine spec` on a Spec with a plan file, and a run where the user declines the edit: no question                                      |
| `npm run words` passes                | `npm run words` output                                                                                                                  |

## Out of scope

- The Bug and Chore labels: `slice-intent.md:62` and `chore.md:51` do not change.
- `SKILL.md:63` and `evidence.md:11` (#1332 D1).
- A guard for a local `main` with an extra commit (_Risks_).

## Deviations

- `main-copy.md` runs `git pull --ff-only origin main`, not a bare `git pull --ff-only`. The global `branch.autosetupmerge` is `false`, so a new clone's `main` has no upstream, and a bare pull fails.
- `scripts/__tests__/refine-skill.test.ts` reads the skill text. Its step 8 case expects `git fetch origin main`, so `SKILL.md` step 8 names the command in its link line. New cases pin the new text.
- The _Step 8_ section has no step for the Spec checks. `SKILL.md` step 8 runs them on the copy, so the checks run once.
- The _Proof_ runs used the `main-copy.md` commands in a throwaway clone, not `/refine`. The skill has `disable-model-invocation`, so a session cannot start it. The session did not run the label question: it edits a GitHub issue.
- _Start_ step 4 does not follow a loaded file that the copy lacks, and names it as "Not on main".
- _Start_ step 3 forbids `npm ci` and `npm install` in a scratch copy, because the `node_modules` link writes into the checkout. The tech lead chose this fix.
