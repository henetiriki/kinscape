# Plan: C1554: Edited tests need an approved plan row or the tests: accepted label

- **Spec:** #1554
- **Requirement IDs:** none: a process Chore.
- **Status:** approved

## Approach

The `Edited tests` check guards one risk: an agent edits an existing test so that a build passes. Today it reads the plan table at the PR head, so the build agent can add its own row. Builds also fail it, because plans do not name the tests that a type change breaks.

Check details that the Chore leaves open:

- **Approval commit.** `pr-checks.mts` lists the PR commits with `ghList` (`scripts/gh-list.mts`). It takes the last commit whose first line matches `^plan\([^)]+\): approved by @\S+$`. Both `agent-approve.mts` and a local session write that text.
- **Approved plans.** For each changed plan that the PR keeps, the check reads the file at the approval commit with `raw`. A 404 (`notFound`, `scripts/gh-not-found.mts`) gives an empty plan. With no approval commit, each approved plan is empty, so each edited test fails, as today with no plan.
- **Ctx.** A new lazy `approved()` sits beside `plans()`. `New dependencies` keeps the head plans, because a "Big:" line is a build line.
- **Test file.** `TEST_FILE` becomes `/\.(?:test|spec)\.[cm]?[jt]sx?$/`. A helper or fixture in `__tests__/` or `e2e/` no longer counts.
- **Label.** With `tests: accepted`, the check passes and reads nothing, as `Size` does with `size: accepted`. The failure line: "`<path>` is edited, but the approved plan's Files that change table does not list it. The tech lead can accept it with the `tests: accepted` label."
- **Strike-through.** `tablePaths` in `scripts/hand-back.mts` skips a row whose first cell starts with `~~`. `hand-back.mts`, `agent-approve.mts` and `pr-checks.mts` all read paths through it.
- **Origin column.** Only people read it. The check needs no column: a row in the approved table is `planned` by its place in history. A plan with no `Origin` column parses as before, because `tablePaths` reads the first cell only.
- **Rule home.** The table rule lives once, in `plans.md` › _Files that change_ (new anchor `files-table`). `tests.md` and `build.md` link to it. `tests.md` already says "Fix the code, not the test", so it gets no new rule.

The rule text is in `plans.md` › _Before you draft_ › _Files that change_. The build step is in `build.md` step 3, before "Push once". The link sentence is in `tests.md` › _Failing tests_.

## Decisions

**D1 · Word budget of plans.md** · Decides: Tech lead

`plans.md` has 525 of 570 words. The new paragraph is about 65 words.

- **A.** Raise the `plans.md` budget in `scripts/word-count.mts` to 600.
- **B.** Cut about 25 words from other `plans.md` paragraphs, with no change in meaning.

Recommended: A, because the cut would reword rules that this Chore does not change.

**Answer: A** (@henetiriki, accepted the plan in plan mode)

## Alternatives considered

- **Trust the head table and a reason cell:** the build agent can still pass the check alone.
- **Parse the `Origin` column in the check:** the approval commit already tells planned rows from added rows, and the agent can write either value.
- **The tech lead edits a row to `planned`:** in a local session the tech lead and the build share one git identity, so the check cannot tell them apart.

## Files that change

