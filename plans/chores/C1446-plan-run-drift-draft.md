# Plan: C1446: A plan run with drift opens the draft plan PR

- **Spec:** #1446
- **Requirement IDs:** none
- **Status:** approved

## Approach

`refresh.md` › _Plan run_ step 5 stops a plan run on any drift. Each answer can open new drift, so a Spec needs one refine round for each part. The too-big rule also stops a run whose diff will pass the line cap, but the tech lead accepted the size on #1415 and #1416.

This Chore lets a plan run continue past drift, and lets the approving review answer an open decision with its recommended option. The tech lead builds every row in a local session (D4).

- A plan run with drift that has no Blocking item, and a recommended option for each item, opens the draft plan PR.
- A plan run with a Blocking item, or an item with no recommended option, still pushes nothing.
- The line cap no longer stops a run or a build. A plan run writes a size decision. A build with no accepted size writes a "Big:" line.
- `approve` in `scripts/approve-plan.mts` records `**Answer: A** (@<login>, recommended)` for each open decision that the review does not answer. A Blocking decision, or one with no `Recommended:` letter, stays open.

## Decisions

D1 to D5 are the drift decisions of the plan run on #1446. The tech lead answered them there: D1 A, D2 A, D3 A, D4 A, D5 B. D6 is the only decision of this plan (D2).

This plan reverses [C1236 D1](C1236-plan-run-full-draft.md) (step 5: push nothing) for a run with no Blocking item. [C1294](C1294-plan-run-keeps-draft.md) kept that wording.

**D6 · The missing-components rule after the size change** · Decides: Tech lead

The line cap no longer stops a build. `scope.md` › missing-components still uses the cap to decide whether a missing component gets its own Spec.

- **A.** Leave the rule as it is. No new words.
- **B.** Align it with the size decision. About 40 more words, and one test.

**Answer: A** (@tech-lead)

## Alternatives considered

The drift decisions D1 to D5 on #1446 hold the other options.

## Files that change

