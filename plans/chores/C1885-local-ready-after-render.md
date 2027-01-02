# Plan: C1885: Let a local session add ready-after-render when it renders its own PR

- **Spec:** #1885
- **Requirement IDs:** none: a process Chore.
- **Status:** approved

## Approach

The rule goes in the `build-local` row of the draft-state table in `.claude/rules/topics/pull-requests.md`. Step 4 of Changing the design system in `design/CANVAS.md` names the label and the row. No other file holds the rule.

- **Draft state cell of `build-local`.** The cell keeps its sentence. A second sentence follows. If neither condition holds and the session pushed a change to `design/canvas/`, the session runs no `gh pr ready <n>`. It adds `ready-after-render` before it starts Design: Render snapshots, and the render marks the PR ready.
- **Labels cell of `build-local`.** The cell says that the session adds and removes `canvas-lock`, and adds `ready-after-render` only as the draft state cell says.
- **Step 4 of Changing the design system.** After "The session then runs the workflow Design: Render snapshots once.", one sentence says this. Before the run, the session adds `ready-after-render` if the `build-local` row of the draft-state table says so. The sentence names the row in text and has no link: `scripts/doc-links.mts` fails on a link cycle, and `pull-requests.md` links to `design/CANVAS.md`.
- **`.github/agent/build.md`.** No change. Step 3 says "Add `ready-after-render` as step 5 says". Step 5 names the CI build row. No sentence says that only a CI build adds the label. The `build-local` skill replaces step 5 with the `build-local` row (`.claude/skills/build-local/SKILL.md` line 43).
- **Fix review and resolve conflict rows.** No change. Their draft state cell says "Never changes it".
- **`scripts/render-ready.mts`.** The logic does not change. The `finish` job of `.github/workflows/design-agent-shots.yml` runs after each start that `setup` accepts, and `setup` accepts each `workflow_dispatch`. The header comment changes as D2 says.
- **Tests.** `scripts/__tests__/load-agent-files.test.ts` gets assertions that the `build-local` row and step 4 name `ready-after-render`. The existing regexes of the fix review, resolve conflict and CI build rows use ` +` padding, so a wider column keeps them green.
- **Word budgets.** As D1 says.

