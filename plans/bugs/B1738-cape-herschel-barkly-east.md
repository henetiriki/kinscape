# Plan: B1738: The Cape from 1850 to 1866 leaves out Herschel and Barkly East

- **Spec:** #1738
- **Requirement IDs:** [BND-01](../../docs/requirements.md#bnd-01), [BND-05](../../docs/requirements.md#bnd-05), [BND-06](../../docs/requirements.md#bnd-06), [BND-10](../../docs/requirements.md#bnd-10), [MAP-06](../../docs/requirements.md#map-06), [NFR-08](../../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

The plan changes data, tests, plan files and the four boards that hold the source rows. It changes no code. It uses the recommended option of D1 to D4.

1. **The new shape.** `data/shapes/cape-colony.json` gets a shape from 1850-07-31, between the shapes of 1848-01-14 and 1853-01-01. It is the shape of 1848-01-14, with `kraai-orange` replaced by these lines, in this order:
   - `orange-zastron`, `orange-herschel`, `lesotho-south`, `-griqualand-east-cape`, `-transkei-cape`, `-stormberg-indwe`.

   The shapes of 1853 and 1866 show that `transkei-cape` and `stormberg-indwe` meet at the start of `indwe`. So the ring closes with no new line. The shape keeps `parts: [["east-london-circle"]]`, and has `confidence` `low`, `precision` `day` and `source` `basutoland-records`.

2. **The note** of the new shape starts "Basutoland Records, vol. 1, p. 313." It has each text of the note check of the Bug.
3. **The shapes of 1853, 1854 and 1859.** Each one replaces `kraai-orange` and `stormberg-indwe` with the first five lines of step 1, as the shape of 1866 does. Its note gets one sentence: "The shape also holds the land of Herschel and Barkly East (Basutoland Records, vol. 1, p. 313; vol. 2, p. 609)."
4. **The note of 1866** (D3) drops the sentence "It also gets the land …". The note is not in `data/boundaries/1652.geojson`, so no Boundary version changes.
5. **The source row** (D1). `data/sources.json` gets `basutoland-records` after `theal-history-1873`:
   - `title` "Basutoland Records", `author` "George McCall Theal", `licence` "Public domain";
   - `licenceLink` `https://archive.org/details/basutolandrecord01basu`;
   - `attribution` "Theal (Public domain)", `layer` "Polities", `dateChecked` the day of the build;
   - `processing` "Borders of the Cape, hand-drawn from the proclamations and letters in volumes 1 and 2. The author died in 1919. Where the words give no limit, the line is an estimate. The build clips each shape to the land of the basemap, so the coast is the same. The note of each shape, with its volume and page, is in data/shapes/ of the project's repository."

   The Credits card shows each attribution once, so it gets no new credit.

6. **Shapes.** `npm run map:shapes` writes `data/boundaries/1652.geojson`.
7. **Solid and dashed.** No code changes. `borderEdges` draws an edge dashed only if each owner has low confidence. On 1851-01-01 the new land touches only the Orange River Sovereignty, which is `low`, so each land border of the Cape is dashed.
8. **The plans of M4.3.1.**
   - Part 2: C2 ends on 31 Jul 1850. A new row C2b, from 31 Jul 1850 to 1 Jan 1853, says "As C2, with the Wittebergen reserve, now Herschel, and the land to the range north of the Kraai". Its source links vol. 1, p. 313 and vol. 2, p. 609 of the Records. C3 says "As C2b". C6 drops "with Barkly East and Herschel (#1724 D5)" (D3).
   - Part 4: each range that names C2 to C5 already holds C2b. The build changes only a wrong row.
   - Part 5: _Source rows_ names `basutoland-records`.
9. **Design system.** The local session runs steps 2 to 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system). Step 4 edits only the four boards of _Files that change_.

## Decisions

The refresh found D1 to D3. D4 is a plan decision.

**D1 · The words of the new source row** · Decides: PO

The Bug gives the title, the author, the licence and the link. It does not give the attribution, the layer or the processing text. The Sources dialog shows all three.

- **A.** The words of Approach step 5, with the attribution "Theal (Public domain)". Cost: none. The Credits card shows no new credit.
- **B.** The attribution "Basutoland Records (Public domain)", with the same processing text. Cost: the Credits card gets one more credit on the Cape.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The short-text check of the new row** · Decides: Tech lead

_Must not break_ says that `scripts/__tests__/map-shapes.test.ts` gets only one more committed shape. Its test "holds no Polity name and no full date in the eleven short texts" reads only the rows of `SHAPE_ROWS`.

