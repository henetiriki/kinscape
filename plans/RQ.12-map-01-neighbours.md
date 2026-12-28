# Plan: RQ.12: The neighbours in MAP-01

- **Spec:** #1739
- **Requirement IDs:** [MAP-01](../docs/requirements.md#map-01)
- **Status:** approved

## Approach

Replace the text of the Requirement cell of MAP-01 in `docs/requirements.md` with the text of Spec step 1. Keep the anchor, the ID and the priority. Then run `npm run format`.

The new text is shorter than the widest cell of that column. So Prettier pads only the MAP-01 row, and no other line of the table changes.

No code, data or test reads the MAP-01 text. `git grep` finds the old words "neighbouring border areas" only on line 58 of `docs/requirements.md`.

## Decisions

**D3 · The first day of eSwatini before #1722 merges** · Decides: PO

The Spec gives eSwatini from 13 February 1895. On `main`, the first name, type and shape of `eswatini` start on 31 May 1910 (day 94382 in `data/polities.json` and `data/boundaries/today.geojson`). #1722 (M4.4.7) adds the shape from 13 February 1895. It is open and does not block #1739. The row "Swaziland, ZAR protectorate" of the polity table in `docs/requirements.md` already starts on 13 February 1895.

- **A.** Build now with 13 February 1895. MAP-01 states the target, as the polity table does. Until #1722 merges, the map draws eSwatini from 31 May 1910 only.
- **B.** Add #1722 as a blocker of #1739. The build waits until the map draws the shape of 1895.
- **C.** Build now with 31 May 1910. The build of #1722 then changes MAP-01. This changes Spec step 1, and #1722 changes no row of `docs/requirements.md` now.
- **Other:** your own.

Recommended: A, because MAP-01 then states the target, as the polity table does.

**Answer: A** (@henetiriki)

## Files that change

| File                               | Origin  | New / changed | What                                    |
| ---------------------------------- | ------- | ------------- | --------------------------------------- |
| `docs/requirements.md`             | planned | changed       | The Requirement cell of MAP-01 (step 1) |
| `plans/RQ.12-map-01-neighbours.md` | planned | new           | This plan                               |

## Order of work

1. Replace the Requirement cell of MAP-01 with the text of Spec step 1.
2. Run `npm run format`. Keep its output.
3. Run `git diff main -- docs/requirements.md`. Check that only line 58 changes.
4. Run the checks of the CI build row in [`tests.md`](../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- If #1722 changes the first day of eSwatini, MAP-01 is wrong. The Spec says to change the text of step 1 then.
- Neither neighbour has a shape from 11 October 1899 to 31 May 1910. #1600 draws them there. MAP-01 does not name this gap.

## Proof

| Acceptance check                                       | Proven by                                                                                             |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| MAP-01 has the text of step 1                          | Review of the diff of line 58 against Spec step 1                                                     |
| Each other line of `docs/requirements.md` is the same  | `git diff main -- docs/requirements.md` shows one changed line                                        |
| `npm run words`, `format:check` and the link test pass | `npm run words`, `npm run format:check`, `npx vitest run scripts/__tests__/requirement-links.test.ts` |

## Out of scope

- The shapes of Basutoland and Swaziland from 1899 to 1910: #1600.
- Swaziland from 1895 to 1899: #1722. Tongaland: #1723.

## Deviations
