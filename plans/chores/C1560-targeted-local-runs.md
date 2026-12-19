# Plan: C1560: Local sessions run only targeted e2e and design tests

- **Spec:** #1560
- **Requirement IDs:** none
- **Status:** approved

## Approach

Edit _Checks per run_ in `.claude/rules/topics/tests.md` with the four edits of "What to change":

1. Replace the first two sentences of the local-session paragraph with the **Targeted runs** text.
2. Split the `CI build, build-local` row. Give `build-local` its own row with the text of the issue.
3. Remove the brackets about a local session from the `CI build` row.
4. Write "All of Commands. In a local session, omit `npm run e2e`" in the `Any other run` row.

The `Fix review, fix-review-local` row and the `npm test` runs do not change.

The four edits take `tests.md` past its budget of 600 words (D1). The new paragraph drops the link to [Local container](../../docs/infrastructure.md#local-container) (D2).

## Decisions

D1 is the drift item of the plan run on #1560. D2 is the decision of this plan.

**Reverses a C1402 choice.** [C1402](C1402-seeded-agent-e2e.md) gave a local build the full `e2e` and `design:check` runs. #1560 reverses that choice.

**D1 · The word budget of `tests.md`** · Decides: Tech lead

"How we'll know it's done" says that `npm run words` passes. On `main`, `scripts/word-count.mts` gives `tests.md` a budget of 600 words, and the file has about 598. The four edits of "What to change" add about 53 words, so the file has about 651.

- **A.** Raise the `tests.md` budget in `scripts/word-count.mts` from 600 to 660. Change the pinned value in `scripts/__tests__/word-count.test.ts`. The text stays as the issue gives it. Two more files.
- **B.** Keep the budget. Write shorter text for the `build-local` row and the paragraph, so that the file stays at 600 words. The text then differs from "What to change". No more files.
- **C.** Keep the budget and the issue text. Delete about 55 words from other rules in `tests.md`. The Chore then changes rules that it does not name.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The link to the local container setup** · Decides: Tech lead

The second sentence that edit 1 replaces links to `docs/infrastructure.md` › Local container. That section gives the setup and the Apple Silicon limits.

- **A.** Make `scripts/ci-container.sh` in the new paragraph a link to that section. No more words.
- **B.** Write the paragraph as the issue gives it. The link drops from `tests.md`.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                         | Origin     | New / changed | What                                                                                    |
| -------------------------------------------- | ---------- | ------------- | --------------------------------------------------------------------------------------- |
| `plans/chores/C1560-targeted-local-runs.md`  | planned    | New           | This plan                                                                               |
| `.claude/rules/topics/tests.md`              | planned    | Changed       | _Checks per run_: the four edits of "What to change" (D2). A hand-back path             |
| `scripts/word-count.mts`                     | planned    | Changed       | The `tests.md` budget: 600 → 660 (D1)                                                   |
| `scripts/__tests__/word-count.test.ts`       | planned    | Changed       | `budgetFor`: the pinned `tests.md` value 600 → 660 (D1)                                 |
| `scripts/__tests__/load-agent-files.test.ts` | additional | Changed       | The row assertion names `CI build`, not `CI build, build-local`: edit 2 splits that row |
| `.claude/skills/build-local/SKILL.md`        | additional | Changed       | An override: `build-local` runs the checks of its own row                               |
| `.claude/skills/match-design/SKILL.md`       | additional | Changed       | The `design:check` step runs in the container                                           |

## Order of work

1. CI builds the two `word-count` rows. `claude-hand-back.yml` labels the PR `hand-back`, because `.claude/rules/**` is a hand-back path.
2. The tech lead runs `/build-local` for the `tests.md` row.
3. Count the words of `tests.md` after the edit. If the count is above 660, or below 651, set the budget to the count rounded up to the next 10.
4. Run the checks that the checks-per-run table gives the run. No e2e or design file changes, so the run needs no targeted e2e or design run.

## Risks

- A build in CI before the `tests.md` row merges has a budget of 660 for a file of about 598 words. The budget is a cap, so `npm run words` still passes.

## Proof

| Acceptance check                                                     | Proven by                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `tests.md` gives no local session a full `e2e` or `design:check` run | Review of the `build-local`, `Fix review, fix-review-local` and `Any other run` rows |
| `npm run words` passes                                               | `npm run words` in the build                                                         |
| The CI build and fix review runs do not change                       | Review of the `CI build` and `Fix review, fix-review-local` rows in the diff         |
| `build-local` still runs the full `npm test`                         | Review of the `build-local` row                                                      |

## Out of scope

- The `Fix review, fix-review-local` row.
- `.github/agent/shared-local-pr.md`, `docs/infrastructure.md` and the other skills.

## Deviations

Big: `scripts/__tests__/load-agent-files.test.ts` changes. The plan did not name it. It reads `tests.md` and expected the combined `CI build, build-local` row, which edit 2 splits.

Big: `.claude/skills/build-local/SKILL.md` changes, which alters the scope. Step 3 of `build.md` gave a local build the checks of a CI build. The skill now gives it the checks of the `build-local` row.

Big: `.claude/skills/match-design/SKILL.md` changes, which alters the scope. It ran `design:check` outside the container. It now runs it with the launcher, and has no dev-server step.

The **Targeted runs** paragraph differs from "What to change": it adds "or screen", and it says to give the spec file or the screen to the launcher.
