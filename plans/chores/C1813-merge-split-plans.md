# Plan: C1813: Remove the word budget of plans and merge the split plans

- **Spec:** #1813
- **Requirement IDs:** None. The Chore changes tooling, rules and plans.
- **Status:** approved

## Approach

1. **Budget.** Delete the 1,500-word entry, the `plan` flag and `withoutDeviations` from `scripts/word-count.mts`. The type of `BUDGETS` loses `plan?: true`, and `checkFiles` counts `text`. `budgetFor` then gives `undefined` for a plan, and `trackedFiles` skips each plan.
2. **Template and rules.** Edit the lines that the Chore names in steps 2 to 4. In the too-big rule, only the line-cap half stays. In `tests.md`, the _Plan run_ row says "None".
3. **Merge.** For each of the 12 plans, append each part file in number order:
   - Replace the H1 `# Plan: …, part <n>: <title>` with `## Part <n>: <title>`, or `## Part <n>` if the H1 has no title after the part number.
   - Drop the top lines "Spec", "Part 1" and "Next", and the other top lines that name a part (D1).
   - Add one `#` to each other heading. Change no other text.
   - Run `git rm -f` on the part file.
4. **Links and names.** In `docs/requirements.md` and in each plan, point each link to a part file at its section. A link to a heading inside a part points at that heading in the merged plan (D2). Write each plain-text part name as "`plans/<id>-<slug>.md`, part <n>".
5. **Canvas.** The comment in `board-helpers.js` names "`plans/M4.2.1-african-area-sources.md`, part 2". The local session publishes the file as step 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system) says.
6. **Issues.** After the merge, the local session points the part links in the seven issue bodies at the sections (step 8).

## Decisions

This Chore reverses three earlier decisions about the word budget of a plan. #1813 decides it.

- [B1055 D5](../bugs/B1055-dock-hatch-colour.md): one budget of 1500 words for each plan.
- [C855](C855-plan-word-budgets.md): 900 words for a Spec or Bug plan, 450 for a Chore plan.
- [B217 D1](../bugs/B217-bug-plan-naming.md): 600 words for a Bug plan.

**D1 · The other top lines that name a part** · Decides: Tech lead

Step 5 drops the top lines "Spec", "Part 1" and "Next" of a part. Ten more top lines name another part: `- **Part 2:**`, `- **Part 3:**` or `- **Part 4:**`. They are in M4.3.1 parts 3 to 5, M4.4.1 parts 3 and 4, and M4.5.2 parts 2 and 3. "No other text of a part changes" keeps them. Each is a list of links, like "Next".

- **A.** Drop them with the three named lines. Cost: none.
- **B.** Keep them, and point each link at its section (step 6). Cost: ten links to rewrite.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Links to a heading inside a part** · Decides: Tech lead

Eleven links in plans point at a heading inside a part, such as `M4.5.1-polity-dates-1899-1910-part-3.md#source-rows`. The link in #1664 points at `#areas-for-1664`. Step 6 points a link at "the section of that part". In a merged plan, a repeated heading gets a number, such as `#source-rows-1`.

- **A.** Point each link at the same heading in the merged plan, with its new anchor. `checkDocLinks` checks each anchor in the repo. Cost: the build reads each new anchor.
- **B.** Point each link at its `## Part <n>` section. Cost: none.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · How the build runs the doc-links check** · Decides: Tech lead

The sixth done check runs `checkDocLinks` on the files in `plans/`, on `main` and on the branch. `docFiles` skips `plans/`, no npm script runs it on plans, and the CI build cannot run `node --eval`.