| File                                         | New / changed | What                                                                                                                                                                                                                                        |
| -------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plans/chores/C1446-plan-run-drift-draft.md` | New           | This plan                                                                                                                                                                                                                                   |
| `.github/agent/refresh.md`                   | Changed       | _Plan run_: step 4 does one of two things (continue, or stop). The closing line is for a run that stops. The plan numbers its own decisions after the highest drift item                                                                    |
| `.claude/rules/topics/scope.md`              | Changed       | stale-facts: a plan run with drift that continues does not stop and changes no status label. too-big: the word budget stops; the line cap gives a size decision and a "Big:" line, and stops no build. Only a secret blocks a Chore plan PR |
| `.claude/rules/topics/plans.md`              | Changed       | Plan PR: the approving review records the recommended option of each open decision that it does not answer                                                                                                                                  |
| `.github/workflows/claude-plan.yml`          | Changed       | The prompt line about a Chore names only a secret                                                                                                                                                                                           |
| `scripts/approve-plan.mts`                   | Changed       | `approve` records the recommended answers (D1)                                                                                                                                                                                              |
| `scripts/agent-approve.mts`                  | Changed       | Header comment only: the approval commit holds the recommended answers                                                                                                                                                                      |
| `scripts/word-count.mts`                     | Changed       | Raise the budget of each changed file by no more than the words that the change adds                                                                                                                                                        |
| `scripts/__tests__/approve-plan.test.ts`     | Changed       | Change the inputs of each test that relies on an open decision with a `Recommended:` line. Add cases for the new answers                                                                                                                    |
| `scripts/__tests__/agent-approve.test.ts`    | Changed       | Add a case: the approval commit holds the recommended answers. Change the inputs of each test that relies on such an open decision                                                                                                          |
| `scripts/__tests__/load-agent-files.test.ts` | Changed       | Change the tests of the old _Plan run_ step 5, the closing line and the stale-facts stop. Add tests for the size decision, the "Big:" line, the `claude-plan.yml` line and the `plans.md` sentence                                          |
| `scripts/__tests__/word-count.test.ts`       | Changed       | Change the pinned budgets of `scope.md` and `refresh.md` to the new values                                                                                                                                                                  |

The first four rows after the plan are hand-back paths. The tech lead builds them in this session (D4).

## Order of work

1. Script rows, test first:
   1. In `approve-plan.test.ts`, write a test: an open, non-Blocking decision with `Recommended: A` and no answer gets `**Answer: A** (@alex, recommended)`. Run it. Paste the failing line in the PR Evidence.
   2. Add `recommend` to `scripts/approve-plan.mts`. It runs after `record`, before the list of open decisions. It builds `Answer` objects, with `for the PO` when the head has `Decides: PO`, and passes them to `record`. Reuse `findBlocks` and `record`. It skips these blocks:
      - a block that has an answer;
      - a block with `**Blocking**`;
      - a block with no letter, or a letter that is not an option.
   3. Change the inputs of the old tests that now approve. Add the new cases.
   4. Change the header comment of `agent-approve.mts`. Add its test.
2. Doc rows: `refresh.md`, `scope.md`, `plans.md`, `claude-plan.yml`. Keep each of these anchors:
   - `stale-facts`;
   - `too-big`;
   - `missing-components`.
3. Change and add the tests in `load-agent-files.test.ts`.
4. Count the words of each changed file before and after. Raise its entry in `scripts/word-count.mts` by no more than the difference.
5. Run the checks of the checks-per-run table for `build-local`. Run `scripts/ci-container.sh e2e` and `scripts/ci-container.sh design:check`.
6. Run the ready check. Run `gh pr ready` unless the session wrote a "Big:" line.

## Risks

- An approval commits answers that the reviewer did not type. A wrong `Recommended:` letter becomes an answer. A Blocking decision and a decision with no letter stay open, and the Answer line says `recommended`.
- A local plan-mode approval does not run `approve`. The session records each answer, as now.
- Unlikely case: prose that starts a line with `Recommended:` inside a decision block. Likelihood: low. Cost of a fix: low.

## Proof

| Acceptance check                                                                           | Proven by                                                   |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| A plan run with drift, no Blocking item and a recommended option for each continues        | `load-agent-files.test.ts`: `refresh.md` _Plan run_         |
| The comment has the `Open decisions:` line, and no "The run pushed nothing" line           | `load-agent-files.test.ts`: `refresh.md`, `claude-plan.yml` |
| The plan numbers its own decisions after the highest drift item (D2)                       | `load-agent-files.test.ts`: `refresh.md`                    |
| A Blocking item, or an item with no recommended option, stops the run                      | `load-agent-files.test.ts`: `refresh.md`                    |
| A Bug that does not reproduce still stops at once, with no draft                           | `load-agent-files.test.ts`: `scope.md` stale-facts          |
| A plan run over `CAP` writes a size decision and opens the plan PR; a Chore over `CAP` too | `load-agent-files.test.ts`: `scope.md`, `claude-plan.yml`   |
| No build stops for `CAP`; with no accepted size it writes a "Big:" line (D5)               | `load-agent-files.test.ts`: `scope.md`                      |
| `approve` records `(@<login>, recommended)`, and `for the PO` for a PO decision (D1)       | `approve-plan.test.ts`                                      |
| A Blocking decision, or one with no letter, stays open: "No answer yet for …"              | `approve-plan.test.ts`, `agent-approve.test.ts`             |
| `npm test` passes with 100% coverage, `npm run words` passes, and each other check passes  | The checks of the build                                     |

## Out of scope

- The unblock run.
- `docs/how-we-work.md` › Decisions.
- A plan-mode approval in a local session.
- The `size: accepted` label. A collaborator adds it.

## Deviations

- `scripts/__tests__/word-count.test.ts` pins the budgets of `scope.md` (950) and `refresh.md` (616). It joins the _Files that change_ table. `plans.md` fits its budget, so it has no raise.
- Fix review of #1449, answered by the tech lead: `recommend` also leaves open a decision that holds `**Blocking**` in any line, and a decision that starts "If D<k> is the recommended option" when the review answers D<k> with another option.
- Fix review of #1449, answered by the tech lead: `scripts/agent-approve.mts` stops the approval for a decision whose latest review line starts with `D<n>` and is no answer (`D2 B`). `agent-approve.mts` is no longer a comment-only row.
- Fix review of #1449: `scope.md` stale-facts names the Bug stop first, as the #1446 Constraint says.
