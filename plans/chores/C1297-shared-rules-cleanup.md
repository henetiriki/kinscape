# Plan: C1297: Delete each shared process rule that no case needs, and lower its budgets

- **Spec:** #1297
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

A local session cuts the 13 in-scope files (731 lines), one line at a time:

- `AGENTS.md`, `CLAUDE.md`, `docs/building.md`, `docs/code-rules.md`;
- the 3 files of `docs/code-rules/`;
- `docs/how-we-work.md`, `docs/writing.md`, `plans/README.md`, `plans/BUILD.md`, `plans/TEMPLATE.md`, `design/CANVAS.md`.

Each rule gets a case of the kind that What to change 1 gives. For an output step, the case is the reader and the output, such as "`docs/building.md`: the tech lead's approving review". For a guard, the search reads these places, in order:

1. the #1247 tally;
2. `git log -S` on the line in all files, past each move;
3. the issue and PR of each commit that the search finds;
4. the bot review comments of every PR (`pulls/comments`) and the bot's PR comments (`issues/comments`);
5. the D4 test (`.claude/settings.json`) and the D6 test (the same guard with a case in `.github/agent/` or `.claude/skills/`).

A code rule in `docs/code-rules.md` and `docs/code-rules/` is a guard. `review-code.md:3` makes the review read these files, so a finding that cites a rule is a case for it. A line that is the only owner cite of a plan rule keeps the #888 case (`plan-rule-citations.test.ts`).

For a fact, the readers set the owner. Each Claude session loads `CLAUDE.md`, which imports `AGENTS.md`, `docs/security.md` and `docs/writing.md`. A person on GitHub also reads `AGENTS.md`, `docs/building.md`, `docs/how-we-work.md`, `design/CANVAS.md` and the plan rule files. So a fact in a file that a person reads has no other owner: it stays unless it is false on `main`.

The session then deletes each pinned assertion and edits each link to a deleted anchor. It sets the budgets, adds the `plans/TEMPLATE.md` entry and posts the row table. #1295 and #1296 kept almost every line after the full search, so expect few deletes.

## Alternatives considered

- A CI build of the 9 paths that are not hand-back paths: the CI build reads no bot comments (`build.md:5`), and Constraint 5 rules it out.
- Keep the `plans/TEMPLATE.md` pin of 1500 under the plan entry: done check 4 asks for its own entry.

## Files that change

| File                                                                                                                                                                                                                                                                                          | New / changed | What                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`, `CLAUDE.md`, `docs/building.md`, `docs/code-rules.md`, `docs/code-rules/pattern-table.md`, `docs/code-rules/scale.md`, `docs/code-rules/test-quality.md`, `docs/how-we-work.md`, `docs/writing.md`, `plans/README.md`, `plans/BUILD.md`, `plans/TEMPLATE.md`, `design/CANVAS.md` | changed       | Delete each rule with no case. Delete each fact that is false on `main` or that another file owns. Keep each line with a rule of `docs/security.md` or the Data rules, and the managed Next.js block.                                          |
| `scripts/word-count.mts`                                                                                                                                                                                                                                                                      | changed       | Set each limit that covers these files to `ceil(count × 1.15 / 10) × 10`. The `docs/code-rules/` wildcard uses its largest file. Add a `plans/TEMPLATE.md` entry with no `plan` flag above the plan entry.                                     |
| `scripts/__tests__/word-count.test.ts`                                                                                                                                                                                                                                                        | changed       | Change the `budgetFor` pins of the 10 entries, and set the `plans/TEMPLATE.md` pin to its new limit. Change each `checkFiles` and `run` fixture that uses a changed limit: `CLAUDE.md` (150), `plans/BUILD.md` (570), `plans/README.md` (790). |
| `scripts/__tests__/plan-rule-citations.test.ts`                                                                                                                                                                                                                                               | changed       | Only for a deleted anchor of `plans/README.md` or `plans/BUILD.md`: remove it from `RULE_FILES`.                                                                                                                                               |
| `scripts/__tests__/load-agent-files.test.ts`                                                                                                                                                                                                                                                  | changed       | Delete each assertion that pins a deleted line (`:1065`, `:1243`, `:2004` read these files).                                                                                                                                                   |
| `scripts/__tests__/pattern-files.test.ts`                                                                                                                                                                                                                                                     | changed       | Only if a `docs/code-rules.md` path-scope line goes: change the index assertion at `:183`.                                                                                                                                                     |
| `scripts/__tests__/agent-settings.test.ts`, `scripts/__tests__/refine-skill.test.ts`, `scripts/__tests__/test-modifiers-config.test.ts`                                                                                                                                                       | changed       | Only for a deleted anchor that the test pins, such as `CANVAS.md#making-the-snapshots-and-jpgs` (`agent-settings.test.ts:954`).                                                                                                                |
| `.github/agent/*.md`, `.claude/skills/**/*.md`, `.claude/settings.json`, `.github/workflows/claude-*.yml`, `.github/ISSUE_TEMPLATE/*.yml`, `docs/*.md`, `design/COMPONENTS.md`, `design/topics/tokens.md`, `scripts/agent-approve.mts`, `scripts/hand-back.mts`, `scripts/plan-new.mts`       | changed       | Only for a deleted anchor or heading: remove the link, or point it to the file that owns the rule now.                                                                                                                                         |

