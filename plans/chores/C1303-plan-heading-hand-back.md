# Plan: C1303: A plan-run comment starts with its plan PR, and each partial build gets the hand-back label

- **Spec:** #1303
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

`scripts/hand-back.mts` gets `.claude/skills/**` in `HAND_BACK`, and a second test for each path in a plan's _Files that change_ table: `isDesignInput`. That test matches `design/kinscape.tokens.json`, each `DESIGN_FILES` path, each `design/source/kse-*.svg` and each font file that `app/layout.tsx` loads (D1). The script imports `DESIGN_FILES` and `fontFiles` from `lib/design/system.mts`, so the list has one home. `run` takes the text of `app/layout.tsx` as a new argument, and the main block reads it from the base checkout. The diff check stays on `HAND_BACK` only, as What to change 3 says. The prompt of `claude-plan.yml` gets the comment heading. `build.md` and `plans/README.md` each get one rule sentence.

## Decisions

**D1 · Which path names a font file** · Decides: Tech lead

`scripts/design-system.mts` copies each font from a `path` literal of `app/layout.tsx`, such as `../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2`. Git does not track `node_modules/`, so a plan that changes a font names `app/layout.tsx` or `package.json`. Which table path gets the label?

- **A.** The repo-root path of each font file, such as `node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2`. A plan that names only `app/layout.tsx` gets the label from the `build.md` step. Cost: no more than the issue asks.
- **B.** A, and also `app/layout.tsx`. A layout change with no font change also gets the label, so fix-review and resolve-conflict skip that PR. Cost: one more pattern and test.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · One plan-run comment or two** · Decides: Tech lead

A plan run with no drift posts the refresh comment of `refresh.md` step 5, and a comment with the plan PR link. What to change 1 says "start the issue comment" with `## Plan: draft PR #<pr>`.

- **A.** One comment. It holds the heading, the `Open decisions:` line, the related-issues line, then the `## Refreshed` part and the Spec-check lines. The run posts it after it opens the plan PR. Cost: one more prompt sentence.
- **B.** Two comments: the refresh comment first, then a plan comment that starts with the heading. Cost: none.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Text that says the label means a hand-back path** · Decides: Tech lead

Two readers say that the label marks a hand-back path. The label description in `scripts/github/labels.sh` is "It changes a hand-back path: the tech lead builds that part". The top comment of `.github/workflows/claude-hand-back.yml` says the same. After this Chore, a design system input and a partial build also get the label.

- **A.** Reword both: the description becomes "A local session builds a part of this PR". Cost: the workflow row is a hand-back row. The tech lead runs `scripts/setup-github.sh` after the merge, or `scripts/check-github.sh` fails on the description.
- **B.** Reword the workflow comment only. Cost: one hand-back row; the description stays wrong for the new cases.
- **C.** Reword neither. Cost: none; both texts stay wrong for the new cases.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Add the design system inputs to `HAND_BACK`. The Constraints forbid it: CI builds those rows.
- Copy the `DESIGN_FILES` list into `hand-back.mts`. The code rules forbid a second copy of a constant.
- Read `app/layout.tsx` when the module loads. `agent-approve.mts` and `pr-checks.mts` import the module, so each would read a file that it does not use.

## Files that change

