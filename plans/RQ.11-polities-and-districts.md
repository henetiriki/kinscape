# Plan: RQ.11: Polities before 1852 and districts after 1910

- **Spec:** #1606
- **Requirement IDs:** [BND-03](../docs/requirements.md#bnd-03), [BND-11](../docs/requirements.md#bnd-11)
- **Status:** approved

## Approach

The change is docs-only. It edits one file, `docs/requirements.md`. Copy each row and each text from the Behaviour steps of #1606, word for word.

1. In the table of _Boundary data to build_, add the Queen Adelaide Province row of step 1 (D1). It goes after "Cape Colony (British)" and before "Republic of Natalia".
2. In the same table, add the four Trek rows of step 2 (D2, D4), in their order. They go after "Colony of Natal" and before "Orange River Sovereignty".
3. In _Build milestones_, add ", from 1652 to today," after "then district layers ([BND-11](#bnd-11))" in the M4 line (D3). The M4 name and the rest of the line keep their text.
4. Run `npm run format`. Keep its output.

Each new cell is narrower than the widest cell of its column on `main`. Prettier then pads only the new rows, and no other row changes. `.prettierrc.json` has `proseWrap: "preserve"`, so the longer M4 line does not wrap.

These readers of `docs/requirements.md` need no change:

- `scripts/__tests__/requirement-links.test.ts` checks the `(#<id>)` links. The edit adds no new link target. The M4 line keeps its `(#bnd-11)` link.
- `scripts/doc-links.mts` skips external links. The new rows have only external links.
- `scripts/github/requirement-prefixes.sh` reads the ID prefixes. The edit adds no prefix.
- `scripts/word-count.mts` gives `docs/requirements.md` no budget.
- No other file quotes the M4 line or names the new polities (`git grep`).

## Files that change

| File                   | Origin  | New / changed | What                                                    |
| ---------------------- | ------- | ------------- | ------------------------------------------------------- |
| `docs/requirements.md` | planned | changed       | Five polity rows (steps 1 and 2). The M4 line (step 3). |

## Order of work

1. Add the Queen Adelaide Province row.
2. Add the four Trek rows.
3. Edit the M4 line.
4. Run `npm run format`.
5. Run the checks of the [checks-per-run table](../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- A copied row can differ from the Spec by one character. Copy each row from the Spec body. Compare the diff with steps 1 to 3.
- A Prettier realignment can hide a changed cell of another row. Check that `git diff --word-diff` shows only the five added rows and the M4 words.

## Proof

| Acceptance check                                                       | Proven by                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| The step 1 row follows "Cape Colony (British)"                         | Diff of `docs/requirements.md`, read in review               |
| The four step 2 rows follow "Colony of Natal", in order                | Diff of `docs/requirements.md`, read in review               |
| M4 has the text of step 3                                              | Diff of `docs/requirements.md`, read in review               |
| Each other line keeps its text                                         | `git diff --word-diff`: only the added rows and the M4 words |
| `npm run words`, `npm run format:check` and the requirement-links test | The build's check output and CI                              |

## Out of scope

- The shapes and the date checks of the five polities: #1597 and #1598.
- The districts after 1910: #1601. Their source: #1604.
- The _District layers, in suggested order_ list and the open question on district order. They keep their text.

## Deviations

- The text of two new rows differs from #1606 so that it follows the STE rules: Queen Adelaide Province and Ohrigstad. The tech lead decides if #1606 gets the same reword.
- The build ran no `e2e:seeded`, lint, knip, copies, typecheck or boundaries check. The change edits only a doc. The CI jobs of the same names run them.