- **A.** The local session runs `checkDocLinks` with `node --eval` in a worktree of `main` and on the branch. It pastes both outputs in the PR. Cost: two commands; no code.
- **B.** Add a `plans` argument to `scripts/doc-links.mts`, with a test, so that the CI build runs it. Cost: new code and a test for one check.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Origin  | New / changed | What                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `scripts/word-count.mts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | planned | changed       | Approach 1                                                                                                                |
| `scripts/__tests__/word-count.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | planned | changed       | The four plan paths move to the "has no budget" cases. Delete the plan budget and Deviations tests. Recount the run tests |
| `plans/TEMPLATE.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | planned | changed       | "One file holds the whole plan."                                                                                          |
| `.claude/rules/topics/scope.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | planned | changed       | Too-big rule: the line cap only. Local session                                                                            |
| `scripts/__tests__/load-agent-files.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | planned | changed       | The too-big test checks that the rule has no word-budget sentence. Local session, in the commit of `scope.md`             |
| `.claude/rules/topics/writing.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | planned | changed       | The budget of each file that `scripts/word-count.mts` lists. Local session                                                |
| `.claude/rules/topics/tests.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | planned | changed       | _Plan run_ row: None. Local session                                                                                       |
| `.github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | planned | changed       | The `words` comment names docs only. Local session                                                                        |
| `.github/workflows/claude-plan.yml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | planned | changed       | Delete the `npm run words` line. Local session                                                                            |
| `plans/M4.2.1-african-area-sources.md`, `plans/M4.3.1-polity-dates-borders.md`, `plans/M4.3.2-african-areas-1871-list.md`, `plans/M4.4.1-polity-dates-1871-1899.md`, `plans/M4.4.2-african-areas-1899-list.md`, `plans/M4.5.1-polity-dates-1899-1910.md`, `plans/M4.5.2-african-areas-1910-list.md`, `plans/M4.5.9-african-areas-1899-1910.md`, `plans/M4.6.2-first-districts-1910-list.md`, `plans/M4.6.3-first-districts-after-1910-list.md`, `plans/M4.6.6-first-cape-districts.md`, `plans/M4.6.9-natal-free-state-transvaal.md`                                                                                                                                                                                              | planned | changed       | Approach 3 and 4                                                                                                          |
| The 50 part files of these plans                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | planned | deleted       | Approach 3                                                                                                                |
| `plans/M4.2.2-african-area-look.md`, `plans/M4.3.4-cape-british-kaffraria.md`, `plans/M4.3.5-natalia-natal.md`, `plans/M4.3.6-first-trek-republics.md`, `plans/M4.3.7-between-orange-vaal.md`, `plans/M4.3.8-north-of-vaal.md`, `plans/M4.3.9-south-east-areas.md`, `plans/M4.4.4-griqualand-west-basutoland.md`, `plans/M4.4.5-kei-to-natal.md`, `plans/M4.4.6-stellaland-goshen-bechuanaland.md`, `plans/M4.4.7-transvaal-nieuwe-republiek-swaziland.md`, `plans/M4.4.8-natal-zululand-tongaland.md`, `plans/M4.4.9-cape-walvis-bay.md`, `plans/M4.4.11-african-areas-north-west.md`, `plans/M4.5.4-contested-shapes-tints.md`, `plans/M4.5.5-colonies-republics-1899-1910.md`, `plans/bugs/B1738-cape-herschel-barkly-east.md` | planned | changed       | Approach 4                                                                                                                |
| `docs/requirements.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | planned | changed       | Approach 4: the links of M4.6.2 and M4.6.3 parts, lines 290 to 310                                                        |
| `design/canvas/project/board-helpers.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | planned | changed       | Approach 5. Local session                                                                                                 |
| `design/canvas/VERSION`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | planned | changed       | Line 2 after the publish (step 4.5). Local session                                                                        |

## Order of work

1. CI build: Approach 1 and the `word-count.test.ts` row. Run the test.
2. CI build: `plans/TEMPLATE.md`.
3. CI build: merge one plan for each commit, then Approach 4 for the other plans and `docs/requirements.md`. Run `npm run words`.
4. CI build: for each plan, run `git grep -h -v -x -F -f plans/<id>-<slug>.md main -- 'plans/<id>-<slug>-part-*.md'`. It prints each line of the parts on `main` that is not a line of the merged plan. Paste the output in the PR. Each line must be a dropped top line, a moved heading, or a line with a changed link or part name.
5. CI build: the checks of the CI build row. The PR has `hand-back` and stays a draft.
6. Local session: `scope.md` and the `load-agent-files.test.ts` row in one commit, then `writing.md`, `tests.md`, `ci.yml` and `claude-plan.yml`.
7. Local session: run `checkDocLinks` on `main` and on the branch (D3).
8. Local session: `board-helpers.js`. Then do step 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system), with this file as the one edited file and no board. Run the render workflow once.
9. After the merge, the local session does step 8 of the Chore. It finds the links again with `gh issue list --state all`.

## Risks

- **Size of the merge.** The 50 part files hold 2,660 lines. One CI run can stop before it merges each plan. One commit for each plan lets the next run continue from the last pushed commit.
- **Prettier pads a table again.** A changed link in a table cell can change the column width, so the format hook pads each row of that table again. Step 4 then prints those rows. The PR names each such table.
- **A new part file.** A Spec such as #1801 can add a part file before the merge. Before the PR leaves the draft state, the local session merges `main` and runs `git ls-files 'plans/*-part-*.md'`. It merges each new part file as Approach 3 says.
- **Readers of a merged plan.** `scripts/hand-back.mts` and `scripts/pr-checks.mts` read the first `Files that change` and `## Deviations` sections of each changed plan. A merged part adds `### Files that change` sections, but the first section stays the plan's own.

