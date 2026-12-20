# Plan: MS.1: Requirements for the land texture, the coast and close Pins

- **Spec:** #1567
- **Requirement IDs:** [MAP-02](../docs/requirements.md#map-02), [BND-05](../docs/requirements.md#bnd-05), [EXP-08](../docs/requirements.md#exp-08)
- **Status:** approved

## Approach

The build edits `docs/requirements.md` only, and no code. It writes each text of the Spec word for word. Each table row stays one line. Each priority stays as it is.

Texts that the build writes:

1. **MAP-02 (line 59).** The cell becomes Behaviour 1 of the Spec. The priority stays Must.
2. **BND-05 (line 89).** The cell becomes Behaviour 2. The priority stays Must.
3. **EXP-08 (line 165).** The cell becomes Behaviour 3. The priority stays Could.
4. **Basemap (line 307).** "hillshade, coastline and rivers only" becomes "paper texture, coastline and rivers only". The sentence on rivers stays.
5. **Acceptance checks of _Map and live date control_.** The check of Behaviour 5 follows line 77.
6. **Acceptance checks of _Historical boundaries and names_.** The check of Behaviour 6 follows line 102.
7. **Acceptance checks of _Exploring the family over time_.** The two checks of Behaviour 7 follow line 182, in the Spec's order.

Each new check has a blank line before it, as the present checks do. The new checks carry no milestone tag, because the Spec texts give none. After the edits, `npm run format` sets the table widths.

## Alternatives considered

- Tag the new checks with a milestone, such as (M6). Rejected: the Spec gives each text word for word, and #1565 takes EXP-08 out of M6.

## Files that change

| File                   | Origin  | New / changed | What                                                                |
| ---------------------- | ------- | ------------- | ------------------------------------------------------------------- |
| `docs/requirements.md` | planned | changed       | MAP-02, BND-05, EXP-08, the Basemap line and four acceptance checks |

## Order of work

1. Edit `docs/requirements.md`: items 1 to 7.
2. Run `npm run format`, then the checks of [Commands](../AGENTS.md#commands).
3. Run `git grep -n -i -E "terrain|hillshade" -- docs/requirements.md`. Expect no match.
4. Compare `git diff -w origin/main` with each item. Check that no other requirement changed.

## Risks

- The new MAP-02 cell is the longest of the _Map and live date control_ table. `npm run format` then widens each row of that table. Review the diff with `git diff -w`, because only the edited rows change words. The new BND-05 and EXP-08 cells are shorter than the longest cell of their tables, so those tables keep their widths.
- With the wider table, the diff is about 30 lines. That is under the 40 lines of the Spec estimate and under the cap of `scripts/pr-checks.mts`.
- On `main`, the only "terrain" and "hillshade" words of the file are at lines 59 and 307. Items 1 and 4 remove both.
- No code reads the text of MAP-02, BND-05 or EXP-08. Tests and boards cite only the IDs, and the IDs and anchors stay. `scripts/__tests__/requirement-links.test.ts` and `doc-links.test.ts` check the anchors. `scripts/word-count.mts` gives `docs/requirements.md` no word budget.
- The map has no paper texture and no groups of close Pins until MS.3 (#1569) and MS.5 (#1571) merge. The coast keeps its border line until MS.4 (#1570) merges. The new checks fail on the app until then, as the Spec's concern says.

## Proof

| Acceptance check                                                  | Proven by                                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| MAP-02, BND-05 and EXP-08 have the Behaviour texts and priorities | Review of lines 59, 89 and 165                                                        |
| No "terrain" and no "hillshade", in any letter case               | `git grep -n -i -E "terrain\|hillshade" -- docs/requirements.md` finds nothing        |
| Each new check is at the end of its list                          | Review of the three lists                                                             |
| Each other requirement keeps its text                             | `git diff -w origin/main` shows only the rows and lines of items 1 to 7               |
| `npm run words` and `npm run format:check` pass                   | Both commands; `requirement-links.test.ts` and `doc-links.test.ts` pass in `npm test` |

## Out of scope

- `design/topics/map.md`, `design/topics/feedback.md`, the tokens and the boards: MS.2 (#1568).
- The app: MS.3 (texture), MS.4 (borders and coast) and MS.5 (close Pins).
- The text of M6 and of #60. Neither names EXP-08.

## Deviations
