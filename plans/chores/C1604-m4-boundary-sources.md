# Plan: C1604: Pick the sources for the M4 boundaries

- **Spec:** #1604
- **Requirement IDs:** [NFR-08](../../docs/requirements.md#nfr-08), [BND-06](../../docs/requirements.md#bnd-06), [BND-07](../../docs/requirements.md#bnd-07), [BND-11](../../docs/requirements.md#bnd-11), [MAP-01](../../docs/requirements.md#map-01)
- **Status:** approved

## Approach

This plan is the whole Chore. It changes no code and no data. A CI run read the GitHub sources. A local session read the others (D1). All checks date from 2026-12-22.

**Picks.** OHM is OpenHistoricalMap. A map name points to _Scanned maps_.

| Layer                           | Main                                                                      | Fallback                                   | Shapes                           | Versions to draw by hand                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Polities 1652–1836 (#1597)      | OHM                                                                       | Lichtenstein 1811, Arrowsmith 1836         | OHM digital; the rest to draw    | About 13                                                                                                      |
| Polities 1836–1871 (#1598)      | OHM                                                                       | Arrowsmith 1842                            | OHM digital; the rest to draw    | At least 4: Potchefstroom, Winburg-Potchefstroom, Ohrigstad, the Cape of 1836–1847                            |
| Polities 1871–1899 (#1599)      | OHM                                                                       | Bartholomew 1885, Stieler 1891             | OHM digital; the rest to draw    | At least 1: the Transkeian Territories                                                                        |
| Polities 1899–1910 (#1600)      | The 1910 shapes of `afrith-provinces-1910` and `natural-earth-admin-1-v4` | OHM                                        | Digital, except the Vryheid line | 3: the ZAR, the Transvaal Colony and Natal before the Vryheid area moved to Natal. The line: Stieler 1891     |
| Districts before 1910 (#1601)   | OHM: the first shape of Stellenbosch, Swellendam and Graaff-Reinet        | Arrowsmith 1842, Stieler 1891, Philip 1903 | OHM digital; the rest to draw    | At least 11: the Cape divisions that Arrowsmith 1836 names. Each later split adds 1 or more                   |
| Districts 1910 to today (#1601) | Gazette notices                                                           | State maps first published up to 1975      | To draw                          | At least 1 for each district of the chosen regions, and 1 for each change. The notices give the total (#1601) |
| Neighbours before 1910 (#1597)  | Natural Earth 10m admin-0 v5.1.2, for each line that matches today's      | OHM                                        | Digital                          | At least 1: Swaziland before 1903                                                                             |

The counts are estimates, with the D6 answer. For 1652–1836, the notes of Walker's _Historical Atlas_ (1922) give 13 dated frontier lines. OHM has one of them, and the first settlement adds one.

**Licences.** Each pick is CC0-1.0, CC BY-IGO or Public domain, which `LICENCES` holds.

- **afrith** `fbdf94d`: [CC0 1.0](https://github.com/afrith/historical-boundary-data/blob/fbdf94d8a561814510f5d62ec552d6d67f3488e6/LICENSE).
- **Natural Earth** v5.1.2 and v4.1.0: public domain ([v5.1.2](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/LICENSE.md), [v4.1.0](https://github.com/nvkelso/natural-earth-vector/blob/v4.1.0/LICENSE.md)).
- **OHM:** [CC0-1.0](https://www.openhistoricalmap.org/copyright), "except where otherwise noted".
- **Gazette notices and state maps:** the [Copyright Act](https://www.thedtic.gov.za/wp-content/uploads/copyright_act.pdf). Section 12(8)(a) gives official texts no copyright. Section 5(3) ends state copyright 50 years after the first publication. The [UMN data note](https://conservancy.umn.edu/server/api/core/bitstreams/a7419a65-d088-480b-b9ac-a2b2a615fe84/content) cites state maps of 1937, 1951, 1965 and 1967. This session did not read those maps. The [notice list](https://github.com/afrith/za-judicial-maps/blob/49d61771f614fae77629aece5985345efca9c78d/README.md) starts at 2018.

**OHM content.**

- It has no Cape Colony for 1750–1785 or 1814–1847.
- Its only districts before 1910 are Stellenbosch, Swellendam, Graaff-Reinet and Alfred.
- Most lines record no source (D5).
- 57 lines carry `license=CCO 4.0` and cite HDX COD-AB (CC BY-IGO). The era child takes those lines from Natural Earth or `hdx-cod-ab-zaf` (D2).

## Scanned maps

Each map is public domain in South Africa. Each scan shows borders or divisions.

| Map                                                                                                                               | Why public domain | Terms of the scan                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lichtenstein 1811](https://commons.wikimedia.org/wiki/File:Karte_des_europaeischen_Gebiets_am_Vorgebirge_Der_Guten_Hoffnung.jpg) | Author died 1857  | CC0 (Leibniz-Institut für Länderkunde)                                                                                                               |
| [Arrowsmith 1836](https://commons.wikimedia.org/wiki/File:Cape_Colony_1836.jpg)                                                   | Author died 1873  | "Public domain"                                                                                                                                      |
| [Arrowsmith 1842](https://commons.wikimedia.org/wiki/File:Cape_of_Good_Hope_WDL51.png)                                            | Author died 1873  | "Public domain" (World Digital Library)                                                                                                              |
| [J. G. Bartholomew 1885](https://commons.wikimedia.org/wiki/File:SouthAfrica1885.jpg)                                             | Author died 1920  | "Public domain". A University of Texas scan: ["No permissions are needed"](https://maps.lib.utexas.edu/maps/faq.html) for most maps (search excerpt) |
| [Stieler Hand-Atlas 70, 1891](https://commons.wikimedia.org/wiki/File:Stielers_Handatlas_1891_70.jpg) (R. Lüddecke)               | Author died 1898  | "Public domain"                                                                                                                                      |
| [George Philip, 1903–04](https://purl.stanford.edu/vp365nv4473)                                                                   | Published 1903–04 | Stanford: "There are no restrictions on use."                                                                                                        |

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

**Answer: A** (@henetiriki)

**D2 · OpenHistoricalMap features with a licence tag** · Decides: Tech lead

OpenHistoricalMap is a fallback for three layers. A feature with a `license=*` tag is CC BY or CC BY-SA, which `LICENCES` does not hold.

- **A.** Use only the features with no `license=*` tag. Draw a tagged feature from another source. Cost: a tag check of each feature in the era child.
- **B.** The era child that needs a tagged feature adds its licence to `LICENCES`, through its own decision. Cost: credits for each author, and share-alike for CC BY-SA.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The public-domain claim of za-judicial-maps** · Decides: Tech lead

The README releases the data only "as far as I have any copyright claim". The author built it from Department of Justice KML files. The [Department's terms](https://www.justice.gov.za/about_web/terms_conditions.htm) allow use of its content "only for non-commercial informational or reference purposes".

- **A.** Accept the claim. Record "Public domain" with the README link. Cost: none now.
- **B.** Treat the licence as unclear. Draw today's districts from the Government Notices that the README lists. Cost: each district of the chosen regions by hand.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D4 · Public-domain maps with a restricted scan** · Decides: Tech lead

Some maps are public domain, but their known scans have use limits.

- **A.** Name the map. The era child draws from a copy that the tech lead buys or photographs, or from gazette texts.
- **B.** Name only maps with an unrestricted scan.
- **C.** Ask each holder for written permission.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D5 · OpenHistoricalMap lines with no source** · Decides: Tech lead

Most OpenHistoricalMap polities record no source.

- **A.** Use it as the main source where it has a shape. The era child checks each line against a dated map or proclamation. Do not use relation 2971914 (the Cape of 1700–1750): 68 of its 70 lines cite the Municipal Demarcation Board, whose terms bar commercial use.
- **B.** Use it only to compare. Draw each version from a map.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D6 · The answers that the counts assume** · Decides: Tech lead

#1597 D3 and #1601 D1 are open. The PO's answers there still decide what the era children draw.

- **A.** A new shape for each recorded frontier move. Districts in the Cape order: Stellenbosch, Swellendam, Graaff-Reinet, then their subdivisions.
- **B.** The same moves, with the districts of the family's regions.
- **C.** One Cape shape for each ruler, with the Cape order.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- **`afrith/za-judicial-maps`:** D3.
- **CShapes 2.0:** [CC BY-NC-SA 4.0](https://icr.ethz.ch/data/cshapes/).
- **[UMN census districts](https://doi.org/10.13020/fh35-7m54):** CC BY-NC-SA.
- **Stats SA 1996:** no boundary file found, and terms that bar sale.
- **UCT, Stellenbosch, Wits, National Archives, David Rumsey and Gallica scans:** use limits or no clear terms (most read as search excerpts). D4 covers their public-domain maps.
- **Walker's atlas:** in copyright in South Africa to 2026-12-31. It gives dates only.
- **`aourednik/historical-basemaps`:** GPL-3.0, and too coarse.
- **`afrith/rsa-admin`, `j-norwood-young/SA-Maps`, Municipal Demarcation Board, GADM, OpenStreetMap:** current or municipal lines only, or terms that `LICENCES` does not allow.
- **NAAIRS and eGGSA:** place names and records, with no shapes.

## Files that change

| File                                        | Origin  | New / changed | What      |
| ------------------------------------------- | ------- | ------------- | --------- |
| `plans/chores/C1604-m4-boundary-sources.md` | planned | New           | This plan |

## Order of work

1. The plan run drafts this plan.
2. The tech lead's local session fills the _Picks_ table (D1).
3. The tech lead approves the PR.

## Risks

- **Derived 1899 lines:** a 1910 line can differ from its 1899 line.
- **Frontier states of 1750–1785:** no pick draws them. The era child needs the texts of the time.
- **Gazette texts:** no online Natal or Orange Free State gazettes before 1910 were found.
- **Districts after 1975:** state maps are still in copyright, so only the notices give the lines.

## Proof

| Acceptance check                                       | Proven by                                         |
| ------------------------------------------------------ | ------------------------------------------------- |
| Seven layers, each with a main source and a fallback   | _Picks_ and _Licences_                            |
| Digital or digitised, and the versions to draw by hand | _Picks_; two district rows give lower bounds only |
| Copyright status and terms of each scanned map         | _Scanned maps_                                    |
| A licence that is not in `LICENCES` has a decision     | D2; no pick needs one                             |
| A layer with no clear licence has a Blocking decision  | D1; each layer now has a source                   |
| `npm run words` passes                                 | `npm run words`                                   |
| The PR changes only its plan file                      | _Files that change_                               |

## Out of scope

- `data/sources.json` rows and boundary data: each era child adds them.
- `LICENCES` in `scripts/validate-boundaries.mts`.
- The dates in `docs/requirements.md`: each era child checks them.
- African polities (#1597 D1, BND-10).

## Deviations

- Big: most version counts are lower bounds, not exact numbers. An exact count needs the research of each era child.
- Some fallbacks name more than one map, because no one map covers the period.
- D3 changed from A to B: the Department of Justice terms allow only non-commercial use.
- D4 to D6 record the answers of the D1 session.
