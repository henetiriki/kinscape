# Plan: C1296: Delete each rule in .claude/skills/ that no case needs, and lower its budgets

- **Spec:** #1296
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

A local session cuts the 15 `.md` files of `.claude/skills/` (688 lines), except `refine/NOTICE.md`, one line at a time. Each rule gets a case of the kind that What to change 1 gives. For an output step, the case is the skill and its output, such as "`/build-local`: the PR body file". For a guard, the search reads these places, in order:

1. the #1247 tally;
2. `git log -S` on the line in all files, past each move;
3. the issue and PR of each commit that the search finds;
4. the bot review comments of every PR;
5. the D4 test (`.claude/settings.json`) and the D6 test (the same guard in another file, `.github/agent/` included).

A skill runs only in a local session, and each local session loads `CLAUDE.md`. So `AGENTS.md`, `docs/security.md` and `docs/writing.md` own a fact that a skill line repeats. A skill tells the agent to follow a file, such as `build.md` for `/build-local` or `SKILL.md` for a `/refine` mode file. That file also owns a fact that it states. A frontmatter key is a fact that the harness reads. It stays unless it is false.

The session then deletes each pinned assertion, edits each link to a deleted anchor, sets the four budgets and posts the row table. The #1295 build kept all but 9 lines after the full search, so expect few deletes and higher budgets.

## Decisions

**D1 · The two sizing guards** · Decides: Tech lead

`refine/SKILL.md:70` says "Do not size an Intent." `slice-milestone.md:3` says "Do not size a child." #1116 asks for the words only under What to change, and the search finds no incident.

- **A.** Delete both. The slice modes size only Specs, as their steps say.
- ~~**B.** Keep both. The tech lead names a case.~~

Recommended: A, because neither line has a case of the kinds that What to change 1 gives.

**Answer: A** (Tech lead)

**D2 · The `git worktree list` stop** · Decides: Tech lead

`build-local` shared step 3 stops if another worktree holds the branch. `git switch` already refuses that branch, so no work is lost. #765 asks for the stop only under What to change.

- **A.** Delete it. Shared steps 4 to 6 become 3 to 5. #1310 edits the same stop check 2 line, so the second PR to merge takes the new number.
- ~~**B.** Keep it. No renumber and no overlap with #1310.~~

Recommended: A, because the stop has no case.

**Answer: A** (Tech lead)

**D3 · `fix-review-local` stop check 1 on a draft PR** · Decides: Tech lead

The stop check says "CI fixes that review." `claude-fix-review.yml:14` skips a draft, so the sentence is false for a draft. [C765 D5](C765-local-build-skills.md), answer A, stops only if the PR has no `hand-back` label.

- ~~**A.** File a Chore to fix the stop check.~~
- **B.** Fix it in this PR. The stop check also tests that the PR is ready. This narrows C765 D5, and it needs a "Big:" line.
- ~~**C.** Leave it.~~

Recommended: A, because #1296 does not cover a behaviour change.

**Answer: B** (Tech lead)

## Alternatives considered

- A CI build of the non-hand-back rows: Constraint 4 rules it out (refresh D1, answer A).
- Leave `filing.md` and `slice-intent.md` with no pin: done check 4 then has no test for two of the four budgets.

## Files that change

| File                                                                                                                                                                                                                                                                                                                                      | New / changed | What                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/skills/build-local/SKILL.md`, `.claude/skills/fix-review-local/SKILL.md`, `.claude/skills/match-design/SKILL.md`, `.claude/skills/publish-design-system/SKILL.md`, `.claude/skills/publish-design-system/tools.md`, `.claude/skills/refine/{SKILL,bug,chore,design,evidence,filing,intent,slice-intent,slice-milestone,spec}.md` | changed       | Delete each rule with no case. Delete each fact that is false on `main` or that another file owns. Keep each line with a rule of `docs/security.md` or the Data rules.                          |
| `scripts/word-count.mts`                                                                                                                                                                                                                                                                                                                  | changed       | Set the limits of `refine/SKILL.md`, `refine/filing.md`, `refine/slice-intent.md` and the skills wildcard to `ceil(count × 1.15 / 10) × 10`. The wildcard uses the largest file that it covers. |
| `scripts/__tests__/word-count.test.ts`                                                                                                                                                                                                                                                                                                    | changed       | Change the `refine/SKILL.md` and `refine/nested/deep.md` pins and the `words(651)` fixture. Add pins for `refine/filing.md` and `refine/slice-intent.md`.                                       |
| `scripts/__tests__/refine-skill.test.ts`                                                                                                                                                                                                                                                                                                  | changed       | Delete each assertion that pins a deleted line. Change the `evidence.md#facts` link assertion (`:151`) only if that anchor moves.                                                               |
| `scripts/__tests__/load-agent-files.test.ts`                                                                                                                                                                                                                                                                                              | changed       | Delete each `fix-review-local` assertion (`:2258` to `:2290`) that pins a deleted line.                                                                                                         |
| `.github/agent/refresh.md`, `design/CANVAS.md`                                                                                                                                                                                                                                                                                            | changed       | Only for a deleted anchor: `refresh.md:6` links `evidence.md#facts`, and `CANVAS.md:72` links `tools.md` › Rules for `publish`. Remove the link, or point it to the new owner.                  |