| File                                                          | Origin     | New / changed | What                                                                                                                             |
| ------------------------------------------------------------- | ---------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/pr-checks.mts`                                       | planned    | Changed       | `approved()` in Ctx, the approval commit, the new `TEST_FILE`, the label, the failure line                                       |
| `scripts/__tests__/pr-checks.test.ts`                         | planned    | Changed       | The fake `gh` answers the commits call. The `Edited tests` cases change to approved plans and the new line. New cases in _Proof_ |
| `scripts/hand-back.mts`                                       | planned    | Changed       | `tablePaths` skips a struck row                                                                                                  |
| `scripts/__tests__/hand-back.test.ts`                         | planned    | Changed       | A struck row gives no path and sets no label                                                                                     |
| `scripts/github/labels.sh`                                    | planned    | Changed       | `tests: accepted`, "The tech lead accepts an edited test that the approved plan does not list"                                   |
| `scripts/word-count.mts`                                      | planned    | Changed       | D1: the `plans.md` budget                                                                                                        |
| `plans/TEMPLATE.md`                                           | planned    | Changed       | The `Origin` column, and the comment names the files-table rule                                                                  |
| `.claude/rules/topics/plans.md`                               | planned    | Changed       | Hand-back path. The files-table paragraph                                                                                        |
| `.claude/rules/topics/tests.md`                               | planned    | Changed       | Hand-back path. The link sentence                                                                                                |
| `.github/agent/build.md`                                      | planned    | Changed       | Hand-back path. The step before the push                                                                                         |
| `scripts/__tests__/plan-rule-citations.test.ts`               | additional | Changed       | The new anchor `files-table` goes into the anchors that the test expects under _Before you draft_                                |
| `scripts/__tests__/word-count.test.ts`                        | additional | Changed       | D1 raises the `plans.md` budget, so the budget that the test expects is 610, not 570                                             |
| `.github/agent/settings.json`                                 | additional | Changed       | Review finding, tech lead's decision: deny `gh pr edit` and `gh issue edit` with `--add-label` and `accepted`                    |
| `scripts/__tests__/agent-settings.test.ts`                    | additional | Changed       | New cases for the two deny rules, and one case that still allows `--add-label hand-back`                                         |
| `features/people/components/__tests__/AddressLookup.test.tsx` | additional | Changed       | Failed check `test-shard (2)`, tech lead's decision: an `act` runs the `useDismiss` effect before the press outside              |

## Order of work

1. Write the new cases in `pr-checks.test.ts` and `hand-back.test.ts`. See each fail on the behaviour.
2. Change `tablePaths`. Then change `pr-checks.mts`.
3. Edit `labels.sh`, `word-count.mts`, `TEMPLATE.md`, `plans.md`, `tests.md` and `build.md`. This local session builds the hand-back rows.
4. Run the checks that the checks-per-run table gives `build-local`.
5. After the merge, the tech lead runs `scripts/setup-github.sh` as admin.

## Risks

- **A forged approval commit.** The failure: an agent commits a plan change with the subject `plan(<id>): approved by @<name>`, and the check reads that plan. Likelihood: low; no prompt asks for it, and the commit shows in the PR history. Fix: read the plan at the commit of the tech lead's approving review, about 40 lines, and a local session has no such review. I build no fix; the tech lead decides.
- **Open PRs at merge.** GEO.7 and other open PRs keep their failure until the tech lead adds `tests: accepted` or approves a revised plan.
- **A helper can hide a weaker assertion.** A shared `expect…` helper in `__tests__/` no longer needs a row. Review of the diff covers it.
- **More than 250 commits.** The PR commits API lists 250 at most, so the check can miss a late approval commit. Likelihood: low.

## Proof

| Acceptance check                                                              | Proven by                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------- |
| The approved plan lists `a.test.ts`: pass                                     | `pr-checks.test.ts`                               |
| Only a row after the approval commit lists it: fail, with the label hint      | `pr-checks.test.ts`                               |
| The same PR with `tests: accepted`: pass                                      | `pr-checks.test.ts`                               |
| A helper in `__tests__/` that is not `*.test.*` or `*.spec.*`: pass           | `pr-checks.test.ts`                               |
| A snapshot and a contract suite count as tests                                | `pr-checks.test.ts`                               |
| The build agent cannot add `tests: accepted` or `size: accepted`              | `agent-settings.test.ts`                          |
| No approval commit and an edited test: fail                                   | `pr-checks.test.ts`                               |
| The last of two approval commits wins; a plan missing at that commit is empty | `pr-checks.test.ts`                               |
| A struck row sets no `hand-back` and allows no edit                           | `hand-back.test.ts`, `pr-checks.test.ts`          |
| A plan with no `Origin` column parses as before                               | the existing `tablePaths` cases, unchanged        |
| The rule files carry the steps; `npm run words` passes                        | the diff; `npm run words`                         |
| `npm test` stays at 100% coverage                                             | `npm test`                                        |
| `tests: accepted` exists                                                      | `scripts/check-github.sh` after `setup-github.sh` |

## Out of scope

- The comment of `.github/workflows/ci-pr-checks.yml` still holds: a plan row names each edited test.
- Who may write an approval commit (see _Risks_).

## Deviations

- Big: five existing tests change that the approved table did not list: `plan-rule-citations.test.ts` (the anchor `files-table`), `word-count.test.ts` (the `plans.md` budget), `agent-settings.test.ts` (cases for the new deny rules), `AddressLookup.test.tsx` (an `act` runs the effect of `useDismiss` before the press outside, after the failed check `test-shard (2)`) and `pr-checks.test.ts` cases that the review named. The new `Edited tests` check fails this PR until the tech lead adds `tests: accepted`. No assertion is loosened.
- D1 sets the `plans.md` budget to 610, not 600: the new paragraph has 83 words.
- `TEST_NAMES` also counts `__snapshots__/*.snap` and `__tests__/*contract*.ts` (review finding, tech lead's decision). The contract suites hold assertions that two adapters run.
- `.github/agent/settings.json` denies `gh pr edit *--add-label*accepted*` and `gh issue edit *--add-label*accepted*`, so the build agent cannot add `tests: accepted` or `size: accepted` (review finding, tech lead's decision).
- The text of the `plans.md` paragraph and the `build.md` step differs from the drafts that the approach first held: the files hold the text, and the approach links to them.
- `pr-checks.mts` keeps `TEST_FILE` and adds `TEST_NAMES` for the edited-tests check: `counts` uses `TEST_FILE` for the Size estimate of `spec-size-local.mts`.
