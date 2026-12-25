# Plan: B1671: The map data command stops with a 404

- **Spec:** #1671
- **Requirement IDs:** [BND-01](../../docs/requirements.md#bnd-01), [BND-05](../../docs/requirements.md#bnd-05), [BND-06](../../docs/requirements.md#bnd-06), [BND-07](../../docs/requirements.md#bnd-07), [MAP-02](../../docs/requirements.md#map-02), [NFR-03](../../docs/requirements.md#nfr-03), [NFR-08](../../docs/requirements.md#nfr-08)
- **Status:** draft

## Approach

The repo holds the Merafong City outline. `prepare` reads it from disk, and downloads nothing from HDX.

- **The outline.** `data/outlines/merafong-city.geojson` holds one feature: the HDX admin 3 polygon of Merafong City at full detail, with the fields `adm3_name` and `adm3_pcode`. It comes from the upload of 2026-12-18 (resource `88ac22a2-113f-4e34-9859-bef1a9d068d9`). A local session extracts it once (D1, D3) with this command, which a comment beside `MERAFONG_OUTLINE` repeats:

  ```
  npx mapshaper -i zaf_admin_boundaries.shp.zip combine-files -target zaf_admin3 -filter 'adm3_name == "Merafong City"' -filter-fields adm3_name,adm3_pcode -o data/outlines/merafong-city.geojson format=geojson
  ```

  `.prettierignore` gets `data/outlines`, so the format hook does not put each number on its own line. The folder is outside `data/boundaries/`, so `server/boundaries/load.mts` does not load it.

- **The script.** In `scripts/prepare-map-data.mts`:
  - Remove `HDX_URL`, `HDX_FILE`, `HDX_SHA256`, `HDX_UNUSED`, `checkHdx` and the `hdxSha256` parameter of `prepare`.
  - Export `MERAFONG_OUTLINE = 'data/outlines/merafong-city.geojson'`. `prepare(root, deps, outline = MERAFONG_OUTLINE)` reads it with `readFileSync` before the first download.
  - `checkOutline(path, text)` stops the run unless the file holds exactly one feature with `adm3_name` "Merafong City". The error starts with the path: `data/outlines/merafong-city.geojson: 2 shapes, not 1 "Merafong City"`.
  - The outline goes into the mapshaper input as `merafong.geojson`, so its layer is `merafong`.
  - `buildCommands` imports it in place of the zip, and drops `-drop`, the `adm3_name` filter and `-rename-layers`. `OUTPUTS` drops `merafong`, and `checkMerafong` goes, because the check now runs on the input.
- **The output.** The session runs `npm run map:prepare` with mapshaper 0.8.26 and commits the six map files that change. A second run leaves `git status` clean.
- **The source row.** The `processing` text of `hdx-cod-ab-zaf` names resource `88ac22a2-113f-4e34-9859-bef1a9d068d9` (updated 2026-12-18). It says that the repo holds the outline in `data/outlines/merafong-city.geojson`, so the command downloads nothing from HDX. The other sentences, `attribution`, `licence` and `licenceLink` stay. `dateChecked` follows D2.
- **The boards.** The four boards that hold the source rows get the new row: `Map`, `Map-credits-narrow`, `Map-phone-landscape` and `Map-phone-states`. `design/__tests__/sources-boards.test.ts` keeps them in step.

## Decisions

**D1 · How the outline gets into the repo** · Decides: Tech lead

The Bug says that the repo holds the outline and that the script downloads nothing from HDX. It does not say how the outline is made, or at what detail.

- **A.** A local session extracts it once from the upload of 2026-12-18, at full detail, with the command in Approach. The script comment keeps the command. Cost: a new upload with a new outline needs a hand run of that command.
- **B.** A second command, `npm run map:outline`, downloads the upload, pinned by its SHA-256, and writes the outline. Cost: about 40 more lines with a test, and a new upload breaks this command as it broke `map:prepare`.
- **C.** Cut the outline from the committed `gauteng-2006` and `north-west-2006` shapes. Cost: the shape is already simplified, and the row cannot name the new upload.
- **Other:** your own.

Recommended: A, because the outline changes only when the MDB redraws Merafong, and each run of `map:prepare` then needs no HDX.

**D2 · The `dateChecked` of the HDX row** · Decides: Tech lead

The Bug keeps the attribution and the licence of `hdx-cod-ab-zaf`, but does not say whether `dateChecked` (2026-12-05) changes.

- **A.** Set it to the day that the session checks the licence of the upload of 2026-12-18. Cost: none, because the four boards change for the `processing` text anyway.
- **B.** Keep 2026-12-05. Cost: the row names an upload that is newer than its check.
- **Other:** your own.

Recommended: A, because the data rules record a licence check for each committed boundary file.

**D3 · Who builds the Bug** · Decides: Tech lead

The outline needs the HDX download, `map:prepare` needs the network, and the boards need the canvas.

- **A.** A local session builds the whole Bug. The tech lead adds `hand-back` before the approval, so the CI build does not start. Cost: none in CI.
- **B.** The CI build changes the script and its tests with a fake outline, then adds `hand-back`. A local session adds the outline, its test, the output, the row and the boards. Cost: two runs, and the test of the real outline comes in the second.
- **Other:** your own.

Recommended: A, because each acceptance check except the unit tests needs the network or the canvas.

## Files that change

| File                                                                                                                         | Origin  | New / changed | What                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------- |
| `data/outlines/merafong-city.geojson`                                                                                        | planned | new           | The Merafong City outline (D1)                                                              |
| `.prettierignore`                                                                                                            | planned | changed       | `data/outlines`                                                                             |
| `scripts/prepare-map-data.mts`                                                                                               | planned | changed       | Reads and checks the outline; no HDX download                                               |
| `scripts/__tests__/prepare-map-data.test.ts`                                                                                 | planned | changed       | No HDX URL, 19 downloads, the real outline, 0 or 2 shapes, the source row; two HDX tests go |
| `lib/domain/boundaries/__tests__/province-areas.test.ts`                                                                     | planned | changed       | Merafong: North West on 2006-03-02, Gauteng on 2009-04-03                                   |
| `data/boundaries/1910.geojson`, `1994.geojson`, `today.geojson`                                                              | planned | changed       | Output of `map:prepare`                                                                     |
| `public/map/land.geojson`, `coastline.geojson`, `rivers.geojson`                                                             | planned | changed       | Output of `map:prepare`                                                                     |
| `data/sources.json`                                                                                                          | planned | changed       | `hdx-cod-ab-zaf` text (D2)                                                                  |
| `design/canvas/project/Map.dc.html`, `Map-credits-narrow.dc.html`, `Map-phone-landscape.dc.html`, `Map-phone-states.dc.html` | planned | changed       | The new source row (step 7)                                                                 |

The design system steps also edit `design/canvas/project/ds/`, `design/canvas/project/canvas.json` and `design/canvas/VERSION`.

## Order of work

A local session that the tech lead starts runs each step (D3).

1. Download the upload of 2026-12-18. Read its HDX page. If its licence, its author or its MDB year differs from `hdx-cod-ab-zaf`, stop and ask the tech lead.
2. Extract the outline with the command in Approach. Check that it holds one feature. Add `data/outlines` to `.prettierignore`. Commit.
3. Write the new tests. Run them and see them fail on the behaviour. Paste the line in the PR Evidence.
4. Change `scripts/prepare-map-data.mts`. Run the affected tests.
5. Run `npm run map:prepare`. Commit the output. Run it again and paste `git status` in the Evidence.
6. Run `province-areas.test.ts`, `river-borders.test.ts`, `borders.test.ts`, `coast.test.ts` and `npm run validate:boundaries`.
7. Change the `hdx-cod-ab-zaf` row (D2).
8. Run steps 2 to 7 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system). Step 7.1 edits the four boards of _Files that change_. Paste the sha256 compare of `canvas/project/ds/kinscape/` and `.design-system/project/`.
9. Run the `build-local` checks, with `e2e/map-borders.spec.ts` and `e2e/map-texture.spec.ts`.

