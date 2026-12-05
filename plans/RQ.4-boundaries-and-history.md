# Plan: RQ.4: Boundaries and history

- **Spec:** #1338
- **Requirement IDs:** [BND-01](../docs/requirements.md#bnd-01), [BND-05](../docs/requirements.md#bnd-05), [BND-07](../docs/requirements.md#bnd-07), [MAP-01](../docs/requirements.md#map-01), [MAP-02](../docs/requirements.md#map-02), [MAP-05](../docs/requirements.md#map-05)
- **Status:** approved

## Approach

The Spec gives the final text, word for word. The build copies it and writes no text of its own. It changes no code.

- Read the text from the issue body with `gh issue view 1338 --json body --jq .body`.
- Copy each entry of **New row text** into its row with Edit. Keep each ID cell, each `<a id>` anchor and each Priority cell.
- Replace `docs/requirements.md:184` to `:192` with the **New section text**, without the code fence around it. Keep the _Boundary data to build_ heading, the _District layers, in suggested order_ list and the _Candidate sources to evaluate_ line.
- Delete `docs/media/polity-timeline.png` with `git rm -f`. Only `docs/requirements.md:186` links it.
- Let Prettier realign each table. The Edit hook and `npm run format` do this.
- Check the copy by machine. For each sentence and each table cell of the Spec text, run `git grep -F "<text>" -- docs/requirements.md docs/glossary.md`. Each run finds one line.

## Files that change

| File                                   | New / changed | What                                                                                                                                                                                                                                      |
| -------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/requirements.md`                 | changed       | Key concepts (Polity, Jurisdiction chain), MAP-01, MAP-02, MAP-05, BND-01, BND-07, Data model (Polity, BoundaryVersion), _Boundary data to build_ (`:184` to `:192`, district item 4), the end of _Not in v1_, the homeland open question |
| `docs/glossary.md`                     | changed       | The meaning cells of Polity and Jurisdiction chain                                                                                                                                                                                        |
| `docs/media/polity-timeline.png`       | deleted       | The timeline image. The table replaces it                                                                                                                                                                                                 |
| `plans/RQ.4-boundaries-and-history.md` | new           | This plan                                                                                                                                                                                                                                 |

## Order of work

1. Edit `docs/requirements.md`, top to bottom:
   1. Key concepts: Polity and Jurisdiction chain.
   2. MAP-01, MAP-02 and MAP-05.
   3. BND-01 and BND-07.
   4. Data model: the Polity fields cell and the BoundaryVersion notes cell.
   5. _Boundary data to build_: replace `:184` to `:192` with the **New section text**.
   6. _District layers, in suggested order_, item 4. Keep the `4.  ` marker.
   7. _Not in v1_: replace the text from "and boundaries beyond" to the end of the line.
   8. _Open questions_: the line on homeland detail.
2. Edit `docs/glossary.md`: the Polity and Jurisdiction chain meaning cells.
3. Run `git rm -f docs/media/polity-timeline.png`.
4. Run `npm run format`.
5. Run the `git grep -F` check of the Approach for each sentence and cell.
6. Run `git grep polity-timeline` and `git diff --stat origin/main`.
7. Run all of [Commands](../AGENTS.md#commands).

## Risks

- **Prettier realigns whole tables.** The longer cells widen the Key concepts, MAP, BND and glossary tables. The diff can reach about 250 lines. This is under the `CAP` of 660 in `scripts/pr-checks.mts`. Acceptance check 3 allows new column widths.
- **A copy error in a date or a link.** Step 5 of the Order of work finds each sentence and cell that differs from the Spec.
- **BND-07 and the validator differ until #1343 merges.** The new BND-07 lets a Polity end and return later. `checkContiguous` in `scripts/validate-boundaries.mts` still fails a gap. No file in `data/` has a gap yet, so `npm run validate:boundaries` still passes.
- **The glossary word budget.** `scripts/word-count.mts` gives `docs/glossary.md` 1,200 words. The two cells add about 7 words. `docs/requirements.md` has no budget.
- **Broken links.** The new text links `#bnd-01`, `#bnd-03`, `#bnd-04` and `#bnd-05`. Each anchor exists. `scripts/__tests__/requirement-links.test.ts` fails on a missing anchor.

## Proof

| Acceptance check                                                                      | Proven by                                                             |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1. The _Boundary data to build_ text matches the **New section text**                 | The `git grep -F` check of each sentence and cell; review of the diff |
| 2. `git grep polity-timeline` finds nothing, and the image does not exist             | `git grep polity-timeline` output in the PR Evidence                  |
| 3. Each row of the **New row text** matches, with ID cells, anchors and Priority kept | The `git grep -F` check; `requirement-links.test.ts` for the anchors  |
| 4. `git diff --stat` lists only the four files                                        | `git diff --stat origin/main` output in the PR Evidence               |
| 5. `npm run words` and `npm test` pass                                                | Their output in the PR Evidence                                       |

## Out of scope

The Spec's _Out of scope / carried forward_ list holds each item. RQ.5 (#1339) edits other rows of the same tables after this Spec merges.

## Deviations

- Big: `git grep polity-timeline` finds five lines of this plan file, so acceptance check 2 ("finds nothing") fails. The plan must name the image to describe its deletion. No other file names the image. The tech lead or the PO can accept the plan file as the exception, or change the check in #1338.
