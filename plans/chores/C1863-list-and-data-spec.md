# Plan: C1863: Define the List and the Data Spec, and make a Data Spec plan link its List

- **Spec:** #1863
- **Requirement IDs:** None. The Chore changes docs, rules and plans.
- **Status:** approved

## Approach

This plan names no old path, so the search check of the Chore also passes on this file. It names each renamed plan by its id or its new path.

1. **Glossary.** Add two rows to _Glossary terms_, in A to Z order (D5):
   - **Data Spec:** a Spec whose title starts `Data:`. It draws the rows of one List.
   - **List:** the plan of a `List:` Spec, or a plan whose file name starts `M4.` and ends in `-list.md` (D1, D6). It holds rows and their decisions. It changes no code and no data. A local session writes it, because a CI run cannot read the scans. Avoid: list plan, data plan.
2. **How we work.** Add the section "Lists and Data Specs" after _Decisions_. It says the three facts of step 2, with "List" written as the term (D4):
   - A List holds each row once.
   - A Data Spec names the path of its List in its Summary.
   - The plan of a Data Spec links the parts of the List and names the row ids. It copies no date, place or page.

   The last sentence of the section links the rule: "The [List rule](../.claude/rules/topics/plans.md#lists) gives the steps." The local session adds that sentence with the anchor (Order of work step 6).

3. **Plan rule.** Add `<a id="lists"></a>**Lists.**` at the end of _Before you draft_. It gives the facts of step 2 as instructions, in words that differ from `how-we-work.md` (D2). Draft:
   - "In the Summary of a Data Spec, give the path of its List. In its plan, link each part of the List with its row ids. Copy no date, place or page from the List."
   - "If the build finds a wrong row, edit the List in the same PR. Name the row in _Files that change_ and under `## Deviations`. If the fix changes a date, write a "Big:" line."

   Set the budget of `plans.md` to its new count. On `main` the file has 610 words of a 610 budget, so the raise equals the words added.

4. **Rename.** Run `git mv` on the five plans. Each new name adds `-list` before `.md`. No heading changes, so each anchor holds.
5. **Links.** In each file that names an old path, write the new path. Keep the anchor of each link. In M4.4.2 › _Corrections to M4.3_, change only the path in the four _Old row_ cells (D3).
6. **Issues.** In #1840, #1842, #1844, #1847 and #1850, write `plans/M4.3.2-african-areas-1871-list.md` in place of the M4.3.2 path. Each body names it once, in _Behaviour and UX_.

## Decisions

D1 to D4 come from the refresh of #1863. D5 is a choice of this plan. D6 comes from the review of the build.

**D1 · What a List covers** · Decides: Tech lead