## Risks

- **A new outline.** The upload of 2026-12-18 can hold another Merafong outline or field names. Step 1 and step 2 check this. A new outline moves the 2006 split of Gauteng and North West, and `province-areas.test.ts` proves the named points.
- **mapshaper 0.8.26.** The Bug says that it moves up to 40 points in each boundary file. If a test of step 6 fails, the session stops and asks the tech lead. It does not change the test.
- **Design snapshots.** The map screens draw the new land and borders. If the `design` job fails on a map screen, the session runs Design: Render snapshots and names each changed screen in the PR.
- **Unlikely case:** a later edit of the outline by hand. The failure: the outline differs from every HDX upload. Likelihood: low, because `.prettierignore` and the comment name the command. Cost of a fix: a SHA-256 pin of the outline, about 10 lines.

## Proof

| Acceptance check                                           | Proven by                                                                                                |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| No URL on `data.humdata.org`                               | `prepare-map-data.test.ts`, new case                                                                     |
| mapshaper gets the outline, one shape "Merafong City"      | `prepare-map-data.test.ts`, the real `MERAFONG_OUTLINE`                                                  |
| No shape or two shapes stop the run, with the file name    | `prepare-map-data.test.ts`, new `it.each`                                                                |
| `git status` clean after `map:prepare`                     | PR Evidence (step 5)                                                                                     |
| Merafong: North West on 2006-03-02, Gauteng on 2009-04-03  | `province-areas.test.ts`, new case // BND-01                                                             |
| `validate:boundaries` passes                               | `npm run validate:boundaries` // BND-07                                                                  |
| The row names the upload and the outline; same credit      | `prepare-map-data.test.ts`, new case on `data/sources.json` // NFR-08                                    |
| Design system steps 2 to 7 finish; the sha256 values match | PR Evidence (step 8)                                                                                     |
| Only the four boards change                                | The PR diff                                                                                              |
| Must not break: BND-01 and #1344                           | `province-areas.test.ts`                                                                                 |
| Must not break: #289                                       | `river-borders.test.ts`                                                                                  |
| Must not break: BND-05 and #1570                           | `borders.test.ts`, `coast.test.ts`, `e2e/map-borders.spec.ts`                                            |
| Must not break: MAP-02                                     | `prepare-map-data.test.ts` (writes the three basemap files), `e2e/map-texture.spec.ts`, the `design` job |
| Must not break: NFR-03, NFR-08 and #1576                   | `sources-boards.test.ts`, `Credits.test.tsx`, `e2e/gate.spec.mts`                                        |
| Must not break: #1660                                      | #1660 is blocked by this Bug, so it cannot merge first. This fix runs no `map:shapes`                    |

## Out of scope

- `npm run map:shapes` and its output: #1660 builds them on the land that this Bug commits.
- Other HDX layers: the script uses only Merafong.

## Deviations

<!-- Add these during the build. One line each: what changed, why, the commit. -->
