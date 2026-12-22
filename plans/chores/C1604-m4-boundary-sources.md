# Plan: C1604: Pick the sources for the M4 boundaries

- **Spec:** #1604
- **Requirement IDs:** [NFR-08](../../docs/requirements.md#nfr-08), [BND-06](../../docs/requirements.md#bnd-06), [BND-07](../../docs/requirements.md#bnd-07), [BND-11](../../docs/requirements.md#bnd-11), [MAP-01](../../docs/requirements.md#map-01)
- **Status:** draft

## Approach

This plan is the whole Chore. It changes no code and no data.

**Reach of the check.** The CI plan run reads only what GitHub serves. `.github/agent/settings.json` denies `WebFetch` and `WebSearch`, and `curl` needs an approval that CI does not give. `gh search` returned no rows for any query. So this plan reads the terms of four GitHub-hosted sources. D1 lists the candidates that need a browser.

**Picks.** "None: D1" means that no candidate with a clear licence exists yet. So the layer names no source, and D1 is **Blocking** for it.

| Layer                           | Main                                                                                | Fallback                         | Shapes                                     | Versions to draw by hand                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Polities 1652–1836 (#1597)      | None: D1                                                                            | None: D1                         | Not checked: D1                            | Not checked: D1                                                                                                |
| Polities 1836–1871 (#1598)      | None: D1                                                                            | None: D1                         | Not checked: D1                            | Not checked: D1                                                                                                |
| Polities 1871–1899 (#1599)      | None: D1                                                                            | None: D1                         | Not checked: D1                            | Not checked: D1                                                                                                |
| Polities 1899–1910 (#1600)      | The 1910 shapes of `afrith-provinces-1910` and `natural-earth-admin-1-v4`           | OpenHistoricalMap (coverage: D1) | Digital, except the old Natal–ZAR line     | 3: the ZAR, the Transvaal Colony and Natal before the Vryheid area moved to Natal. The source of that line: D1 |
| Districts before 1910 (#1601)   | None: D1                                                                            | None: D1                         | Not checked: D1                            | Not checked: D1                                                                                                |
| Districts 1910 to today (#1601) | `afrith/za-judicial-maps` for today's districts (D3). The earlier district sets: D1 | OpenHistoricalMap (coverage: D1) | Today's: digital. Earlier: Not checked: D1 | Not checked: D1. #1601 D1 sets the regions                                                                     |
| Neighbours before 1910 (#1597)  | Natural Earth 10m admin-0 v5.1.2, for each neighbour line that matches today's line | OpenHistoricalMap (coverage: D1) | Digital for today's lines                  | Not checked: D1. Each line that differs from today's needs a source                                            |

The 1899–1910 row expects the Cape, the Orange Free State and the Orange River Colony to keep their 1910 outlines. The era child checks each line against its own source (Constraints: check no date).

**Sources checked on 2026-12-22.**

- **afrith/historical-boundary-data**, commit `fbdf94d` (2022-04-23). Licence: CC0-1.0 ([LICENSE](https://github.com/afrith/historical-boundary-data/blob/fbdf94d8a561814510f5d62ec552d6d67f3488e6/LICENSE): "CC0 1.0 Universal"). Files: `provinces-1910.geojson`, `provinces-1994.geojson` and `tbvc/`. It has nothing before 1910.
- **Natural Earth 10m**, v5.1.2 and v4.1.0. Licence: Public domain ([v5.1.2 LICENSE.md](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md), [v4.1.0 LICENSE.md](https://github.com/nvkelso/natural-earth-vector/blob/v4.1.0/LICENSE.md): "Everything here is public domain.").
- **afrith/za-judicial-maps**, commit `49d6177` (2026-08-30), `magisterial_districts.geojson`. Licence: Public domain, from the [README › Disclaimer](https://github.com/afrith/za-judicial-maps/blob/49d61771f614fae77629aece5985345efca9c78d/README.md): "As far as I have any copyright claim, I release it to the public domain." The repo has no LICENSE file. The author built it from Department of Justice KML files and the Government Notices of 2018 to 2026. So it holds today's districts only.
- **OpenHistoricalMap**. Licence: CC0-1.0, "except where otherwise noted". Some features carry CC BY or CC BY-SA in a `license=*` tag (D2). Text: [`config/locales/overrides/en.yml`](https://github.com/OpenHistoricalMap/ohm-website/blob/d3fb1199fac57d11298b4b3947f6399436d9be0d/config/locales/overrides/en.yml) at `d3fb119`, which [the copyright page](https://www.openhistoricalmap.org/copyright) shows. Coverage of South Africa: Not checked. Its data API is not on GitHub.

Each pick above has a licence in `LICENCES`. No pick is a scanned map. For each scan in D1, the session records the map's copyright status and the scan's terms of use.

## Decisions

**D1 · Licence checks that need a browser** · Decides: Tech lead · **Blocking**

Four layers have no source with a clear licence: the polities of 1652–1836, 1836–1871 and 1871–1899, and the districts before 1910. Three more have gaps: the old Natal–ZAR line, the district sets of 1910 to the 2010s, and each neighbour line that differs from today's. The CI plan run cannot read these candidates:

- OpenHistoricalMap: its coverage of these layers;
- National Archives of South Africa: the copyright status of each map and the terms of each scan;
- university map libraries (UCT, Stellenbosch, Wits): the same;
- Library of Congress and Wikimedia Commons scans: the copyright status and the rights statement of each scan;
- Cape, Natal, ZAR and Orange Free State gazette proclamations: where the texts are, for district lines;
- Stats SA magisterial districts of 1996 ([M1.3](../M1.3-1994-provinces-source.md) found its terms unclear);
- CShapes 2.0, from 1886: its licence.

- **A.** The tech lead runs a local session with web access on this branch. It reads each candidate and fills each "D1" cell: the source, its edition, the licence link and the date. It counts the versions to draw by hand, with the #1597 D3 and #1601 D1 answers. Cost: one local session.
- **B.** A Chore allows `WebFetch` in `.github/agent/settings.json` for the plan run. Then the plan run runs again. Cost: one Chore, and web text enters a CI run.
- **Other:** your own.

Recommended: A, because the check needs a browser once and the tech lead approves this plan anyway. B helps if more source Chores follow, but it widens what a CI run can read.

**D2 · OpenHistoricalMap features with a licence tag** · Decides: Tech lead

OpenHistoricalMap is a fallback for three layers. A feature with a `license=*` tag is CC BY or CC BY-SA, which `LICENCES` does not hold.

- **A.** Use only the features with no `license=*` tag. Draw a tagged feature from another source. Cost: a tag check of each feature in the era child.
- **B.** The era child that needs a tagged feature adds its licence to `LICENCES`, through its own decision. Cost: credits for each author, and share-alike for CC BY-SA.
- **Other:** your own.

Recommended: A, because each OpenHistoricalMap row then stays CC0 and `LICENCES` stays as it is.

**D3 · The public-domain claim of za-judicial-maps** · Decides: Tech lead

The README releases the data only "as far as I have any copyright claim". It cites section 12(8)(a) of the Copyright Act: no copyright in official texts. This run did not read the terms of the Department of Justice maps page.

- **A.** Accept the claim. Record "Public domain" with the README link. The D1 session reads the Department of Justice terms. Cost: none now.
- **B.** Treat the licence as unclear. Draw today's districts from the Government Notices that the README lists. Cost: each district of the chosen regions by hand.
- **Other:** your own.

Recommended: A, because the author drew the shapes from official notices and released his own part.

## Alternatives considered

Rejected candidates:

- **afrith/historical-boundary-data for the layers before 1899:** it has no file before 1910. It stays the source of the 1910 lines.
- **afrith/rsa-admin** (Unlicense): municipal districts, municipalities and wards of 2009, no magisterial districts.
- **j-norwood-young/SA-Maps:** no licence, and current sets only.
- **aourednik/historical-basemaps:** GPL-3.0, which `LICENCES` does not hold. Its world snapshots (1800, 1815, 1871, 1880, 1900) are too coarse for frontier moves.
- **Municipal Demarcation Board:** municipal lines, not magisterial districts. M1.3 found that its terms bar commercial use. This run did not read them again.
- **GADM:** M1.3 found "Redistribution or commercial use is not allowed without prior permission."
- **OpenStreetMap:** ODbL is share-alike, and it has no history (M1.3).
- **NAAIRS and eGGSA:** indexes of records and place names, with no shapes (`docs/requirements.md` › _Boundary data to build_). An era child can use them to check which office served a district.

## Files that change

| File                                        | Origin  | New / changed | What      |
| ------------------------------------------- | ------- | ------------- | --------- |
| `plans/chores/C1604-m4-boundary-sources.md` | planned | New           | This plan |

## Order of work

1. The plan run drafts this plan (this PR).
2. If D1 is A, the tech lead's local session fills each "D1" cell and commits `plan(C1604): …`.
3. The tech lead approves the plan.
4. Each era child adds its `data/sources.json` rows when it draws.

## Risks

- **Derived 1899 lines:** a 1910 line can differ from its 1899 line. The era child checks each line. A line that differs adds a version to draw by hand.
- **Missed GitHub datasets:** `gh search` found nothing in this run, so a dataset on GitHub can be missing from this list. The D1 session searches again.
- **Coverage gaps in OpenHistoricalMap:** a fallback with no shapes is no fallback. The D1 session checks the coverage before it keeps each fallback.

## Proof

| Acceptance check                                       | Proven by                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| Seven layers, each with a main source and a fallback   | _Picks_; the "None: D1" rows wait for D1                       |
| Digital or digitised, and the versions to draw by hand | _Picks_, "Shapes" and "Versions to draw by hand" columns       |
| Copyright status and terms of each scanned map         | No pick is a scan; D1 records them for each scan that it picks |
| A licence that is not in `LICENCES` has a decision     | D2                                                             |
| A layer with no clear licence has a Blocking decision  | D1                                                             |
| `npm run words` passes                                 | `npm run words`                                                |
| The PR changes only its plan file                      | _Files that change_                                            |

## Out of scope

- `data/sources.json` rows and boundary data: each era child adds them.
- `LICENCES` in `scripts/validate-boundaries.mts`.
- The dates in `docs/requirements.md`: each era child checks them.
- African polities (#1597 D1, BND-10).

## Deviations
