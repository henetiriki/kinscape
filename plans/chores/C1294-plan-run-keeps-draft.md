# Plan: C1294: A CI plan run deletes no uncommitted file

- **Spec:** #1294
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

In `.github/agent/refresh.md` › _Plan run_, step 5 loses its first sentence. The step then reads "Push nothing, and open no plan PR." GitHub discards the CI runner after the run, so the draft needs no clean-up. This Chore reverses step 5 of Chore #1236 ([plan](C1236-plan-run-full-draft.md)). In `scripts/__tests__/load-agent-files.test.ts`, the "Plan run" test also asserts that the section does not hold "Delete the local branch". This assertion fails if the sentence returns.

## Alternatives considered

- Change only `refresh.md`, and add no assertion: Acceptance check 1 is then a manual `git grep`, and no test fails if the sentence returns.

## Files that change

| File                                         | New / changed | What                                                                                                                    |
| -------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `.github/agent/refresh.md`                   | changed       | _Plan run_ step 5: delete "Delete the local branch and the plan file."                                                  |
| `scripts/__tests__/load-agent-files.test.ts` | changed       | The test "has the "Plan run" section draft the whole plan, then post one comment" asserts no "Delete the local branch". |

## Order of work

1. Add the `not.toContain('Delete the local branch')` assertion. Run `npm test -- --coverage.enabled=false scripts/__tests__/load-agent-files.test.ts`. See it fail.
2. Edit step 5 in `refresh.md`. Run the test again. See it pass.
3. Run the checks in `AGENTS.md` › Commands.

## Risks

- #1295 rewrites the rules of `.github/agent/` after this Chore. If #1295 deletes step 5, it also deletes the new assertion (its step 3).

## Proof

| Acceptance check                                                                 | Proven by                                                                                     |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1. `git grep` finds no "Delete the local branch"; step 5 reads the kept sentence | The new assertion; `git grep -n "Delete the local branch" -- .github/agent/` output in the PR |
| 2. `npm test` passes; the test still finds "Push nothing, and open no plan PR"   | `load-agent-files.test.ts` › "Plan run" test; `npm test` output                               |
| 3. `npm run words` passes; no budget rises                                       | `npm run words` output; `scripts/word-count.mts` is not in the diff                           |

## Out of scope

- `.github/agent/settings.json` and `.github/agent/refresh-settings.json` (Constraint).
- Other rules of `.github/agent/`: #1295 does them.
