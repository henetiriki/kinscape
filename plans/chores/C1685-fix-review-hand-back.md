# Plan: C1685: Fix review runs on a hand-back PR

- **Spec:** #1685
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

The `hand-back` label says that a local session builds a part of the PR. It does not say that the review findings are in that part. So the Fix review run starts on each ready PR, and the prompt tells the run to edit no hand-back path.

- `claude-fix-review.yml`: remove `!contains(github.event.pull_request.labels.*.name, 'hand-back')` from the `run-name` and from the `if:` of the `fix` job, in one commit. The existing test keeps the two equal. The draft, fork, owner and label conditions stay. The gate (`scripts/agent-gate.mts`) has no hand-back check, so it needs no change.
- `.github/agent/fix-review.md`: add a short rule to "The fix", before the step list:
  - Never edit a hand-back path (`HAND_BACK` in `scripts/hand-back.mts`, [hand-back rule](../../.claude/rules/topics/scope.md#hand-back)).
  - If a finding needs one, fix the other findings. Leave its thread open for a person, with the reason.
  - In the final comment, name each finding that you left for a local session.
  - If D2 is the recommended option: if a fix changes a [design system input](../../design/CANVAS.md#changing-the-design-system), make the fix. Name steps 2 to 5 for a local session in the final comment, and step 7 if a board shows the change.
- `.claude/skills/fix-review-local/SKILL.md`: the description names a draft PR and the findings that a CI fix review left for a local session. Stop check 1 becomes "If the PR is ready and has the `fix-review` label, stop."
- If D1 is the recommended option: `docs/building.md` steps 4 and 6 say that a fix review runs on a `hand-back` PR. A finding on a hand-back path goes to `/fix-review-local`.

The `fix-review.md` text must not hold the word "claude" outside a link target: the test at `load-agent-files.test.ts` "tells Claude to leave test changes…" checks this.

## Decisions

**D1 · Update `docs/building.md`** · Decides: Tech lead

`docs/building.md` step 4 says "A fork or `hand-back` PR never runs." Step 6 sends each `hand-back` PR to `/fix-review-local`. "What to change" does not name this file. After the change, both sentences are wrong.

- **A.** Change both sentences in this Chore. One more row, which CI builds.
- **B.** Leave them. The doc then contradicts the workflow.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · A fix that changes a design system input** · Decides: Tech lead

"What to change" says that the run fixes the other findings if a finding needs "a step of Changing the design system". Constraint 4 says that the final comment names the canvas step after a fix to a component in `CONTROLS`. Each fix to a component in `CONTROLS` needs steps 2 to 5. So the two parts give different results for one finding. #1684 later moves steps 3 to 5 to CI (value there: a CI run writes the copy).

- **A.** The run makes the code fix. The final comment names steps 2 to 5 for a local session, and step 7 if a board shows the change. Only the `fix-review.md` text of this plan changes.
- **B.** The run leaves the whole finding for a local session, as for a hand-back path. Only the `fix-review.md` text of this plan changes.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Run the fix review only when no finding is on a hand-back path. The workflow cannot see the findings before the model run, so the gate would need a new step. The prompt rule is enough.

## Files that change

| File                                         | Origin     | New / changed | What                                                                                                                                                                                                                                                                                           |
| -------------------------------------------- | ---------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/claude-fix-review.yml`    | planned    | changed       | Remove the `hand-back` condition from `run-name` and `fix.if`. Update the comments at the top and above `fix`. Hand-back path                                                                                                                                                                  |
| `.github/agent/fix-review.md`                | planned    | changed       | The hand-back rule and, with D2, the design system rule. Hand-back path                                                                                                                                                                                                                        |
| `.claude/skills/fix-review-local/SKILL.md`   | planned    | changed       | The description and stop check 1. Hand-back path                                                                                                                                                                                                                                               |
| `scripts/__tests__/load-agent-files.test.ts` | planned    | changed       | The test "runs only for the owner’s label…" asserts that `fix.if` does not hold `hand-back`. A new test asserts the hand-back and design system sentences in `fix-review.md` and the stop check in the skill. The comment above "the callers" names only the resolve-conflict caller as a skip |
| `docs/building.md`                           | planned    | changed       | With D1: steps 4 and 6                                                                                                                                                                                                                                                                         |
| `scripts/hand-back-check.mts`                | additional | new           | Lists each hand-back path that the index changes against a ref. Big: see Deviations                                                                                                                                                                                                            |
| `scripts/__tests__/hand-back-check.test.ts`  | additional | new           | Tests the script                                                                                                                                                                                                                                                                               |
| `package.json`                               | additional | changed       | The `hand-back:check` script                                                                                                                                                                                                                                                                   |

## Order of work

1. CI builds the test and `docs/building.md` rows, as the [hand-back rule](../../.claude/rules/topics/scope.md#hand-back) says. The workflow test fails until step 2.
2. A local session builds the three hand-back rows, and runs the checks.

## Risks

- `fix-review.md` has a 450-word budget (`scripts/word-count.mts`). Keep the new rule short. `npm run words` fails on an overrun.
- With D2 A, the `gallery` job fails on the canvas copy after a component fix, until a local session runs steps 3 to 5. A later fix review sees that failed check. `fix-review.md` already tells the run to change no code for a failure that code cannot fix.
- Unlikely case: a fix review and a local `/build-local` session push to one branch at the same time. Likelihood: low, because a `hand-back` PR stays a draft while the local session builds, and a draft gets no fix review. Cost of a fix: a gate check on a "Building…" comment. The existing failed-push merge in `fix-review.md` covers it.

## Proof

| Acceptance check                                                       | Proven by                                                                                            |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A ready `hand-back` PR with findings starts a run on `fix-review`      | `load-agent-files.test.ts`: `fix.if` has no `hand-back`; the gate test "stops a fix quietly…" passes |
| A finding on a hand-back path: no hand-back edit; the comment names it | `load-agent-files.test.ts`: new test on the `fix-review.md` sentences                                |
| A draft, a fork or another person's label gives "Skipped Fix review"   | `load-agent-files.test.ts`: the existing `if:` assertions and `condition()` equal to `fix.if`        |
| Constraints: pin and `permissions:` stay                               | Review of the diff; the existing pin test                                                            |

## Out of scope

- The `hand-back` condition of `claude-resolve-conflict.yml`.
- A CI run that writes the canvas copy: #1684.

## Deviations

- The new test pins these `fix-review.md` strings: "Never edit a hand-back path", `scope.md#hand-back`, `HAND_BACK`, "local session", `design/CANVAS.md#changing-the-design-system`, "steps 2 to 5", "step 7" and `npm run hand-back:check -- origin/<headRefName>`. It pins this skill line: "1. If the PR is ready and has the `fix-review` label, stop." It also pins this one: "Skip the `hand-back:check` step of `fix-review.md`."
- Big: the unlikely case of a hand-back edit by a fix review is built, as the tech lead decided in the review of PR #1686. Failure: a push that changes `.github/workflows/**` fails, because the app token has no `workflows` permission, and the run loses every fix. `npm run hand-back:check -- origin/<branch>` (`scripts/hand-back-check.mts`) lists each hand-back path that the run staged. Step 2 of `fix-review.md` runs it before the run commits and undoes each change, so no pushed commit holds a hand-back edit (the review of push f00cd77 asked for this). The scope grows by a script, its test and an npm script. `fix-review.md` keeps its 450-word budget.
- The skill `fix-review-local` also tells a local session to edit a hand-back path, to skip that step and to run the design system steps. Without these lines, the session follows the rules that `fix-review.md` gives the CI run.
- The step-order test of `fix-review.md` pins the new step 2 text (stage, check, undo, commit) in place of "Commit the fixes".
- `docs/building.md` step 4 is a nested list, and the test, the plan and the workflow comment say "tells the run to edit no hand-back path" (STE rules 10, 14 and 15).
