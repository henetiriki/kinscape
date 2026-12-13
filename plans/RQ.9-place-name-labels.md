# Plan: RQ.9: Place name labels

- **Spec:** #1459
- **Requirement IDs:** EXP-09 (new: this Spec adds its anchor), [EXP-04](../docs/requirements.md#exp-04), [BND-08](../docs/requirements.md#bnd-08)
- **Status:** approved

## Approach

The change is docs-only. It edits one file, `docs/requirements.md`, in the section _Exploring the family over time_.

1. Add the EXP-09 row after EXP-08. The ID cell follows the anchor format of each other row: `<a id="exp-09"></a>EXP-09`. The requirement cell has the Spec text word for word. The priority is Should (D1, D3 of #1459).
2. Add the three "(M6)" checks after the "ABT 1850" check, in the Spec order. Put one blank line before each check, as the other checks of the file have.
3. Run `npm run format`. Prettier realigns the table, because the EXP-09 text is longer than the EXP-04 text.

No other line changes. EXP-04, BND-08, MAP-06, the open questions and _Build milestones_ keep their text. M6 takes EXP-09 by the "Remaining Should and Could items" line, and it takes the checks by their "(M6)" tag.

These readers of `docs/requirements.md` need no change:

- `scripts/__tests__/requirement-links.test.ts` checks that each `requirements.md#<id>` link has an anchor. No file links to `#exp-09`, so the plan names EXP-09 with no link.
- `scripts/github/requirement-prefixes.sh` reads the ID prefixes. EXP is an existing prefix.
- `scripts/doc-links.mts` checks the links of the file. The edit adds no link.
- `scripts/word-count.mts` gives `docs/requirements.md` no budget.

## Files that change

| File                   | New / changed | What                                                                                   |
| ---------------------- | ------------- | -------------------------------------------------------------------------------------- |
| `docs/requirements.md` | changed       | Add the EXP-09 row after EXP-08 and the three "(M6)" checks after the "ABT 1850" check |

## Order of work

1. Add the EXP-09 row.
2. Add the three checks.
3. Run `npm run format`.
4. Run the checks of the [checks-per-run table](../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- The EXP-09 text can differ from the Spec by one word. Copy the text from the Spec body. Compare the diff with Behaviour step 1.
- A Prettier realignment hides a changed cell of another row. Check that the diff of each other row changes only spaces (`git diff --word-diff`).

## Proof

| Acceptance check                                        | Proven by                                                             |
| ------------------------------------------------------- | --------------------------------------------------------------------- |
| EXP-09 follows EXP-08, Should, labels while a Pin shows | Diff of `docs/requirements.md`, read in review                        |
| One label per Place; no label with no valid name        | Diff of `docs/requirements.md`, read in review                        |
| Three "(M6)" checks after "ABT 1850", in order          | Diff of `docs/requirements.md`, read in review                        |
| No milestone line names EXP-09                          | Diff of `docs/requirements.md`: no line of _Build milestones_ changes |
| EXP-04, BND-08 and the BND-08 open question unchanged   | `git diff --word-diff` shows only spaces on those lines               |
| `npm run words` and `npm run format:check` pass         | CI and the build's check output                                       |

## Out of scope

- The label board and the map layer of EXP-09. The slicing of M6 makes them.
- BND-08 and its open question.
- The Place name in search, the Pin form and the Pin popup (#1416, #1418, #1420).

## Deviations

- The three "(M6)" checks use short sentences, not the text of Behaviour step 2 of #1459. STE rule 2 sets the limit. The tech lead can update the Spec to match.