## Order of work

1. Branch `chore/C1297-shared-rules-cleanup` from `origin/main` with `--no-track`. Commit this plan as `plan(C1297): approved by @henetiriki`.
2. Run `git fetch --unshallow origin main`, so that `git log -S` reaches the commit that added each line.
3. Read the #1247 tally body. Read the bot comments with `gh api repos/henetiriki/kinscape/pulls/comments --paginate` and `gh api repos/henetiriki/kinscape/issues/comments --paginate`. Give each a `--jq` filter on the bot login and a path or word of the line. Run each `gh` command alone.
4. For each line of the 13 files, mark each rule as an output step or a guard, and find its case (Approach). Mark each fact as true, false or owned.
5. Delete each rule with no case and each false or owned fact. Use the Edit tool.
6. Run `npm test -- --coverage.enabled=false scripts/__tests__/plan-rule-citations.test.ts scripts/__tests__/load-agent-files.test.ts scripts/__tests__/pattern-files.test.ts scripts/__tests__/doc-links.test.ts scripts/__tests__/refine-skill.test.ts scripts/__tests__/agent-settings.test.ts`. Delete each assertion that fails on a deleted line. If `plan-rule-citations.test.ts` fails on an uncited rule, restore the line that held the only cite.
7. For each deleted anchor or heading, run `git grep "<file>#<anchor>"` and `git grep "](#<anchor>)"` in that file. Edit each link outside the plan files.
8. Get each new count:
   - Set the 10 limits and the new `plans/TEMPLATE.md` limit to 0.
   - Run `npm run words`.
   - Read the counts.
   - Set each limit with the formula.
   - Change the pins and fixtures.
9. Run the checks in `AGENTS.md` › Commands.
10. Show the diff and the row table to the tech lead. When the tech lead says so, push and open the PR. Then post the table: one row for each rule and each deleted fact, with `file:line`, keep or delete, and the case, owner or mismatch. A delete row names each place that the search read.

## Risks

- Comment size: #1311 used about 80 characters a row. The 13 files hold 731 lines, so about 650 rows give about 52,000 characters, under the GitHub cap of 65,536. If the table passes the cap, post it in one comment for each file group. Then write a Deviations line.
- A missed case: the search can miss a case that only a person remembers (Constraint 6). Each delete row names the places that the search read, so the tech lead can name a case in review.
- #1314 moves each kept rule to a topic file and starts from this row table. A row with no `file:line` breaks its mapping table (done check 7 of #1314).
- Size: #1296 deleted 13 rules in 688 lines. A rewrite of 200 lines plus the test edits stays under the cap of 660 in `scripts/pr-checks.mts`. The size check does not count `plans/`.
- `design/DESIGN.md:7` links `plans/README.md#hand-back`. An edit of that line changes a design system input. The hand-back rule keeps its case (`claude-hand-back.yml:4` cites it), so the link stays.
- The plan PR names hand-back paths, so `claude-hand-back.yml` labels it `hand-back`. An approving review still starts a CI build of the other rows. The tech lead approves in the local session only (Constraint 5).

## Proof

| Acceptance check                                                                                                                                         | Proven by                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1. The PR comment has one row for each rule; each keep row names a case of the right kind                                                                | The row table in the PR comment                                                |
| 2. Each deleted-fact row names its owner or mismatch                                                                                                     | The row table in the PR comment                                                |
| 3. For each deleted anchor, `git grep` finds links only in plan files                                                                                    | The `git grep` output in the PR comment; `doc-links.test.ts` › "the repo docs" |
| 4. Each budget is the new count + 15%, rounded up to a multiple of 10, with the new `plans/TEMPLATE.md` entry; the plan entry stays 1500; the pins match | The `npm run words` counts in the PR comment; `word-count.test.ts` pins        |
| 5. `npm test` and `npm run words` pass                                                                                                                   | `npm test` and `npm run words` output                                          |

## Out of scope

- `docs/security.md` (Constraint 1).
- Each plan file (Constraint 4).
- The move of rules to topic files: #1314 does it.

## Deviations

- Step 2: the clone already held the full history, so no `git fetch --unshallow` ran.