`.claude/rules/topics/pull-requests.md` is a hand-back path. The tech lead builds its row in a local session. `design/CANVAS.md` is not a [design system input](../../design/CANVAS.md#changing-the-design-system), so no design system step runs.

## Decisions

**D1 · Word budgets of `pull-requests.md` and `design/CANVAS.md`** · Decides: Tech lead

The Chore needs `npm run words` to pass. `scripts/word-count.mts` sets 620 for `.claude/rules/topics/pull-requests.md` and 2210 for `design/CANVAS.md`. The count 2204 for `design/CANVAS.md` is recorded in the C1881 plan; no code reports it. An estimate gives about 15 words left in `pull-requests.md`: `wc -w` less the list marks and the table pipes. The two edits add about 40 and about 20 words. If an edit passes the budget of its file, what does the build do?

- **A.** Raise the limit of that file in `scripts/word-count.mts` and `scripts/__tests__/word-count.test.ts` to the new count, rounded up to the next 10. The run that edits the file makes this change on the same branch. Cost: two lines in each of two files.
- **B.** Shorten other text in the same file to fit. This changes rules that the Chore does not name.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The header comment of `scripts/render-ready.mts`** · Decides: Tech lead

The Chore says that `scripts/render-ready.mts` needs no change. Lines 6 to 7 of its comment say "A CI build that changed design/canvas/ gives its PR the label `ready-after-render`". After this Chore, a `build-local` session also adds the label.

- **A.** Change only the comment: "A build, in CI or in a local session, that changed design/canvas/ gives its PR the label". The code and `scripts/__tests__/render-ready.test.ts` do not change. Cost: one comment line.
- **B.** Change nothing in the script. The comment then names only one of the two roles that add the label.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A new step in `.claude/skills/build-local/SKILL.md`: the skill already follows the `build-local` row, so a second copy of the rule can drift.
- A change to `scripts/render-ready.mts` that checks the start event: the script already marks the PR ready after a good run of each start.

## Files that change

`.claude/rules/**` is a hand-back path, so `claude-hand-back.yml` adds `hand-back`.

| File                                         | Origin  | New / changed | What                                                                                                                                             |
| -------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.claude/rules/topics/pull-requests.md`      | planned | changed       | Hand-back. The two cells of the `build-local` row in the draft-state table                                                                       |
| `design/CANVAS.md`                           | planned | changed       | Step 4 of Changing the design system: one sentence after the run of Design: Render snapshots                                                     |
| `scripts/render-ready.mts`                   | planned | changed       | D2: the header comment only                                                                                                                      |
| `scripts/__tests__/load-agent-files.test.ts` | planned | changed       | New assertions: the `build-local` row and step 4 of `design/CANVAS.md` name `ready-after-render`; `build.md` step 5 still names the CI build row |
| `scripts/word-count.mts`                     | planned | changed       | D1: the limits of `pull-requests.md` and `design/CANVAS.md`, if an edit passes them                                                              |
| `scripts/__tests__/word-count.test.ts`       | planned | changed       | D1: the same limits in the `budgetFor` table                                                                                                     |

## Order of work

1. CI build: the sentence in step 4 of `design/CANVAS.md`, and its assertion in `scripts/__tests__/load-agent-files.test.ts`.
2. CI build: the comment of `scripts/render-ready.mts` (D2).
3. CI build: run `npm run words`. If `design/CANVAS.md` passes its budget, follow D1.
4. Local session (tech lead): the `build-local` row of `pull-requests.md`, and its assertion. If the file passes its budget, follow D1.
5. Both: run the checks of the run. `npm run words` and `npm test` pass.
6. Tech lead: on a test branch, open a draft PR with `ready-after-render`. Run `gh workflow run design-agent-shots.yml --ref <test branch>`. After a good run, the PR is ready and has no label. Record the result in a comment on #1885. Close the PR, and delete the branch.
7. After the merge: the next `build-local` run on a PR that changes `design/canvas/` adds the label before the render and leaves the PR a draft. After a good render, the PR is ready and has no label. Record the result in a comment on #1885.

## Risks

- `scripts/__tests__/rule-copies.test.ts` reads `design/CANVAS.md`. It fails if the new sentence copies a sentence of `pull-requests.md`. Word the two sentences apart.
- `scripts/__tests__/plan-rule-citations.test.ts` reads `design/CANVAS.md`. Write no "rule" with a number after it.
- The label event starts `ci-pr-checks.yml` again (`labeled`). No script but `scripts/render-ready.mts` reads `ready-after-render`, so no result changes. A CI build already adds the label.
- After a failed render, the PR keeps the label and stays a draft. The next good render marks it ready, also after a `fix-review-local` push. A CI build has the same behaviour.
- Unlikely case: a render from an earlier push on the branch waits in the queue of the `concurrency` group. It ends well after the session adds the label, so it marks the PR ready before the session's own run. Likelihood: low, because a push by a person starts no run. Fix: the session checks `gh run list --branch <branch> --workflow design-agent-shots.yml` before it adds the label, at the cost of one sentence and one command.

## Proof

| Acceptance check                                                               | Proven by                                                            |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| The `build-local` row, step 4 and `build.md` agree on who adds the label       | The new assertions in `load-agent-files.test.ts`; review of the diff |
| `npm run words` and `npm test` pass                                            | The two commands, in the Evidence                                    |
| A `build-local` run on a `design/canvas/` PR adds the label and leaves a draft | Order of work step 7; a comment on #1885                             |
| `scripts/render-ready.mts` marks the PR ready after a `workflow_dispatch` run  | Order of work step 6; a comment on #1885                             |

## Out of scope

- A change to the fix review or resolve conflict rows: they never change the draft state.
- A change to `.github/workflows/design-agent-shots.yml` or to the logic of `scripts/render-ready.mts`.
- A board in `design/canvas/`.

## Deviations

- Order of work step 6 (the test-branch render run) moves to after the merge, as the tech lead decided in the review of #1886. The Proof row of `scripts/render-ready.mts` still needs a comment on #1885.