| File                                     | New / changed            | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/__tests__/hand-back.test.ts`    | changed                  | Add `.claude/skills/**` to the `HAND_BACK` list test and `SAMPLES`. Move `.claude/skills/refine/SKILL.md` from the "is not a hand-back path" list to the hand-back list. New `run` tests: a label for a plan that names `.claude/skills/refine/spec.md`, `design/kinscape.tokens.json`, `design/topics/map.md`, a font file (D1) or `design/source/kse-birth.svg`. No label for a plan that names only `lib/design/bundle.mts`. Each `run` call passes the layout text |
| `scripts/hand-back.mts`                  | changed                  | `.claude/skills/**` in `HAND_BACK`. New export `isDesignInput(path, fonts)`. `run` takes the layout text and checks each plan path with `isHandBack` or `isDesignInput`. The main block reads `app/layout.tsx`. Update the header comment                                                                                                                                                                                                                              |
| `.github/workflows/claude-plan.yml`      | changed (hand-back path) | Prompt: "If you open a plan PR, start your comment with `## Plan: draft PR #<pr>`. Under it, write `Open decisions: D<k> to D<m>.` or `Open decisions: none.`" If D2 is A, add one sentence that puts the refresh lines in the same comment                                                                                                                                                                                                                            |
| `.github/agent/build.md`                 | changed                  | New step before step 8: "If this run leaves a row or a step for a local session, run `gh pr edit <n> --add-label hand-back`."                                                                                                                                                                                                                                                                                                                                          |
| `plans/README.md`                        | changed                  | Hand-back: the script also labels a PR whose plan names a design system input. A build that leaves a row or a step for a local session adds the label. Cut words in the same paragraph to keep the budget                                                                                                                                                                                                                                                              |
| `.github/workflows/claude-hand-back.yml` | changed (hand-back path) | If D3 is A or B: the top comment names the design system input                                                                                                                                                                                                                                                                                                                                                                                                         |
| `scripts/github/labels.sh`               | changed                  | If D3 is A: the `hand-back` description and its comment line                                                                                                                                                                                                                                                                                                                                                                                                           |

## Order of work

1. Write the new `hand-back.test.ts` tests. See each fail on the behaviour.
2. Change `scripts/hand-back.mts`. Run the test file.
3. Edit `build.md`, `plans/README.md` and, if D3 is A, `labels.sh`. Run `npm run words`.
4. The CI build stops there and keeps the PR a draft. The `claude-plan.yml` row, and the `claude-hand-back.yml` row if D3 is A or B, are hand-back rows. The tech lead builds them in a local session.

## Risks

- `claude-hand-back.yml` runs the script with no `npm ci`. The new import of `lib/design/system.mts` loads only if its import chain uses Node built-ins and repo files. Today it does (`bundle.mts`, `css.mts`, `dtcg.mts`, `roles.mts`, `contrast.mts`). A later package import there makes the label job fail red. The build checks the chain with `git grep -n "^import"` before it pushes.
- `plans/README.md` and `build.md` are near their budgets. The build cuts words in the same section so that no budget rises (check 7).
- With the `.claude/skills/**` pattern, `agent-approve.mts` starts no build for a plan whose rows are all skill files. That is the hand-back rule.

## Proof

| Acceptance check                             | Proven by                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1. The prompt holds the three texts          | `git grep -n -e "## Plan: draft PR #<pr>" -e "Open decisions: none." .github/workflows/claude-plan.yml`, pasted in the PR |
| 2. Label for `.claude/skills/refine/spec.md` | New test in `hand-back.test.ts`                                                                                           |
| 3. Label for each design system input        | New tests in `hand-back.test.ts`                                                                                          |
| 4. No label for `lib/design/bundle.mts`      | New test in `hand-back.test.ts`                                                                                           |
| 5. `build.md` step                           | Review of the diff                                                                                                        |
| 6. `plans/README.md` › Hand-back             | Review of the diff                                                                                                        |
| 7. Budgets                                   | `npm run words`; the diff of `scripts/word-count.mts` is empty                                                            |

## Out of scope

- `.github/agent/refresh.md` (Constraints).
- A diff check for design system inputs: What to change 3 names the plan table only.
- `CONTROLS`, `cards.mts`, `samples.mts` and `states.mts`: the `build.md` step gives their label.

## Deviations

- `build.md` step 8 is the new step, so the old steps 8 and 9 are now 9 and 10.
- `build.md` also cuts words to keep its budget:
  - Hand-back steps 1 and 2 lose "Edit no hand-back path." The Rules section keeps that rule.
  - Step 5 loses "the" before "work".
  - Step 10 says "Say what you did and what failed" in place of "Say what you did. If a check failed, say what blocked you."
- `plans/README.md` keeps its budget with small cuts in the intro, in _Hand-back_ and in _Design system_. _Hand-back_ keeps the sentence "If there is no plan PR, comment the reason on the issue".
- `hand-back.mts` also exports `fontPaths(layout)`, which turns the `path` literals into repo-root paths.
- `run` takes a function that reads `app/layout.tsx`, not its text. It reads the file only when the PR changes a plan. A failed read is logged and the run exits 1. The tech lead chose this fix for the unlikely case that the base commit has no layout file.