## Proof

| Acceptance check                                                                  | Proven by                                                    |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `budgetFor`: no budget for a plan, 250 for `plans/TEMPLATE.md`                    | `word-count.test.ts`                                         |
| `npm run words` passes with the merged plans                                      | `npm run words` in Evidence                                  |
| `git ls-files 'plans/*-part-*.md'` prints nothing                                 | The command in Evidence                                      |
| `git grep -E -- '-part-[0-9]+\.md'` prints nothing outside this plan              | The command in Evidence                                      |
| Each table row of each deleted part is in its merged plan                         | Order of work step 4, in the PR                              |
| `checkDocLinks` on `plans/` gives no new error                                    | Both outputs in the PR (D3)                                  |
| The too-big rule names only the line cap                                          | `load-agent-files.test.ts`                                   |
| `board-helpers.js` on the canvas has the sha256 of the repo copy; no image change | Step 4.5 `list` output; the render workflow commits no image |
| The checks of `AGENTS.md` › Commands pass                                         | The outputs in Evidence                                      |
| No issue body links a part file                                                   | The search of Order of work step 9, in a PR comment          |

## Deviations

- Order of work step 4: `git grep` has no `-x` option, so the build counted the table rows of each plan (`git grep -c "^|"`: 1,851 each side). A count cannot show that a row is unchanged, so a fix review compared each line. The comparison masks link targets, part names, heading depth and table padding. After the masks, each line of the base plans and parts on `main` is a line of its merged plan, with two exceptions. The PR shows the counts of each plan.
  - 118 of the 3,443 lines are the part H1 lines and top lines that D1 A drops.
  - 12 lines are base-plan lines whose abbreviated part names (`-part-5.md`) changed.
- Approach 3: `git merge-file --union` joined the parts. It misplaced part 13 of M4.6.3, so the build added that part by hand.
- The "Files that change" rows of a merged plan that named a part file now read "`plans/<id>-<slug>.md`, part <n>", as Approach 4 says for plain-text names.
- Order of work step 7: the sandbox blocks `git worktree add`, so the session ran `checkDocLinks` on a `git archive` copy of `origin/main`. It ran no `node --eval`: a script of the session read each `plans/` file.
- Order of work step 8: the canvas file had the sha256 of `main` and the version of `canvas/VERSION`. The session skipped the full sync of step 4.1 and edited only `project/board-helpers.js`.
