# Plan: C1711: Run resolve conflict on a hand-back PR, as fix review does

- **Spec:** #1711
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

The `hand-back` label says that a local session builds a part of the PR. A conflict can sit outside that part. So the Resolve conflict run starts on each open PR, as Fix review does, and the prompt tells the run to edit no hand-back path.

- `claude-resolve-conflict.yml`: remove `!contains(github.event.pull_request.labels.*.name, 'hand-back')` from `run-name` and `resolve.if`, in one commit. The fork, owner, state and label conditions stay. The header comment drops the two hand-back phrases. The comment above `resolve` says that a `hand-back` PR runs too. The gate (`scripts/agent-gate.mts`) has no hand-back check. A resolve run already has `workflows: write` (`claude-run.yml`).
- `.github/agent/resolve-conflict.md`:
  - Never edit a hand-back path ([`HAND_BACK`](../../.claude/rules/topics/scope.md#hand-back)).
  - If D1 is the recommended option: right after `git merge --no-commit --no-ff origin/main`, run `npm run hand-back:check -- --merge origin/main`. If it lists a path, run `git merge --abort`. Push nothing. Name each listed file for a local session in the final comment.
  - Before `git commit --no-edit`, stage the result and run the check again. If it lists a path, abort as above. This catches a check fix that edits a hand-back path.
- `scripts/hand-back-check.mts`, with D1 A: a `--merge <ref>` mode. It asks git for its own merge of `HEAD` and `<ref>` (`git merge-tree --write-tree`). It lists each hand-back path that is unmerged in the index, or that the index changes against that tree. A clean merge of a hand-back change of `main` matches the tree, so the mode does not list it. The `<ref>` mode stays.
- `.claude/skills/resolve-conflict-local/SKILL.md`: a new skill, built like `fix-review-local`. It follows `resolve-conflict.md` and the steps and rules of `shared-local-pr.md`, with the stop checks as step 4. Stop check 1, if D2 is the recommended option: "If the PR has the `resolve-conflict` label, stop. Change nothing. CI resolves it." Overrides:
  - Resolve a conflict in a hand-back path.
  - Skip the `hand-back:check` steps.
  - Skip `git fetch --unshallow` and the `S` steps: git refuses the flag on a complete clone, and a local checkout has no main copy over a rule file.
  - Ask the tech lead about a hunk where you can't tell which side is right.
  - Run each design system step that `resolve-conflict.md` leaves for a local session.
- If D3 is the recommended option: `docs/building.md` step 6 sends a conflict in a hand-back path to `/resolve-conflict-local <n>`.
- `scripts/doc-links.mts`: the skill and `resolve-conflict.md` join the link cycle of the rule topic files, through the link of `docs/building.md`.

The "Resolve conflict" rows of `pull-requests.md`, `tests.md` and `data.md` stay. The final-comment row says "If it stopped, why", and the list of hand-back files is that reason. A CI role name also covers its local skill (`AGENTS.md`).

## Decisions

D1 to D4 are open drift items from the refresh.

**D1 · How the run tells a hand-back path that `main` changed from one that it edited** · Decides: Tech lead

"What to change" asks for this choice. `hand-back:check -- origin/<branch>` also lists each hand-back path that `main` changes.

- **A.** A `--merge <ref>` mode of `hand-back:check` compares the index with git's own merge (`git merge-tree --write-tree`). The run calls it after the merge and before the commit. It lists a conflict in a hand-back path and a later edit of one. Cost: about 40 lines of script and tests, which CI builds.
- **B.** `resolve-conflict.md` tells the run to match each path of `git diff --name-only --diff-filter=U` against `HAND_BACK` itself. No script. Only the prompt rule guards a check fix.
- **C.** Keep the `<ref>` mode, and accept a staged hand-back path that equals the copy of `main`. A clean merge of two hunks in one rule file equals neither side, so the run aborts it with no reason.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The stop check of `resolve-conflict-local`** · Decides: Tech lead

"What to change" and "How we'll know it's done" say: stop if the PR is ready and has the label. On `main`, `resolve.if` admits a draft too. `fix-review-local` says "ready" because `fix.if` admits no draft.

- **A.** Stop if the PR has the label, a draft too. The build rewords the two sentences of the issue.
- **B.** Stop only on a ready PR. On a draft with the label, CI and the local session merge at the same time.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Update `docs/building.md`** · Decides: Tech lead

Step 6 names `/build-local` and `/fix-review-local` for a `hand-back` PR. "What to change" does not name this file.

- **A.** Add one sentence to step 6 for `/resolve-conflict-local <n>`. CI builds it.
- **B.** Leave the file. No doc names the skill.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · Word budgets** · Decides: Tech lead

`resolve-conflict.md` has the 330-word budget of the `.github/agent/` entry in `scripts/word-count.mts`, and it is close to that now. The new rule adds about 70 words. `fix-review.md` has its own entry of 450. `docs/building.md` is close to its 510.

- **A.** Add a `resolve-conflict.md` entry at 450. If D3 A passes 510, raise that entry by the words of the sentence. Add each value to `word-count.test.ts`.
- **B.** Keep the budgets. Shorten the existing text.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                             | Origin  | New / changed | What                                                                                                                                                                                             |
| ------------------------------------------------ | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.github/workflows/claude-resolve-conflict.yml`  | planned | changed       | Remove the `hand-back` condition from `run-name` and `resolve.if`. Update the two comments. Hand-back path                                                                                       |
| `.github/agent/resolve-conflict.md`              | planned | changed       | The hand-back rule and, with D1 A, the two check steps. Hand-back path                                                                                                                           |
| `.claude/skills/resolve-conflict-local/SKILL.md` | planned | new           | The skill, its stop check (D2) and overrides. Hand-back path                                                                                                                                     |
| `scripts/hand-back-check.mts`                    | planned | changed       | With D1 A, the `--merge <ref>` mode. The header comment names the resolve run                                                                                                                    |
| `scripts/__tests__/hand-back-check.test.ts`      | planned | changed       | The `--merge` mode: a clean change of `main` passes; an unmerged or edited hand-back path fails                                                                                                  |
| `scripts/__tests__/load-agent-files.test.ts`     | planned | changed       | "runs only for the owner’s label…" asserts that `resolve.if` has no `hand-back`. The comment above "the callers" changes. A new test asserts the rule and step order, and the skill's stop check |
| `docs/building.md`                               | planned | changed       | With D3 A: step 6                                                                                                                                                                                |
| `scripts/doc-links.mts`                          | planned | changed       | Add the skill and `resolve-conflict.md` to the `ALLOWLIST` entry of the rule topic files                                                                                                         |
| `scripts/word-count.mts`                         | planned | changed       | With D4 A: the new entry, and the `docs/building.md` limit if needed                                                                                                                             |
| `scripts/__tests__/word-count.test.ts`           | planned | changed       | With D4 A: the new values                                                                                                                                                                        |

## Order of work

1. CI builds the rows that are not hand-back paths ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)). The workflow and agent-file tests fail until step 2.
2. A local session builds the three hand-back rows, and runs the checks.

## Risks

- `git merge-tree --write-tree` exits 1 on a conflict, and `execFileSync` throws on that code. The mode reads the tree id from a status-1 run. The test covers both codes.
- Checked in a scratch repo: after a conflicted merge, the mode lists the unmerged hand-back path and not a hand-back path that merged clean. The mode also adds `git diff --name-only --diff-filter=U`.
- On a `hand-back` PR, a conflict in a hand-back path is common. The run then aborts and names the files, as the Chore asks.
- Unlikely case: a CI run and a local session merge one branch at the same time. Likelihood: low, because the skill stops while the label is on (D2 A), and CI removes the label at its end. Cost of a fix: a gate check on a "Resolving…" comment.

## Proof

| Acceptance check                                                       | Proven by                                                                                 |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A `hand-back` PR with a conflict outside hand-back paths runs          | `load-agent-files.test.ts`: `resolve.if` has no `hand-back`                               |
| A conflict in a hand-back path: abort, push nothing, name each file    | `hand-back-check.test.ts`: the mode lists it; `load-agent-files.test.ts`: the abort steps |
| The run-name, the `if:` and the header comment say the same            | `load-agent-files.test.ts`: `condition()` equals `resolve.if`; review of the comment      |
| `/resolve-conflict-local <n>` follows `resolve-conflict.md` and stops  | `load-agent-files.test.ts`: new test on the skill                                         |
| `npm run words` and the agent-file tests pass                          | `npm run words`, `npm test`                                                               |
| Constraints: owner and fork conditions stay; fix-review workflow stays | `load-agent-files.test.ts`: the `if:` assertions; review of the diff                      |

## Deviations

- The skill says to ask the tech lead about a hunk, in place of the abort step of `resolve-conflict.md`: a local session can ask.
- The skill says to tell the tech lead in the session if the merge or the push fails, as `fix-review-local` does.
- `resolve-conflict.md` stops, before the merge, if the PR and `main` both changed an `S` file. The `S` checkout would load the PR's copy of a rule file into a live CI run ([security.md](../../.claude/rules/topics/security.md#workflows)). It clears the mark only for an `S` file that only `main` changed.
