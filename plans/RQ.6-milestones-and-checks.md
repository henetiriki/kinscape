# Plan: RQ.6: Milestones and checks

- **Spec:** #1340
- **Requirement IDs:** [MAP-05](../docs/requirements.md#map-05), [MAP-07](../docs/requirements.md#map-07), [PIN-01](../docs/requirements.md#pin-01), [PIN-05](../docs/requirements.md#pin-05), [EXP-02](../docs/requirements.md#exp-02), [EXP-04](../docs/requirements.md#exp-04), [BND-08](../docs/requirements.md#bnd-08), [NFR-08](../docs/requirements.md#nfr-08), and the new BND-11 and BND-12
- **Status:** approved

## Approach

The build edits text only. It changes no code, no data and no screen. Each edit below follows one Behaviour item of #1340. The new words of each edited line follow STE.

**`docs/requirements.md`**

1. **Tagged checks (item 1).** Put "(M4) " at the start of the three MAP checks: Kimberley 1875, Bloemfontein 1900-01-01, and the drag from 1890 to 1915. Put "(M6) " at the start of the Gqeberha check under _Historical boundaries and names_.
2. **PIN-05 checks (item 2).** Replace the check "Saving a pin dated 1870 inside today's Free State …" with the three checks of item 2, word for word.
3. **Place search (item 3).**
   - EXP-04: add "The user can give a Place a Place name. Place search lists only the Places that have a Place name".
   - PIN-01: change "searching a known place" to "searching the Places of the Tree by their Place names". The acceptance check on PIN-01 needs this, and item 3 gives the rule.
   - PlaceName row of _Data model_: the column that holds rules is _Notes_. Make it "Follows its Place's Tree. From, to and source id are optional".
   - BND-08 keeps its row. M6 holds it as a remaining Should item, and the (M6) tag puts the Gqeberha check there.
4. **NFR-08 (item 4).** Take NFR-08 out of the M4 entry. Add it to the M1 list of IDs. `Credits.tsx` opens `SourcesDialog.tsx`, which shows each licence from `data/sources.json`.
5. **New IDs (item 5).** Add two rows after BND-10, each with `<a id>` anchors and the priority Must:
   - BND-11: "District layers, in the order of _District layers, in suggested order_, with the post-1994 changes. Homeland layers are BND-12".
   - BND-12: "Homeland layers, from the creation of each homeland to 27 April 1994".
   - The M4 entry cites BND-11 in place of "district layers". The M5 entry cites BND-12 in place of "Homeland layers".
6. **Milestone close (item 6).**
   - _How to read this spec_: delete "and a milestone is done when its listed IDs pass their checks". Add "The acceptance checks are examples, not the whole test."
   - _Build milestones_: replace "Each milestone is one agent plan; it closes when its IDs pass their acceptance checks." with "The PO checks the outcome of a milestone's Intent, then closes it ([Intent, Spec, Plan](how-we-work.md#intent-spec-plan))."
   - The M4 entry ends "and each acceptance check tagged (M4)". The M6 entry ends "and each acceptance check tagged (M6)".
7. **M1 (item 7).** Replace "three easy epochs only: 1910 Union provinces, 1994 provinces, today" with "the epochs of the data: 1910, 1994, 1 Mar 2006 and 3 Apr 2009, with the province renames of 1995, 1997 and 2003". The `validFrom` values of `data/boundaries/` are 94382, 125029, 129355 and 130484: these four days.
8. **Second Account (item 8).** The M2 check "when the tech lead creates a second Account" links to the new row of `docs/infrastructure.md` (`infrastructure.md#adding-an-account`).
9. **MAP-05 (item 9).** Add "The toggle of a level arrives with the first data of that level".
10. **ABT check (item 10).** Delete the check from _People and pins_. Add "Given a Pin dated 'ABT 1850', it shows with an uncertainty halo from 1848 to 1852." to the checks of _Exploring the family over time_. `NEAR_YEARS = 2` in `lib/domain/dates/fuzzy-date.mts` gives the span.
11. **Open question (item 11).** Add the unchecked item of item 11, word for word, before the checked items.

**`docs/infrastructure.md`**

Add one row to the Supabase table, after _Disabling an Account_. The row has about 35 words:

| Setting                                         | Value                                                                                                                                                                         | Why                                                         |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| <a id="adding-an-account"></a>Adding an Account | In the dashboard, add the user with an email and a password (Authentication → Users). Then run `npm run account:add -- <user id> <Tree name>`, with that project's direct URL | v1 has no sign-up. The script adds the Account and its Tree |

**`scripts/word-count.mts`**

Raise the `docs/infrastructure.md` budget from 1000 to 1040: 40 words, the Spec's limit.

## Alternatives considered

- **A `## Adding an Account` section with numbered steps.** It costs a heading and list words. The Supabase table already holds each manual dashboard task, such as _Clearing a sign-in lock_.
- **"(M4)" in the BND-11 row text.** No other row names its milestone except a delivery note. The M4 and M5 entries cite the IDs, so the milestone has one home.

## Files that change

| File                                   | New / changed | What                                                       |
| -------------------------------------- | ------------- | ---------------------------------------------------------- |
| `docs/requirements.md`                 | changed       | Items 1 to 7 and 9 to 11 of the Behaviour, and the M2 link |
| `docs/infrastructure.md`               | changed       | The _Adding an Account_ row                                |
| `scripts/word-count.mts`               | changed       | The `docs/infrastructure.md` budget: 1040                  |
| `scripts/__tests__/word-count.test.ts` | changed       | The `budgetFor` row of `docs/infrastructure.md`: 1040      |
| `.github/workflows/ci-pr-checks.yml`   | changed       | Install the dependencies before the script runs            |

The plan changes the budget, so the `budgetFor` test changes with it (failing-tests rule).

## Order of work

1. Edit `docs/requirements.md`, items 1 to 11 in order.
2. Add the row to `docs/infrastructure.md`. Raise the budget in `scripts/word-count.mts` and its test.
3. Run `npm run format`, then `npm run words` and `npm test`. Then run the other checks of [Commands](../AGENTS.md#commands).
4. In the final PR comment, ask the tech lead to run the _Adding an Account_ steps on `kinscape-preview` before the merge. The tech lead records the result under Evidence.

## Risks

- **Prettier realigns tables.** The EXP-04 cell grows wider than EXP-01, so the whole EXP table realigns, about 12 lines. The other edited cells stay narrower than their column. The diff stays near the Spec's estimate of 120 lines.
- **Word count.** The exact count of `docs/infrastructure.md` is not checked: a hook denies `node -e`. `npm run words` passes at 1000. The build counts the new row with `npm run words`, and cuts words if the row passes 40.
- **Broken anchor.** `scripts/__tests__/requirement-links.test.ts` fails a `requirements.md#<id>` link with no anchor. This plan links no BND-11 or BND-12 anchor, as the build adds them.
- **RQ.7 (#1341) edits the same lines.** It changes the drag check and the M3 and M6 entries. Its values do not clash with this plan. It builds after this Spec merges, so it edits the tagged text.
- **The M1 milestone on GitHub.** `scripts/setup-github.sh` sets the description "three easy epochs" only when it makes the milestone. The milestones exist, so this Spec leaves that file as it is.

## Proof

| Acceptance check                                            | Proven by                                                                        |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Each check sits in a milestone that has its data            | Review of the diff: steps 1, 2 and 10, and the M4 and M6 entries                 |
| M4 and M5 cite BND-11 and BND-12, both Must                 | Review; `requirement-links.test.ts` checks the anchors and each in-page link     |
| M4 and M6 entries take their tagged checks                  | Review of step 6                                                                 |
| EXP-04 and PIN-01 search Places by Place name; BND-08 in M6 | Review of step 3                                                                 |
| EXP-04 lets a user name a Place, and skips unnamed ones     | Review of step 3                                                                 |
| PlaceName: from, to and source id are optional              | Review of step 3                                                                 |
| No "one agent plan"; the close rule links to how-we-work    | `git grep "one agent plan" docs/requirements.md` gives nothing; review of step 6 |
| M1 epochs match `data/boundaries/`                          | Review of step 7 against the `validFrom` values                                  |
| The PIN-05 checks                                           | Review of step 2                                                                 |
| The ABT check under EXP, 1848 to 1852                       | Review of step 10 against `NEAR_YEARS`                                           |
| The town-name open question                                 | Review of step 11                                                                |
| A second Account signs in on `kinscape-preview`             | The tech lead runs the steps before the merge; PR Evidence records the result    |
| `npm run words` and `npm test` pass                         | Both outputs under Evidence                                                      |

## Out of scope

- The PlaceName table, the form field and place search: the M3 Intent #58.
- The text of NFR-01, NFR-04 and EXP-07: RQ.7 (#1341).

## Deviations

- `scripts/doc-links.mts`: the new links from `docs/requirements.md` to `how-we-work.md` and `infrastructure.md` close link cycles. The build adds five files to the big allowlist entry: `docs/infrastructure.md`, `docs/repo-settings.md`, `docs/requirements.md`, `.github/agent/shared-ci.md` and `.claude/rules/topics/writing.md`.
- Big: `ci-pr-checks.yml` runs `npm ci --ignore-scripts` with the npm cache. C.1351 (#1354) added a `zod` import to `scripts/pr-checks.mts`, and the job had no install, so `pr-checks` failed on each PR. The tech lead put the fix in this PR.
