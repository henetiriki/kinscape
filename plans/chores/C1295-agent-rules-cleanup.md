# Plan: C1295: Delete each rule in .github/agent/ that no case needs, and lower its budgets

- **Spec:** #1295
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

The CI build cuts the 8 `.md` files of `.github/agent/` that are not hand-back paths, one line at a time. For each rule, it finds the case of the kind that What to change 1 gives. For an output step, the case is the workflow that loads the file (its `agent_files` list) and the output. For a guard, the build searches the #1247 tally, then `git log -S` for the commit that added the line, then the Chore or PR of that commit. A line that is the only owner cite of a plan rule keeps the case of #888: the plan for #537 broke a plan rule that no step cited, and `plan-rule-citations.test.ts` fails without the cite. On `main`, `build.md:16` (`test-first`) and `build.md:20` (`small-departures`) are such lines.

The build then deletes each pinned assertion, edits each link to a deleted anchor, and sets the five named budgets. The PR comment has one row for each rule and each deleted fact. The tech lead cuts `spec-checks.md` and sets the wildcard budget in a local session.

## Decisions

**D1 · Rows of the CI comment** · Decides: Tech lead

The CI comment groups rules in one row, such as "build.md steps 1 to 10", and gives no `file:line`. Done check 1 needs one row for each rule.

- **A.** The local session posts one row for each rule, with `file:line`, for all 9 files. Cost: one long comment.
- ~~**B.** Accept the grouped rows. Write a "Big:" line for done check 1, and keep the PR a draft.~~
- ~~**C.** Accept the grouped rows as they are.~~

Recommended: A, because done check 1 asks for one row for each rule.

**Answer: A** (Tech lead)

**D2 · Deleted lines with a case** · Decides: Tech lead