- **A.** `SHAPE_ROWS` also gets `basutoland-records`, and the title says "twelve". Cost: one more change than _Must not break_ lists.
- **B.** Leave `SHAPE_ROWS`. Cost: no test checks the processing text of the new row.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The note of 1866 and row C6** · Decides: Tech lead

On `main` the note of the shape of 1866 says "It also gets the land between the Kraai, the Orange, Basutoland, Griqualand East and the Transkei". Row C6 of part 2 of M4.3.1 says "with Barkly East and Herschel (#1724 D5)". After this fix, the shape of 1859 already holds that land. The Bug names neither text.

- **A.** Drop both texts, as Approach steps 4 and 8 say. Cost: two edits. No shape changes.
- **B.** Leave both. Cost: both texts say that the land joins in 1866.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · Who builds the Bug** · Decides: Tech lead

`design/__tests__/sources-boards.test.ts` compares four boards with `data/sources.json`. A CI build cannot edit a board (hand-back rule), and step 4 needs a local session. The check of the other shapes compares them with `origin/main`. The CI sandbox writes no scratch files, so it cannot run that comparison.

- **A.** A local session builds every row. The tech lead adds `hand-back` before the approval, so no CI build starts. Cost: one local session.
- **B.** A CI build does the data, the tests, the plans and the `ds/` copy. A local session does the boards, step 4 and the comparison. Cost: two runs, and `sources-boards.test.ts` fails on the branch until the second run.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- **The popup checks in e2e:** `at` of `cape-lookup.ts` gives the rows of the popup, and a unit test runs faster (as M4.4.9).

## Files that change

