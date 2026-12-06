# Plan: RQ.8: PIN-05 computes on read

- **Spec:** #1379
- **Requirement IDs:** [PIN-05](../docs/requirements.md#pin-05)
- **Status:** approved

## Approach

The change is text in `docs/requirements.md` only. It adds no code and no test. The build makes the five edits of the Spec, _Behaviour and UX_:

1. **PIN-05 (line 125, D1).** The requirement cell gets the Spec text word for word. The link `[Data model](#data-model)` goes to the `## Data model` heading. The new cell is shorter than the PIN-10 cell, so the _Pins_ table keeps its widths.
2. **The PIN-05 checks (lines 137, 139 and 141).** Each "it stores" becomes "it shows". The 1870 check and the "Union of South Africa" check keep "(M4)".
3. **The new check (D3).** It goes after line 141, with a blank line before it, as the other checks have. It has no milestone tag.
4. **The Pin row (line 179).** The key fields drop ", jurisdiction (cached)". The note cell becomes empty. The Pin cell was the widest in _Key fields_, so Prettier realigns each row of the _Data model_ table.
5. **The tech line (line 283, D2).** The _Jurisdiction lookup_ line gets the Spec text word for word. It names no PostGIS.

The build runs `npx prettier --write docs/requirements.md` after the edits.

## Alternatives considered

- Edit the _Key concepts_ row and the glossary row of "Jurisdiction chain", which say "on a date". The Spec does not name them. A chain over a span is the chain of each day of it, so both rows stay true.

## Files that change

| File                           | New / changed | What                                                                                  |
| ------------------------------ | ------------- | ------------------------------------------------------------------------------------- |
| `docs/requirements.md`         | changed       | PIN-05 row; the three Bloemfontein checks; a new PIN-05 check; the Pin row; tech line |
| `plans/RQ.8-pin-05-on-read.md` | changed       | Status and Deviations                                                                 |

## Order of work

1. CI build: make edits 1 to 5 of _Approach_ in `docs/requirements.md`.
2. CI build: run `npx prettier --write docs/requirements.md`.
3. CI build: run `npm test -- scripts/__tests__/requirement-links.test.ts scripts/__tests__/doc-links.test.ts`. These check the `pin-05` anchor and the `#data-model` link.
4. CI build: run all of [Commands](../AGENTS.md#commands). Paste the output in Evidence.

## Risks

- The tech line describes M3.1.2 (#1370), which is not on `main`. The Spec flags this, and D2 accepts it.
- `npm run words` sets no budget for `docs/requirements.md`. So the check passes on any length, and only review keeps the text short.
- MAP-07, EXP-05, the _Key concepts_ row and the glossary row still say "on a date". The Spec leaves EXP-05 to M3.4 (#1367).

## Proof

| Acceptance check                                                                   | Proven by                                                                                                                               |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| PIN-05, its checks and the Pin row say nothing of a stored or cached chain         | Review of the PIN-05 row, its four checks and the Pin row; `git grep -n -i cache docs/requirements.md` in Evidence shows no hit in them |
| PIN-05 covers the span, or the date if the span is empty                           | Review of the PIN-05 row                                                                                                                |
| The three Bloemfontein checks say "shows"; two keep "(M4)"                         | `git grep -n Bloemfontein docs/requirements.md` in Evidence                                                                             |
| One check says a Pin shows a Polity that a deploy adds, with no tag                | Review of the new check                                                                                                                 |
| The Pin row names no jurisdiction, and its note is empty                           | Review of the Pin row                                                                                                                   |
| The _Jurisdiction lookup_ line names Turf.js in the browser and on the server only | Review of the line; `git grep -n PostGIS docs/requirements.md` in Evidence shows no hit                                                 |
| `npm run words` and `npm run format:check` pass                                    | Their output in Evidence                                                                                                                |

## Out of scope

- EXP-05 and the Person panel: M3.4 (#1367).
- The code of the chain: M3.1.2 (#1370) and M3.1.4 (#1372).
- The parent Intent #1373. The Spec's D1 and D2 already change more than it proposes.

## Deviations

- The _Jurisdiction lookup_ line starts with a lowercase "point-in-polygon", as the other tech lines do after a bold label.
- `git grep PostGIS` still hits the _Storage_ line, which says "without PostGIS". The _Jurisdiction lookup_ line has no hit.
- The deploy check is shorter than the Spec text, to keep to 25 words: "Given a Pin in no Polity, when a deploy adds a Boundary version over its Place and span, then the unedited Pin shows that Polity."
