# Plan: RQ.10: EXP-05 chain over the span

- **Spec:** #1488
- **Requirement IDs:** [EXP-05](../docs/requirements.md#exp-05), [PIN-05](../docs/requirements.md#pin-05)
- **Status:** approved

## Approach

The change is docs-only. It edits one file, `docs/requirements.md`, in the section _Exploring the family over time_.

1. Replace the requirement cell of the EXP-05 row with the text of Behaviour step 1 of #1488 (D1 and the empty-span rule), word for word. The ID cell and the priority (Should) keep their text.
2. Add the D2 check after the "ABT 1850" check and before the first "(M6)" check. It has no milestone tag. Put one blank line before it, as the other checks of the file have.
3. Run `npm run format`. Prettier keeps the column width if the new EXP-05 text fits it. Keep the output of Prettier in each case.

No other line changes. PIN-05, the _People and pins_ paragraph that cites EXP-05, the section intro and _Build milestones_ keep their text. M3 takes EXP-05 by the "[EXP-01](#exp-01) to [EXP-05](#exp-05)" line.

These readers of `docs/requirements.md` need no change:

- `scripts/__tests__/requirement-links.test.ts` checks each `(#<id>)` link in the file. The new `(#pin-05)` link has the anchor `<a id="pin-05"></a>`.
- `scripts/doc-links.mts` checks the links of the file. The new link is in the same file.
- `scripts/github/requirement-prefixes.sh` reads the ID prefixes. The edit adds no prefix.
- `scripts/word-count.mts` gives `docs/requirements.md` no budget.
- `design/DESIGN.md` names "Person panel … (EXP-05 to EXP-07)". It quotes no EXP-05 text.

## Files that change

| File                   | New / changed | What                                                                   |
| ---------------------- | ------------- | ---------------------------------------------------------------------- |
| `docs/requirements.md` | changed       | Reword the EXP-05 cell. Add one check after the "ABT 1850" check (D2). |

## Order of work

1. Reword the EXP-05 cell.
2. Add the check.
3. Run `npm run format`.
4. Run the checks of the [checks-per-run table](../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- The new text can differ from the Spec by one word. Copy each text from the Spec body. Compare the diff with Behaviour steps 1 and 2.
- A Prettier realignment can hide a changed cell of another row. Check that the diff of each other row changes only spaces (`git diff --word-diff`).

## Proof

| Acceptance check                                       | Proven by                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| EXP-05 has the text of step 1 and priority Should      | Diff of `docs/requirements.md`, read in review                   |
| The check follows "ABT 1850" and has no milestone tag  | Diff of `docs/requirements.md`, read in review                   |
| PIN-05, the _People and pins_ paragraph and milestones | `git diff --word-diff`: no change on those lines, or only spaces |
| `npm run words` and `npm run format:check` pass        | CI and the build's check output                                  |

## Out of scope

- The Person panel, its route and its boards (#1477 to #1486).
- The section intro "only pins true on that date are shown". It describes the map.
- The sort of the Person Pins route. #1478 D2 sets it. If #1478 D2 gets B, #1478 rewords EXP-05.
- The close of #1367. Its PO check reads EXP-05 after this Spec merges.

## Deviations

- Big: the review found no sort rule for a Pin with an empty span (PIN-08 reaches it). The tech lead chose to add "(by its date, if the span is empty)" to the EXP-05 cell. The review fix rewords Behaviour step 1 and D1 option A of #1488 to the same text, with a cite. #1478 D2 needs a PO look.
