# Plan: B1344: Some areas are in the wrong province on some dates

- **Spec:** #1344
- **Requirement IDs:** [BND-01](../../docs/requirements.md#bnd-01), [BND-05](../../docs/requirements.md#bnd-05), [BND-07](../../docs/requirements.md#bnd-07), [NFR-08](../../docs/requirements.md#nfr-08), [PIN-05](../../docs/requirements.md#pin-05)
- **Status:** approved

## Approach

The tech lead builds this Bug in a local session. `npm run map:prepare` (`scripts/prepare-map-data.mts`) makes each Boundary version. The build changes the script and runs it again.

**Two new downloads.** `prepare` also fetches these files:

- `provinces-1994.geojson` of afrith at `AFRITH_COMMIT`;
- the admin 3 file of HDX COD-AB South Africa, at a resource URL, pinned by its SHA-256.

Both go into the one mapshaper run, so the simplify step keeps each shared edge the same.

**One home for the afrith steps.** A new `afrithCommands(layer, edge)` gives the steps of the `afrith-provinces-1910` row:

1. Dissolve by name.
2. Drop the Free State.
3. Buffer by 5 km.
4. Erase Natural Earth v4.1.0's Free State, Lesotho and eSwatini.
5. Clip to land and to `edge`.
6. Merge with the Free State, Lesotho and eSwatini.
7. Fill gaps up to 300 km².

The 1910 layer and the 1994 layer both call it. The 1910 `edge` keeps afrith's Walvis Bay part. The 1994 `edge` is Natural Earth's v5.1.2 outline alone.

**Derived shapes.** The inner layer `mount_currie` is afrith's 1994 KwaZulu/Natal, with afrith's 1910 Natal erased, clipped to today's KwaZulu-Natal. The run writes one more layer, `changed`. `CHANGES` maps the `key` of each feature to its version:

| Key               | Shape                                                        | Polity            | Dates                    | Source                  | Confidence |
| ----------------- | ------------------------------------------------------------ | ----------------- | ------------------------ | ----------------------- | ---------- |
| `cape-1978`       | 1910 Cape, erase `mount-currie`                              | cape-of-good-hope | D7 day to 1994-03-01     | `afrith-provinces-1910` | low        |
| `cape-walvis`     | `cape-1978`, erase the Walvis Bay part                       | cape-of-good-hope | 1994-03-01 to 1994-04-27 | `afrith-provinces-1910` | low        |
| `natal-1978`      | 1910 Natal, plus the 1910 Cape clipped to `mount-currie`     | natal             | D7 day to 1994-04-27     | `afrith-provinces-1994` | low        |
| `gauteng-2006`    | today's Gauteng, erase Merafong                              | gauteng           | 2006-03-01 to 2009-04-03 | `hdx-cod-ab-zaf`        | low        |
| `north-west-2006` | today's North West, plus today's Gauteng clipped to Merafong | north-west        | 2006-03-01 to 2009-04-03 | `hdx-cod-ab-zaf`        | low        |

The first Cape and Natal versions end on the D7 day. The cut takes Mount Currie from the processed Cape, so the two meet with no gap or overlap.

**1994 to 2006.** `oldCollection` reads the afrith 1994 layer. A new `AFRITH_1994_IDS` maps afrith's names to Polity ids. `oldCollection` drops Lesotho and eSwatini. The `geometries` guard stops the run if a name differs. The Free State keeps Natural Earth v4.1.0's shape. All nine versions get high confidence.

**Another wrong area in `today.geojson`.** The first test shows each area of the Twelfth Amendment on 2006-03-02. If an area other than Merafong fails, the build adds its HDX outline to `CHANGES`, as for Merafong. The changed versions cite `hdx-cod-ab-zaf` and keep their confidence.

**Source rows.** `data/sources.json` gets `afrith-provinces-1994` (CC0-1.0) and `hdx-cod-ab-zaf` (CC BY-IGO), after `afrith-provinces-1910`. The HDX attribution is the text of the Bug. The notes of `natural-earth-admin-1`, `natural-earth-admin-1-v4` and `afrith-provinces-1910` lose each sentence that this Bug fixes, and name the versions that each row covers. The new notes name the Mount Currie outline and the D7 day, and the Merafong outline and the HDX resource.

**The six areas.** The test checks each move against the Twelfth Amendment:

| Area                           | From          | To            |
| ------------------------------ | ------------- | ------------- |
| Merafong                       | gauteng       | north-west    |
| Bushbuckridge                  | limpopo       | mpumalanga    |
| Matatiele                      | kwazulu-natal | eastern-cape  |
| Umzimkhulu                     | eastern-cape  | kwazulu-natal |
| Groblersdal (Elias Motsoaledi) | mpumalanga    | limpopo       |
| Moshaweng (Joe Morolong)       | north-west    | northern-cape |

The build confirms each pair in the Amendment.

**Point test.** A new data test reads the three GeoJSON files. A ray-cast helper in the test file finds the Polity of a named point on a day.

## Decisions

**D7 · Day of the Mount Currie move** · Decides: Tech lead

The Bug says that the build finds a source for the 1978 move. BND-01 needs an exact day. It gives low confidence to a date that the source gives only as a month or a year, but it names no day for that case. Which day starts the Natal version with Mount Currie?

- **A.** The day that the source gives. If the source gives only a month or a year, use its first day. The `afrith-provinces-1994` note says so. If the build finds no source, it stops and asks. It costs nothing more.
- **B.** As A, but use the middle day of the month or the year, such as 1978-07-01. The worst error is then half as large.
- **Other:** your own.

**Answer: A** (@henetiriki)

**Earlier decisions that #1344 reverses.** The tech lead's choice in #1344 replaces these:

- [M1.3 › _Which shapes, when_](../M1.3-1994-provinces-source.md): Natural Earth v4.1.0 for 1994 to 2006. Now afrith's 1994 file gives eight of the nine shapes.
- [M1.6 D1](../M1.6-1994-provinces.md): v4.1.0 for 1994 to 2006. Only the Free State keeps it.
- [M1.6 D2](../M1.6-1994-provinces.md): low confidence for those shapes. All nine now have high confidence.

## Alternatives considered

- Edit the GeoJSON files by hand. The next `npm run map:prepare` then writes the errors back.
- Add `@turf/boolean-point-in-polygon` to `package.json` for the test. That adds a dependency for about ten lines of code.

## Files that change

| File                                                                                                                                                                                           | New / changed | What                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/prepare-map-data.mts`                                                                                                                                                                 | changed       | Two downloads, `afrithCommands`, the `changed` layer, `CHANGES`, `AFRITH_1994_IDS`, new versions                                                                                                   |
| `scripts/__tests__/prepare-map-data.test.ts`                                                                                                                                                   | changed       | See the list below                                                                                                                                                                                 |
| `lib/domain/boundaries/__tests__/province-areas.test.ts`                                                                                                                                       | new           | Acceptance checks 1 to 8, with each named point                                                                                                                                                    |
| `lib/domain/boundaries/__tests__/river-borders.test.ts`                                                                                                                                        | changed       | "keeps the outer edge … as the 1994 file does" compares with `today.geojson`. The 1994 file is no longer Natural Earth's ([failing-tests rule](../../.claude/rules/topics/tests.md#failing-tests)) |
| `server/boundaries/__tests__/app-data.test.ts`                                                                                                                                                 | changed       | Boundary count 35 to 38. The licence test adds the two new source ids                                                                                                                              |
| `data/boundaries/1910.geojson`                                                                                                                                                                 | changed       | Written by the script: 7 versions                                                                                                                                                                  |
| `data/boundaries/1994.geojson`                                                                                                                                                                 | changed       | Written by the script: 9 versions, high confidence                                                                                                                                                 |
| `data/boundaries/today.geojson`                                                                                                                                                                | changed       | Written by the script: new Gauteng and North West shapes of 2006 to 2009                                                                                                                           |
| `data/sources.json`                                                                                                                                                                            | changed       | Two rows and three notes                                                                                                                                                                           |
| `e2e/smoke.spec.ts`                                                                                                                                                                            | changed       | The Sources dialog has 11 rows, not 9 ([failing-tests rule](../../.claude/rules/topics/tests.md#failing-tests))                                                                                    |
| `design/canvas/project/Map.dc.html`, `design/canvas/project/Map-phone-states.dc.html`, `design/canvas/project/Map-credits-narrow.dc.html`, `design/canvas/project/Map-phone-landscape.dc.html` | changed       | Step 7: the `SOURCES_DIALOG` or `SOURCES` line                                                                                                                                                     |
| `design/canvas/project/ds/`, `canvas.json`, `VERSION`                                                                                                                                          | changed       | Steps 4, 5 and 7 of Changing the design system                                                                                                                                                     |

Test changes in `scripts/__tests__/prepare-map-data.test.ts` ([failing-tests rule](../../.claude/rules/topics/tests.md#failing-tests)):

- "imports the six layers…": the two inputs and the `changed` output.
- "makes the Union provinces low confidence…": seven versions.
- "cites Natural Earth v4.1.0 for the Orange Free State only": Natal from the D7 day cites `afrith-provinces-1994`.
- "makes the 1994 provinces low confidence…" becomes "makes the 1994 provinces high confidence…". The Free State cites `natural-earth-admin-1-v4`, and the other eight cite `afrith-provinces-1994`.
- "splits today…": the Gauteng and North West versions of 2006 to 2009 cite `hdx-cod-ab-zaf`.
- "stops when the source names differ…": a case for the afrith 1994 names.
- "downloads the pinned data…": the URL count, the input count and the 1910 count of 7.

## Order of work

1. Dry run. Download afrith's 1994 file and the HDX admin 3 file. Read their feature names. Check that mapshaper reads the HDX file in `applyCommands`. Pick each named point. Find the source of the Mount Currie day (D7).
2. Write `province-areas.test.ts`. Run it on `main`. See check 1 fail with Bushbuckridge in `mpumalanga`. Paste the line in the PR Evidence.
3. Change `prepare-map-data.test.ts`. Then change `prepare-map-data.mts` until it passes.
4. Run `npm run map:prepare` and `npm run validate:boundaries`. Run `province-areas.test.ts` and `river-borders.test.ts`.
5. Edit `data/sources.json` and `app-data.test.ts`.
6. Run the steps of [Changing the design system](../../design/CANVAS.md#changing-the-design-system). The tech lead's local session runs each step:
   1. Run `npm run design-system` (step 2).
   2. Run `/publish-design-system` (step 3).
   3. Run "Updating the install" (step 4).
   4. Run "Refreshing the canvas copy" (step 5).
   5. Do step 7 on the four boards above. Then run the workflow Design: Render snapshots once.
7. Run each check in `AGENTS.md` › Commands.

## Risks

- **Slivers in Mount Currie.** afrith's 1994 and 1910 lines can differ by a few metres outside Griqualand East. The build drops each `mount_currie` part under 300 km².
- **The HDX file type.** If mapshaper cannot read the resource, the build needs an unzip package. Then it writes a "Big:" line and stops.
- **The size cap.** The script and the test files add about 450 counted lines, under the `CAP` of 660 in `scripts/pr-checks.mts`.

## Proof

| Acceptance check                                                            | Proven by                                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1. Bushbuckridge on 2000-01-01 is in Northern Province                      | `province-areas.test.ts`                                                        |
| 2. Carletonville on 2007-01-01 is in North West                             | `province-areas.test.ts`                                                        |
| 3. Carletonville on 2010-01-01 is in Gauteng                                | `province-areas.test.ts`                                                        |
| 4. Kokstad in Natal and Matatiele in the Cape, 1985-01-01 and 1994-03-15    | `province-areas.test.ts`                                                        |
| 5. Walvis Bay on 1994-03-15 is in no Polity                                 | `province-areas.test.ts`                                                        |
| 6. Each of the six areas on 2006-02-28 and 2006-03-02                       | `province-areas.test.ts`, one named point for each area                         |
| 7. The nine 1994 versions: high, with their sources                         | `province-areas.test.ts`; `prepare-map-data.test.ts`                            |
| 8. Natal from the D7 day, Gauteng and North West of 2006: low, with sources | `province-areas.test.ts`; `prepare-map-data.test.ts`                            |
| 9. A source row and a credits line for each new version                     | `validate:boundaries` (unknown source); `app-data.test.ts`; `Credits.test.tsx`  |
| 10. The validator passes                                                    | `npm run validate:boundaries`                                                   |
| M1.6 (#89) and M1.8 (#91)                                                   | `prepare-map-data.test.ts`; `e2e/date-dock.spec.ts` (6 and 11 Polities)         |
| BND-05: the 1910 versions stay low                                          | `province-areas.test.ts` checks each `1910.geojson` version                     |
| B289 (#289)                                                                 | `river-borders.test.ts`                                                         |
| MAP-06 and the renames in `data/polities.json`                              | `validate:boundaries` (`checkNamed`); `polities.json` does not change           |
| BND-07 and NFR-08 (`Credits.tsx`)                                           | `Credits.test.tsx`; `validate:boundaries`                                       |
| Credits and SourcesList (DL.28.3, #1076)                                    | Their Vitest tests and gallery specs; `design/__tests__/sources-boards.test.ts` |
| NFR-01 redraws across 1910-05-31, 1994-04-27 and 2006-03-01                 | `e2e/date-dock.spec.ts` (`@perf`)                                               |

## Out of scope

- The Pin's province lookup (PIN-05). M3 builds it.
- Other Natural Earth lines of `today.geojson` outside the six areas.

## Deviations

- `river-borders.test.ts` does not change. It passes, because the 1994 file keeps Natural Earth's outer edge.
- `public/map/land.geojson`, `coastline.geojson` and `rivers.geojson` change. The afrith 1994 lines cut the basemap arcs in the shared simplify step: 94 more land vertices and 4 more river vertices.
- The run keeps only Merafong of the HDX admin 3 layer. Each other municipality line cut the basemap arcs too.
- The parts of the 2006 Gauteng under 300 km² go to North West. They are slivers between the HDX and Natural Earth lines, and one had a kink.
- The 1994 Free State comes from the gap-filled afrith 1994 layer, as the 1910 one does. The run no longer writes the Natural Earth v4.1.0 layer.
- The HDX attribution is "OCHA ROSEA, MDB 2016 (CC BY-IGO)". The text of #1344 wrapped the phone credits line into the search bar at 200% text. The tech lead chose the short text; the `hdx-cod-ab-zaf` note keeps the full credit.
- `prepare` checks the SHA-256 of the HDX file and stops unless the Merafong layer holds one shape. A new HDX upload keeps the resource id.
- `e2e/smoke.spec.ts` changes: the tech lead allowed it in the fix review.
- `eslint-suppressions.json` changes: `prepare-map-data.mts` no longer needs its 4 `no-nested-template-literals` suppressions. The merge with `main` turned the rule on, and `keyIs`, `keyIsNot` and `INPUTS` now hold the inner strings.
- Big: `playwright.config.ts` adds `--disable-lcd-text`, which changes how the design check draws text for every screen. The app drew `map-phone-landscape` text in grey and the snapshot in colour, so 0.66% of pixels differed. The tech lead chose to fix it here, not in a Bug.
