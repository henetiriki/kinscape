# Plan: C1471: Check the 23 requirement IDs that no test tags

- **Spec:** #1471
- **Requirement IDs:** None: traceability. The plan maps the IDs in the table of [Milestone of each ID](#milestone-of-each-id) to their milestones ([requirements](../../docs/requirements.md)).
- **Status:** approved

## Approach

The plan run checked each untagged ID against `main`. It read the code, the data and the milestone Intents. Two IDs are built and tested. The other IDs are not built yet, so no Spec or Bug for a test gap is necessary. The build adds one tag comment and rewords the Chore.

**What is a tag.** The Chore accepts only a line with one ID. Under that rule, 33 of the 58 IDs have a tag. Four lines in `app/__tests__/polities-route.test.ts` read `// MAP-06, BND-02`. One line in `server/boundaries/__tests__/app-data.test.ts` reads `// NFR-08, BND-06`. D2 decides whether to accept these lines. If it does, 35 of the 58 IDs have a tag.

**The 58th ID.** `docs/requirements.md` has 58 IDs. EXP-09 is the 58th, and no test tags it. The Chore's list omits it. D1 decides whether the plan maps it.

**How the plan run checked "built".** For each ID, it searched `app/`, `features/`, `lib/`, `server/` and `data/` for the behaviour. It did not trust a comment or a doc. These facts decide the rows:

- `data/polities.json` has no parent rows, and no code reads a parent. So BND-03 is not built.
- `data/boundaries/` holds `1910.geojson`, `1994.geojson` and `today.geojson` only. So no district or homeland layer exists.
- `features/map/layers/` holds `halos.ts`, `pins.ts` and `polities.ts`. No layer draws a Place label, a town name, a trail, a cluster or a changed border.
- No map code reads `searchParams`. `app/@map/MapWithPins.tsx` says that MAP-10 adds the URL later.
- No code exports data or makes a backup. No code holds an offline store, a pedigree view, a draggable Pin, an inferred Place or a derived birth date.
- The Person panel (EXP-05) has open Specs #1478 to #1486 under Intent #1367.

### Milestone of each ID

| ID             | Priority | Built on `main`              | Milestone                             | Intent    |
| -------------- | -------- | ---------------------------- | ------------------------------------- | --------- |
| BND-02         | Must     | Yes, tagged `MAP-06, BND-02` | M1                                    | Closed    |
| BND-03         | Must     | No                           | M4                                    | #292      |
| BND-06         | Must     | Yes, tagged `NFR-08, BND-06` | M1                                    | Closed    |
| BND-08         | Should   | No                           | M6 (#292 puts it out of M4)           | #60       |
| BND-09         | Could    | No                           | M6                                    | #60       |
| BND-10         | Could    | No                           | M6, or M4 if #292 D3 is B             | #60, #292 |
| BND-11         | Must     | No                           | M4                                    | #292      |
| BND-12         | Must     | No                           | M5                                    | #59       |
| EXP-05         | Should   | No                           | M3 (M3.4)                             | #1367     |
| EXP-06, EXP-07 | Should   | No                           | M5                                    | #59       |
| EXP-08         | Could    | No                           | M6                                    | #60       |
| EXP-09         | Should   | No                           | M6 (its acceptance checks carry "M6") | #60       |
| MAP-10         | Should   | No                           | M6                                    | #60       |
| MAP-11, MAP-12 | Could    | No                           | M6                                    | #60       |
| NFR-04         | Must     | No                           | M3 (M3.5)                             | #1368     |
| NFR-07         | Could    | No                           | M6                                    | #60       |
| NFR-11         | Must     | No                           | M6                                    | #60       |
| PIN-07, PIN-08 | Should   | No                           | M5                                    | #59       |
| PIN-09 to 11   | Could    | No                           | M6                                    | #60       |
| PPL-03         | Should   | No                           | M6                                    | #60       |

The milestone of each ID comes from _Build milestones_ in `docs/requirements.md`. M6 takes each Should and Could item that no other milestone names.

## Decisions

**D1 · EXP-09 is the 58th ID** · Decides: Tech lead

The Chore lists 24 untagged IDs. `main` has 25: #1460 added EXP-09 on 2026-12-13, and no test tags it.

- **A.** Map EXP-09 in the plan's table (M6). The build rewords the Chore's list and its number of IDs to 25. Cost: one row.
- **B.** Do not map EXP-09. A later Chore maps it. Cost: none now.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Lines that tag two IDs** · Decides: Tech lead

The Chore lists BND-02 and BND-06 as untagged. `main` tags them on lines with two IDs: `// MAP-06, BND-02` (four tests in `app/__tests__/polities-route.test.ts`) and `// NFR-08, BND-06` (one test in `server/boundaries/__tests__/app-data.test.ts`).

- **A.** Accept a line with two IDs as a tag. Also tag `loads each shipped feature as its properties, file and geometry` in `server/boundaries/__tests__/load.test.ts` with `// BND-06`. That test reads the GeoJSON files in `data/boundaries/`. The current BND-06 tag is on a licence test, which proves NFR-08. Cost: one line.
- **B.** Accept a line with two IDs as a tag. Add nothing. Cost: none.
- **C.** Accept only a line with one ID. Split each line with two IDs into two lines. Cost: five lines, and the tag style of the repo changes.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                             | New / changed | What                                                                      |
| ------------------------------------------------ | ------------- | ------------------------------------------------------------------------- |
| `server/boundaries/__tests__/load.test.ts`       | Changed       | Add `// BND-06` above the shipped-feature test (D2). No assertion changes |
| `plans/chores/C1471-untagged-requirement-ids.md` | Changed       | Keep the table current with the answers of D1 and D2                      |

## Order of work

1. Add the `// BND-06` tag (D2).
2. Run the checks of the tests rule for a CI build.
3. Reword the Chore: add EXP-09 to its list, and change 24 to 25 (D1), also in its title.
4. Reword the Chore for D2: a tag is a `// <ID>` line with one or more IDs, and 35 of the 58 IDs have a tag. Remove BND-02 and BND-06 from its list. Change 25 to 23, also in its title.

## Risks

- **M6 drops an item.** Intent #60 asks the PO which Should and Could items stay in v1. A dropped ID gets no milestone. Then the requirements need an Intent to change. This Chore changes no requirement text.
- **The table goes stale.** A later Spec ships one of these IDs. The tests rule makes that build tag its test. The table is a record of this run, not a list to keep.

## Proof

| Acceptance check                                                    | Proven by                                                 |
| ------------------------------------------------------------------- | --------------------------------------------------------- |
| Each untagged ID has a tagged test, or the plan names its milestone | The table above, and `git grep` of each tag on the branch |
| No requirement text changes                                         | `git diff origin/main -- docs/requirements.md` is empty   |
| No test assertion changes                                           | The diff of `load.test.ts` adds one comment line only     |

## Out of scope

- A test for an ID that is not built. The Spec that builds the ID adds it.
- A change to the tag style in `.claude/rules/topics/tests.md`.