| File                                                                                                                                               | Origin     | New / changed | What                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | --------------------------------------------------------------------------------- |
| `data/shapes/cape-colony.json`                                                                                                                     | planned    | changed       | The shape of 1850; the lines and notes of 1853, 1854 and 1859; the note of 1866   |
| `data/boundaries/1652.geojson`                                                                                                                     | planned    | changed       | 1 more version; 3 versions get the land                                           |
| `data/sources.json`                                                                                                                                | planned    | changed       | `basutoland-records`                                                              |
| `lib/domain/boundaries/__tests__/cape-herschel.test.ts`                                                                                            | planned    | New           | The popup, chain, shape, note and line checks of the Bug                          |
| `lib/domain/boundaries/__tests__/points.ts`                                                                                                        | planned    | changed       | `LADY_GREY`, `ELLIOT`, `DORDRECHT` at the points of the Bug                       |
| `app/__tests__/polities-route.test.ts`                                                                                                             | planned    | changed       | 12 cited sources; each land border of the Cape is dashed on 1851-01-01            |
| `e2e/gate.spec.mts`                                                                                                                                | planned    | changed       | 12 cited sources                                                                  |
| `e2e/smoke.spec.ts`                                                                                                                                | planned    | changed       | 23 rows in the Sources dialog                                                     |
| `lib/domain/boundaries/__tests__/british-cape.test.ts`                                                                                             | planned    | changed       | The list of sources gets `basutoland-records`                                     |
| `lib/domain/boundaries/__tests__/cape-kaffraria.test.ts`                                                                                           | planned    | changed       | 12 shapes; the note and source check leaves out the shape of `basutoland-records` |
| `server/boundaries/__tests__/app-data.test.ts`                                                                                                     | planned    | changed       | 272 versions                                                                      |
| `lib/domain/boundaries/__tests__/cape-walvis.test.ts`                                                                                              | additional | changed       | The popup check of 1866-04-16                                                     |
| `lib/domain/boundaries/__tests__/cape-lookup.ts`                                                                                                   | additional | changed       | `configOf`                                                                        |
| `lib/domain/map/__tests__/features.test.ts`                                                                                                        | additional | changed       | A 20 s timeout                                                                    |
| `plans/M4.4.1-polity-dates-1871-1899.md`, part 2                                                                                                   | additional | changed       | Row CP1                                                                           |
| `scripts/__tests__/map-shapes.test.ts`                                                                                                             | planned    | changed       | 234 committed shapes; `SHAPE_ROWS` (D2)                                           |
| `plans/M4.3.1-polity-dates-borders.md`, part 2, ~~`plans/M4.3.1-polity-dates-borders.md`, part 4~~, `plans/M4.3.1-polity-dates-borders.md`, part 5 | planned    | changed       | Approach step 8                                                                   |
| `design/canvas/project/Map.dc.html`, `Map-credits-narrow.dc.html`, `Map-phone-landscape.dc.html`, `Map-phone-states.dc.html`                       | planned    | changed       | The rows of `data/sources.json`                                                   |
| `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                          | planned    | changed       | The design system steps                                                           |

The board rows add `hand-back` (D4).

## Order of work

1. The tech lead adds `hand-back` before the approval (D4).
2. The local session writes `cape-herschel.test.ts` and the route check of 1851, and runs them. They fail on the data. Paste each failing line under Evidence.
3. The same session: the configs, `npm run map:shapes` and `data/sources.json`.
4. The same session: the other test rows, the plans of M4.3.1, and the comparison of the other shapes with `origin/main`.
5. The same session: steps 2 to 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system). Then check that each file under `design/canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`, except `assets/`, `design-system.json` and `checksums.json`.
6. The same session: the checks of `build-local`, and `scripts/ci-container.sh e2e` on `e2e/smoke.spec.ts` and `e2e/gate.spec.mts`.

## Risks

- **Other shapes:** the comparison with `origin/main` proves that no other version changes, and that each of the four Cape versions gains about 7,800 km².
- **Elliot and Dordrecht:** if a place falls on the wrong side of a line, the session stops and asks.
- **Word budget:** part 2 of M4.3.1 is near its 1,500 words. D3 frees words. If `npm run words` still fails, the session drops a sentence that part 1 repeats.
- **Gallery:** `react-18-cases.tsx` gives the real rows to `SourcesList`. The render workflow writes its new snapshots.

## Proof

| Acceptance check                                 | Proven by                                                                  |
| ------------------------------------------------ | -------------------------------------------------------------------------- |
| The popup, chain, shape, note and line checks    | `cape-herschel.test.ts` (`at`, `chainOf`)                                  |
| Dashed on 1851-01-01                             | `polities-route.test.ts` (`confidenceBetween`)                             |
| No other shape changes                           | A comparison with `origin/main`, in the PR Evidence                        |
| The committed shapes                             | `map-shapes.test.ts` (existing)                                            |
| The source row; the Sources dialog               | `polities-route.test.ts`; `e2e/smoke.spec.ts`                              |
| The plans of M4.3.1; `validate:boundaries`       | Review; `npm run words`; `npm run validate:boundaries`                     |
| The four boards; the sha256 check                | `sources-boards.test.ts`; `git diff --stat`; Order of work step 5          |
| Must not break: #1693, MAP-06                    | `cape-kaffraria.test.ts`, `british-cape.test.ts`, `polities-route.test.ts` |
| Must not break: #1724                            | `cape-walvis.test.ts`; the chain check of Herschel                         |
| Must not break: BND-10                           | `south-east-areas.test.ts`                                                 |
| Must not break: the lists of sources; the counts | The test rows of _Files that change_                                       |

## Out of scope

- The Cape from 11 October 1899 (#1600) and its districts (#1601).

## Deviations

- Big: `cape-walvis.test.ts` asserted no Cape at Herschel and Barkly East on 1866-04-16. The fix makes that false, so the test now asserts the Cape on 1866-04-16 and no Polity on 1850-07-30. The tech lead accepts the row with the `tests: accepted` label.
- Part 4 of M4.3.1 needs no change: each range that names C2 to C5 already holds C2b.
- Part 2 of M4.3.1 passes its word budget with row C2b. The build dropped three lines that part 1 repeats: the list of polities, the check date and "Each row names who placed the border".
- The 1851 dashed check passes before the data change, because the shape of 1848 is dashed too. It guards the new shape.
- The new note of 1850-07-31 and the notes of 1853, 1854 and 1859 are as step 2 and 3 say. The build wrote them from the Bug text. A later full-text search of the Records found snippets that agree:
  - the proclamation of 31 July 1850 (vol. 1, leaf 345);
  - "subject to Her Majesty's confirmation";
  - the Tees border (vol. 2, leaf 727).

  The printed pages 313 and 609 come from a page index. The day 6 December 1861 is on leaf 720, not on the leaf of the border. The build read no full page.

- Big: `features.test.ts` gets a 20 s timeout on one test. The review of #1741 found a 5.6 s run in CI against the 5 s limit. The tech lead chose this fix.
- The note of 1853 and row C3 no longer name the Stormberg line. CP1 of M4.4.1 no longer adds the land (review of #1741).