Step 1 defines a List as the plan of a Spec whose title starts `List:`. Step 4 renames five plans to end in `-list.md`, but their Specs (#1691, #1717, #1756, #1790, #1791) have no `List:` title. The open `List:` Specs #1840, #1842, #1844, #1847 and #1850 name the M4.3.2 plan as the model of a List.

- **A.** The glossary row also covers a plan whose file name ends in `-list.md`. The five renamed plans, M4.8.6 and M4.8.8 are then Lists, and M4.2.1 is not. Cost: about ten more words in the glossary.
- **B.** The row keeps the words of step 1. Cost: the five renamed plans are no Lists, so the new rule does not cover a Data Spec that draws their rows.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The same text in two files** · Decides: Tech lead

Step 3 puts "the same text as step 2" in `.claude/rules/topics/plans.md`. `scripts/__tests__/rule-copies.test.ts` fails if `docs/how-we-work.md` holds a sentence of a topic file with eight or more words. A done check of the Chore says that `npm test` passes.

- **A.** `plans.md` gives the rule as instructions. The section of `how-we-work.md` gives the same facts in other words and links the rule. Cost: the two texts must stay different.
- **B.** Only `plans.md` holds the rule. The section of `how-we-work.md` holds one sentence and a link. Cost: the done check of `how-we-work.md` needs new words.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · A path inside a row of a List** · Decides: Tech lead

Step 5 changes each link to an old path, and a done check says that no file names one. A Constraint says "Do not change a row of any list". Four rows of the _Corrections to M4.3_ table of M4.4.2 name the M4.3.2 path in their _Old row_ cell.

- **A.** The build changes only the path in those four cells. No date, place or page changes. Cost: the format hook pads the table again.
- **B.** The four rows keep the old path, and the search check names M4.4.2 as its one exception. Cost: the done check needs new words, and the four cells name a missing file.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · The word "list"** · Decides: Tech lead

STE rule 4 gives each word one meaning. The rules already use "list" for a vertical list (`writing.md`, STE rule 15) and as a verb (`.github/agent/shared-evidence.md`). Step 2 writes "A list holds each row once".

- **A.** The new text writes the term as "List", as it writes "Spec" and "Pin". A lowercase "list" keeps its common meaning. Cost: none.
- **B.** The new text writes "list". Cost: one word with two meanings in the same files.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D5 · The table of the two glossary rows** · Decides: Tech lead

`docs/glossary.md` has two tables. _Terms defined elsewhere_ links the file that owns each meaning. _Glossary terms_ has an _Avoid_ column, and step 1 names names to avoid.

- **A.** Both rows go in _Glossary terms_. The _Avoid_ cell of List holds "list plan, data plan". Cost: none.
- **B.** Both rows go in _Terms defined elsewhere_, and link the new section of `how-we-work.md`. Cost: no cell holds the names to avoid.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D6 · The name test of a List** · Decides: Tech lead

D1 A says a plan whose file name ends in `-list.md` is a List. Six more plans end that way and change code: `DL.28.3-sources-list`, `GEO.11-ocean-list`, `M2.9.6-people-list`, `M3.3.8-search-results-list`, `SC.6-breakpoint-list` and `C1554-edited-tests-allow-list`.

- **A.** The glossary row says the file name starts `M4.` and ends in `-list.md`. The seven List plans match, and the six do not. Cost: a List in a later milestone needs a new glossary edit.
- **B.** The row names the seven plan ids. Cost: each new List needs a glossary edit, and the row grows by about 15 words.
- **C.** Rename the six plans. Cost: a bigger diff, and plans that are not part of this Chore change.
- **Other:** your own.

**Answer: A** (@henetiriki, in the local fix review)

## Alternatives considered

- A stub file at each old path that links the new path. The search check wants no file at or naming an old path, so the stub fails it.

## Files that change

| File                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Origin  | New / changed | What                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------- | ----------------------------------------------------------------------------------------------------- |
| `docs/glossary.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                   | planned | changed       | Approach 1. CI build                                                                                  |
| `docs/how-we-work.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                | planned | changed       | Approach 2. CI build, then the link sentence in the local session                                     |
| `.claude/rules/topics/plans.md`                                                                                                                                                                                                                                                                                                                                                                                                                                      | planned | changed       | Approach 3. Local session                                                                             |
| `scripts/word-count.mts`                                                                                                                                                                                                                                                                                                                                                                                                                                             | planned | changed       | The budget of `plans.md`: its new count. Local session, in the commit of `plans.md`                   |
| `scripts/__tests__/word-count.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                               | planned | changed       | The `plans.md` case gets the new budget. Local session, in the commit of `plans.md`                   |
| `scripts/__tests__/plan-rule-citations.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                      | planned | changed       | `lists` joins the anchors of _Before you draft_, after `decisions`. Local session, in the same commit |
| `plans/M4.3.2-african-areas-1871-list.md`, `plans/M4.4.2-african-areas-1899-list.md`, `plans/M4.5.2-african-areas-1910-list.md`, `plans/M4.6.2-first-districts-1910-list.md`, `plans/M4.6.3-first-districts-after-1910-list.md`                                                                                                                                                                                                                                      | planned | renamed       | Approach 4, then the links of Approach 5. M4.4.2: D3                                                  |
| `plans/M4.3.9-south-east-areas.md`, `plans/M4.4.11-african-areas-north-west.md`, `plans/M4.5.9-african-areas-1899-1910.md`, `plans/M4.6.6-first-cape-districts.md`, `plans/M4.6.9-natal-free-state-transvaal.md`, `plans/M4.6.10-districts-to-today.md`, `plans/M4.8.2-cited-sources.md`, `plans/M4.8.4-contradicting-district-shapes.md`, `plans/M4.8.6-khoekhoe-areas-list.md`, `plans/M4.8.8-south-east-areas-list.md`, `plans/chores/C1813-merge-split-plans.md` | planned | changed       | Approach 5                                                                                            |
| `docs/requirements.md`                                                                                                                                                                                                                                                                                                                                                                                                                                               | planned | changed       | Approach 5: 18 names of an old path                                                                   |

## Order of work

1. CI build: run `git mv` on the five plans, in one commit.
2. CI build: Approach 5 in the plans and in `docs/requirements.md`. Then run `git grep -n -E '(african-areas-(1871|1899|1910)|first-districts-(1910|after-1910))\.md'`. It must print nothing.
3. CI build: `docs/glossary.md`, and the section of `docs/how-we-work.md` without the link sentence.
4. CI build: Approach 6. Name each reworded issue in the PR body.
5. CI build: the checks of the CI build row. The PR has `hand-back` and stays a draft.
6. Local session: in one commit, `plans.md`, the link sentence of `how-we-work.md`, `word-count.mts` and the two tests. The test of rule citations fails on the link until the anchor exists, so these change together. Run `npm run words` and `npm test`.
7. Local session: merge `main`, and run the search of step 2 again.

## Risks

- **Room in `how-we-work.md`.** A manual count puts it at about 1,170 of 1,280 words. The section adds about 60. If it passes the budget, the build writes a "Big:" line: the Chore raises only the budget of `plans.md`.
- **A new link to an old path.** An open PR can add one before this PR merges. PR #1861 (M4.8.7) adds none today. Step 7 finds a later one.
- **Prettier pads a table again.** A changed path in a table cell changes the column width. The diff of `docs/requirements.md` and M4.4.2 then shows each row of that table. The PR names each such table.
- **An issue before the merge.** The five issues name the new path before `main` has it. If this PR closes with no merge, the tech lead restores their old text.

## Proof

| Acceptance check                                                  | Proven by                                                            |
| ----------------------------------------------------------------- | -------------------------------------------------------------------- |
| `docs/glossary.md` has one row each for List and Data Spec        | The diff                                                             |
| `docs/how-we-work.md` has the section, and it links the rule      | The diff; `plan-rule-citations.test.ts` checks the `lists` anchor    |
| `plans.md` holds the rule and the wrong-row step                  | The diff; `rule-copies.test.ts` finds no copy in `how-we-work.md`    |
| `npm run words` passes, and the raise equals the words added      | `npm run words` output and the count of `plans.md` in Evidence       |
| Each of the five plans ends in `-list.md`; M4.2.1 does not change | `git ls-files plans` and `git diff --stat main` in Evidence          |
| No file names an old path                                         | The search of Order of work step 2, in Evidence                      |
| #1840, #1842, #1844, #1847 and #1850 name no old path             | `gh issue view` of each, in the PR                                   |
| `npm run lint`, `npm run format:check` and `npm test` pass        | The outputs in Evidence; the doc-links test checks `requirements.md` |

## Out of scope

- `plans/M4.2.1-african-area-sources.md` and `design/canvas/`: a design system step.
- The text of a closed issue or a merged PR body.
- `plans/TEMPLATE.md`.
- The Summary of an open Data Spec. Each Data Spec whose List exists on `main` (#1836, #1838, #1839) already names its path.

## Deviations

- The Data Spec row of `docs/glossary.md` has no _Avoid_ entry. `data plan` stays on the List row only.
- The List row limits the `-list.md` test to plans that start `M4.` (D6).
- The `plans.md` budget is 676 words, not the 677 that the first build set. The rule sentence is one word shorter.
- Step 3 of #1863 now says that the rule gives the facts in its own words (D2).