`git log -S` finds an incident for 4 lines that the CI build deleted: the `rules.md` STE check (#680), the `fix-review.md` draft-state rule (#515), the `review.md` smell rule (#644) and the `review.md` "No issues" rule (#270).

- **A.** Put back the 4 lines and their test assertions. Set the three budgets again. Cost: about 50 words.
- ~~**B.** Keep the deletes. The rows name each incident.~~

Recommended: A, because What to change 1 keeps a rule that has a case.

**Answer: A** (Tech lead)

**D3 · The `refresh.md` edit guards** · Decides: Tech lead

The review asks whether the #457 acceptance check "Behaviour, checks, Decisions untouched" is a case for the step 3 and step 4 guards. The refresh reads untrusted issue text and runs `gh issue edit`.

- **A.** Yes. Put back both sentences. Cost: about 15 words.
- ~~**B.** No. Step 3 "Change only those words" already limits the edit.~~

Recommended: A, because the guards keep a run on untrusted text off the text that the PO owns.

**Answer: A** (Tech lead)

**D4 · The force-push guards** · Decides: Tech lead

`settings.json` allows `Bash(git:*)`, so no setting stops `git push --force`. The review names it as an unlikely case: a force-push can drop the commits of a person.

- **A.** Put back "Never rebase. Never force-push." in `fix-review.md` and `resolve-conflict.md`, and their 4 assertions. Cost: about 8 words.
- ~~**B.** Keep the deletes, and file a Chore that denies the commands in the settings.~~
- ~~**C.** Keep the deletes, and accept the risk.~~

Recommended: A, because no other file stops the command.

**Answer: A** (Tech lead)

**D5 · Cases that the first search missed** · Decides: Tech lead

A search of all files and of the bot review comments finds cases for 13 more deleted lines: PR #208 and #219 (turn rule), #203, PR #789, and about 135 review findings. The tech lead also keeps the order and caps of review findings, and the two `respond.md` plan guards.

- **A.** Put back the lines and their assertions. Set the budgets again.
- ~~**B.** Keep the deletes.~~

Recommended: A, because What to change 1 keeps a rule that has a case.

**Answer: A** (Tech lead)

**D6 · Two guards with a case by analogy** · Decides: Tech lead

`resolve-conflict.md` "Never merge the PR…" has the tools of the fix agent of #515. `refresh.md` "change no label and start no plan" has a #457 Constraint, as D3 has a #457 acceptance check.

- **A.** Count both cases, and put back both lines.
- ~~**B.** Keep the deletes.~~

Recommended: A, because each guard keeps an agent off a state that only the tech lead sets.

**Answer: A** (Tech lead)

## Alternatives considered

- Cut whole sections: a section holds rules with different cases, and done check 1 needs one row for each rule.
- Add no `refresh.md` pin: one of the five budgets then has no test for done check 4.

## Files that change

| File                                                                                                                                                                                                                                      | New / changed | What                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/agent/build.md`, `.github/agent/fix-review.md`, `.github/agent/refresh.md`, `.github/agent/resolve-conflict.md`, `.github/agent/respond.md`, `.github/agent/review-code.md`, `.github/agent/review.md`, `.github/agent/rules.md` | changed       | Delete each rule with no case. Delete each fact that is false on `main` or that another file owns. Keep each line with a rule of `docs/security.md` or the Data rules.                                                      |
| `.github/agent/spec-checks.md`                                                                                                                                                                                                            | changed       | Hand-back path: the tech lead cuts it in a local session and posts its rows in a second PR comment.                                                                                                                         |
| `scripts/word-count.mts`                                                                                                                                                                                                                  | changed       | The build sets the limits of `build.md`, `fix-review.md`, `refresh.md`, `review-code.md` and `review.md` to `ceil(count × 1.15 / 10) × 10`. The tech lead sets the wildcard limit from the largest file that it covers.     |
| `scripts/__tests__/word-count.test.ts`                                                                                                                                                                                                    | changed       | The build changes the pins of `build.md`, `fix-review.md`, `review.md` and `review-code.md`, and adds a pin for `refresh.md`. The tech lead changes the `rules.md` wildcard pin and the `words(301)` fixture of `rules.md`. |
| `scripts/__tests__/load-agent-files.test.ts`                                                                                                                                                                                              | changed       | Delete each assertion that pins a deleted line. Change a link assertion (`:1069`, `:1247`) if its anchor moves.                                                                                                             |
| `scripts/__tests__/refine-skill.test.ts`                                                                                                                                                                                                  | changed       | Only if `refresh.md` step 2 goes: delete the test "links refresh step 2 to the Facts section".                                                                                                                              |
| `docs/how-we-work.md`, `plans/README.md`                                                                                                                                                                                                  | changed       | Only for a deleted anchor: remove the link, or point it to the file that owns the rule now (`how-we-work.md:81`; `README.md:32`, `:52`, `:66`).                                                                             |
| `scripts/doc-links.mts`                                                                                                                                                                                                                   | changed       | Only if a deleted link breaks the cycle of the fourth `ALLOWLIST` entry (`build.md`, `fix-review.md`): drop each file that the cycle loses, as `doc-links.test.ts` › "the repo docs" asks.                                  |

## Order of work

1. Run `git fetch --unshallow origin main`, so that `git log -S` reaches the commit that added each line.
2. For each line of the 8 files, mark each rule as an output step or a guard, and find its case (Approach). Mark each fact as true, false or owned by another file.
3. Delete each rule with no case and each false or owned fact.
4. Run `npm test -- --coverage.enabled=false scripts/__tests__/load-agent-files.test.ts scripts/__tests__/refine-skill.test.ts scripts/__tests__/plan-rule-citations.test.ts scripts/__tests__/doc-links.test.ts`. Delete each assertion that fails on a deleted line. If `plan-rule-citations.test.ts` fails, put back the line that held the only cite.
5. For each deleted anchor, run `git grep "<file>#<anchor>"`. Edit each link outside the plan files.
6. Get each new count: set the five limits to 0, run `npm run words`, and read the counts from its output. Do not use `node -e`: the run denies it (#1263 in the #1247 tally). Then set each limit with the formula, and change the pins.
7. Run the checks in `AGENTS.md` › Commands.
8. Post one PR comment with one row for each rule and each deleted fact: `file:line`, keep or delete, and the case, owner or mismatch. In a delete row, name each place that the search read.

## Risks

- The build reads no bot comments (`build.md`, first command), so it cannot read a review finding in a PR thread. A guard whose only case is such a finding can get a delete row. Each delete row names the places that the search read, so the tech lead can name a case in review.
- `.claude/skills/refine/evidence.md:19` names `refresh.md` › Plan run step 3. If a delete renumbers the Plan run steps, that name goes stale. `.claude/skills/` is a hand-back path, so the build names the line in its final comment for #1296.
- Size: the 8 files hold 291 lines. A rewrite of each line plus the test deletions stays under the cap of 660 in `scripts/pr-checks.mts`. The size check does not count `plans/`.
- #1296 rounds "up to the next 10" and has the older What to change 1. This plan does not edit #1296.

## Proof

| Acceptance check                                                                                | Proven by                                                                      |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1. The two PR comments have one row for each rule; each keep row names a case of the right kind | The build's PR comment; the tech lead's comment for `spec-checks.md`           |
| 2. Each deleted-fact row names its owner or mismatch                                            | The build's PR comment                                                         |
| 3. For each deleted anchor, `git grep` finds links only in plan files                           | The `git grep` output in the PR comment; `doc-links.test.ts` › "the repo docs" |
| 4. Each budget is the new count + 15%, rounded up to a multiple of 10; the pins match           | The `npm run words` counts in the PR comment; `word-count.test.ts` pins        |
| 5. `npm test` and `npm run words` pass                                                          | `npm test` and `npm run words` output                                          |

## Out of scope

- `.github/agent/settings.json`, `.github/agent/refresh-settings.json` and `.github/agent/review-settings.json` (Constraint).
- Each plan file (Constraint).
- `.claude/skills/`: #1296 does it.

## Deviations

- `spec-checks.md`: no change. Each line keeps its case.
- Each search also reads the bot review comments, and `git log -S` in all files, past a move of the line (D5).
- Five budgets rise above `main`, as What to change 6 allows, because D2 to D6 put lines back: `build.md` 600 → 680, `fix-review.md` 540 → 610, `refresh.md` 530 → 600, `review.md` 560 → 650, wildcard 300 → 330.