## Order of work

1. Branch `chore/C1296-skill-rules-cleanup` from `origin/main` with `--no-track`. Commit this plan as `plan(C1296): approved by @henetiriki`.
2. Read the #1247 tally body. Read the bot review comments with `gh api repos/henetiriki/kinscape/pulls/comments --paginate` and a `--jq` filter on a `.claude/skills/` path or a skill name in the body. Run each `gh` command alone.
3. For each line of the 15 files, mark each rule as an output step or a guard, and find its case (Approach). Mark each fact as true, false or owned.
4. Delete each rule with no case and each false or owned fact. Use the Edit tool: the sandbox denies Bash writes under `.claude/skills/`.
5. Run `npm test -- --coverage.enabled=false scripts/__tests__/refine-skill.test.ts scripts/__tests__/load-agent-files.test.ts scripts/__tests__/plan-rule-citations.test.ts scripts/__tests__/doc-links.test.ts`. Delete each assertion that fails on a deleted line. If `plan-rule-citations.test.ts` fails, restore the line that held the only cite of a plan rule (the #888 case).
6. For each deleted heading, run `git grep "<file>#<anchor>"`. Edit each link outside the plan files. Skill-to-skill links count: `#shared-steps`, `#editing-a-filed-issue`, `#links`, `#file-a-child-intent`, `#new-bug`, `#edit-a-filed-chore`, `#estimate`, `#draft-the-boxes`.
7. Get each new count:
   - Set the four limits to 0.
   - Run `npm run words`.
   - Read the counts.
   - Set each limit with the formula.
   - Change the pins.
8. Run the checks in `AGENTS.md` › Commands. If `format:check` fails on a skill file, fix it with Edit: `npm run format` cannot write there.
9. Show the diff and the row table to the tech lead. When the tech lead says so, push. Then open the PR. Then post the table. The table has one row for each rule and each deleted fact: `file:line`, keep or delete, and the case, owner or mismatch. A delete row names each place that the search read.

## Risks

- #1310 rewrites stop check 2 of `build-local/SKILL.md`. If this PR edits that line too, the second PR to merge conflicts. Neither blocks the other. The later PR merges `main` and keeps the #1310 text.
- A missed case: the search can miss a case that only a person remembers (Constraint 5). Each delete row names the places that the search read, so the tech lead can name a case in review.
- Comment size: #1311 used about 80 characters a row. About 550 rows give about 45,000 characters, under the GitHub cap of 65,536. If the table passes the cap, post it in one comment per skill folder. Then write a Deviations line.
- Size: the 15 files hold 688 lines. The #1295 diff changed 9 agent lines. A rewrite of 200 lines plus the test edits stays under the cap of 660 in `scripts/pr-checks.mts`. The size check does not count `plans/`.

## Proof

| Acceptance check                                                                          | Proven by                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1. The PR comment has one row for each rule; each keep row names a case of the right kind | The row table in the PR comment                                                |
| 2. Each deleted-fact row names its owner or mismatch                                      | The row table in the PR comment                                                |
| 3. For each deleted anchor, `git grep` finds links only in plan files                     | The `git grep` output in the PR comment; `doc-links.test.ts` › "the repo docs" |
| 4. Each budget is the new count + 15%, rounded up to a multiple of 10; the pins match     | The `npm run words` counts in the PR comment; `word-count.test.ts` pins        |
| 5. `npm test` and `npm run words` pass                                                    | `npm test` and `npm run words` output                                          |

## Out of scope

- `.claude/skills/refine/NOTICE.md` and `.claude/skills/refine/scripts/form-link.mjs` (Constraint 2).
- Each plan file (Constraint 3).
- The shared rule files: #1297 does them.
- Stop check 2 of `build-local`: #1310 changes it.

## Deviations

- Big: `fix-review-local` stop check 1 now stops only on a ready PR (D3). #1296 does not cover a behaviour change.
- Four budgets rise above `main`, as What to change 6 allows: `refine/SKILL.md` 1020 → 1160, `refine/filing.md` 1129 → 1290, `refine/slice-intent.md` 839 → 960, wildcard 650 → 740.
- The delete of shared step 3 (`git worktree list`) renumbers the shared steps. Stop check 2 of `build-local` now says "shared steps 1 to 3", and `fix-review-local` says "as step 4". #1310 edits the same line, so the second PR to merge takes the new number.
- The build ran with no PR open, so `build-local` shared step 1 and stop check 4 had no PR to read.
- No delete removes a heading, so no link changes. `refresh.md` and `CANVAS.md` stay as they are.
