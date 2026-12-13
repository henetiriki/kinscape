> **Baseline requirements** imported from `Genealogy Map App – Requirements.docx` (2026-10-13). This file is the reference that Intent and Spec issues cite by requirement ID.
> To change this file, see _Which issue do I need?_ in `how-we-work.md`.

# Genealogy Map App — Requirements

Oct 13, 2026 · @Louw

## Purpose and scope

A private, single-user web app for placing the user's ancestors on a map of South Africa as it was on any date from 1652 to today. Moving a date control redraws the colonial, republican, provincial and homeland boundaries of that moment, and shows where each person was at the time.

**In scope for v1**

- Interactive map with historical boundary layers, 1652 to present

- A live date control that redraws boundaries, names and pins as it moves

- People and family relationships, entered in-app

- Pinning a person to an address or place for a date or date range, with sources

- An automatic "which district and colony was this in, then?" lookup for every pin

**Users:** one in v1. No sign-up or sharing, but the data must stay private and be backed up, and adding users later must not need a rebuild ([NFR-09](#nfr-09)).

**How to read this spec:** AI agents deliver it. Every requirement has an ID, a priority (Must, Should, Could) and testable wording. Agents cite IDs in plans, commits and PRs. The acceptance checks are examples, not the whole test.

The long pole is data, not code: researching and digitising 300+ years of shifting boundaries will take far more effort than building the map.

## Key concepts

These terms are used exactly as defined below throughout the spec and the code.

| Term               | Meaning                                                                                                                                                                                                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account            | A sign-in. Separate from Person: the human who signs in may also be a Person in a Tree, but nothing links the two                                                                                                                                                                              |
| Tree               | The people, relationships, pins, sources and places that one or more Accounts work on                                                                                                                                                                                                          |
| Viewer             | Whoever reads a Tree: an Account now; anyone, once a Tree is published                                                                                                                                                                                                                         |
| Person             | An individual in the family tree, with names, life dates and notes                                                                                                                                                                                                                             |
| Relationship       | A parent–child or spouse link between two people, optionally dated                                                                                                                                                                                                                             |
| Place              | A physical location (coordinates), independent of what it was called or who governed it                                                                                                                                                                                                        |
| Place name         | A name a place carried for a period, e.g. Port Elizabeth, renamed Gqeberha in 2021                                                                                                                                                                                                             |
| Address            | The location exactly as written in a record: farm name, erf, street, district. Stored verbatim, never "corrected"                                                                                                                                                                              |
| Pin                | A person tied to a place for a date or date range, with an event type and sources                                                                                                                                                                                                              |
| Polity             | A governing unit. Its type is colony, republic, province, protectorate, homeland, district or country. Its level is `polity` (a colony, republic, province or protectorate), `homeland` or `district`. A country has no level and no Boundary version: it is the dated parent of the provinces |
| Boundary version   | The shape of one polity, valid between two dates                                                                                                                                                                                                                                               |
| Jurisdiction chain | The polities containing a point on a date, with their dated parents, e.g. district Graaff-Reinet → Cape Colony, or Cape Province → Union of South Africa                                                                                                                                       |
| Map date           | The date currently selected on the date control                                                                                                                                                                                                                                                |
| Fuzzy date         | A genealogical date in GEDCOM text, with a qualifier: exact, ABT, BEF, AFT, BET…AND, FROM…TO, EST or CAL. A date is a day, a month or a year                                                                                                                                                   |

## Map and live date control

The map is the main screen; changing the map date must feel instant, with no reload or spinner.

| ID                        | Requirement                                                                                                                                                                                             | Priority |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="map-01"></a>MAP-01 | Pan and zoom a map of South Africa, with Lesotho, eSwatini and neighbouring border areas for context. Each neighbour is a polity with dated Boundary versions                                           | Must     |
| <a id="map-02"></a>MAP-02 | Basemap shows terrain, coastline and major rivers but no modern borders, so present-day lines never leak into a historical view. Each border on the map, a neighbour's too, is a dated Boundary version | Must     |
| <a id="map-03"></a>MAP-03 | Date control: a slider plus a typed date field, range 1652-01-01 to today. Steps by year by default; month and day precision on demand                                                                  | Must     |
| <a id="map-04"></a>MAP-04 | Boundaries, labels and pins redraw live while the slider is dragged, not only on release                                                                                                                | Must     |
| <a id="map-05"></a>MAP-05 | Boundary layers by level (polity, homeland, district), each toggled on or off independently. The toggle of a level arrives with the first data of that level                                            | Must     |
| <a id="map-06"></a>MAP-06 | Every label shows the name valid on the map date                                                                                                                                                        | Must     |
| <a id="map-07"></a>MAP-07 | Clicking anywhere shows the jurisdiction chain at that point on the map date                                                                                                                            | Should   |
| <a id="map-08"></a>MAP-08 | Preset buttons for key epochs: 1652, 1806, 1854, 1880, 1902, 1910, 1976, 1994, today                                                                                                                    | Should   |
| <a id="map-09"></a>MAP-09 | A play button animates through time at a chosen speed (e.g. 1, 5 or 10 years per second)                                                                                                                | Should   |
| <a id="map-10"></a>MAP-10 | Map date, view and active layers are kept in the URL, so any view can be bookmarked                                                                                                                     | Should   |
| <a id="map-11"></a>MAP-11 | Boundaries that changed since the previous step are briefly outlined                                                                                                                                    | Could    |
| <a id="map-12"></a>MAP-12 | Swipe or side-by-side compare of two dates                                                                                                                                                              | Could    |

**Acceptance checks**

- (M4) Given map date 1875, when the user clicks on Kimberley, then the panel shows Griqualand West.

- (M4) Given map date 1900-01-01, when the user clicks on Bloemfontein, then the panel shows Orange Free State.

- (M4) Given the user drags the slider from 1890 to 1915, then the Boer republics change to colonies and then to the four Union provinces, with no redraw longer than the target in [NFR-01](#nfr-01).

## Historical boundaries and names

Boundaries are data with dates attached, never hard-coded: each shape is valid for a period, and names change separately from shapes.

| ID                        | Requirement                                                                                                                                                                                                                                                                                                                                             | Priority |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="bnd-01"></a>BND-01 | Each boundary version stores polity, level, geometry, valid-from, valid-to (open = still current), source and confidence. Validity dates are exact days. A version with a date that the source gives only as a month or a year gets low confidence ([BND-05](#bnd-05)), even when the source is sure of that month or year, and its source note says so | Must     |
| <a id="bnd-02"></a>BND-02 | Polity names have their own dated history, separate from geometry (a renamed province keeps its shape)                                                                                                                                                                                                                                                  | Must     |
| <a id="bnd-03"></a>BND-03 | Which polity sits inside which is dated too (a district moves from one colony to another)                                                                                                                                                                                                                                                               | Must     |
| <a id="bnd-04"></a>BND-04 | Overlapping claims are allowed when flagged as contested (e.g. 1900–1902, British annexation vs. Boer governments) and drawn with hatching                                                                                                                                                                                                              | Must     |
| <a id="bnd-05"></a>BND-05 | Approximate borders carry a low confidence and are drawn dashed                                                                                                                                                                                                                                                                                         | Must     |
| <a id="bnd-06"></a>BND-06 | Boundary data lives as GeoJSON files in the repo, under version control                                                                                                                                                                                                                                                                                 | Must     |
| <a id="bnd-07"></a>BND-07 | A validation script runs in CI: valid geometry, no overlap between two versions of one polity, no unflagged overlaps at the same level on any date. A polity may end and come back later, so a gap in its dates passes                                                                                                                                  | Must     |
| <a id="bnd-08"></a>BND-08 | Place-name history for towns and features, shown on the map by date                                                                                                                                                                                                                                                                                     | Should   |
| <a id="bnd-09"></a>BND-09 | In-app editor to draw or adjust a boundary and set its dates                                                                                                                                                                                                                                                                                            | Could    |
| <a id="bnd-10"></a>BND-10 | Approximate "areas of influence" layer for African polities and chiefdoms, clearly labelled as approximate                                                                                                                                                                                                                                              | Could    |
| <a id="bnd-11"></a>BND-11 | District layers, in the order of _District layers, in suggested order_, with the post-1994 changes. Homeland layers are BND-12                                                                                                                                                                                                                          | Must     |
| <a id="bnd-12"></a>BND-12 | Homeland layers, from the creation of each homeland to 27 April 1994                                                                                                                                                                                                                                                                                    | Must     |

**Acceptance checks**

- The validator fails a fixture where two provinces overlap on 1950-01-01 without a contested flag.

- (M6) Given map date 2020 a label reads Port Elizabeth; given 2022 it reads Gqeberha.

## People and pins

A pin says "this person was here, at this time, and this is how the user knows"; the app then works out which district and colony that was.

The app saves a Pin dated before 1652-01-01, or a Pin with a Place outside the map bounds. The map can't show it, so the Person panel ([EXP-05](#exp-05)) lists it and says why.

**People and relationships**

| ID                        | Requirement                                                                                                                                                                                                                                              | Priority |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="ppl-01"></a>PPL-01 | Create and edit a person: given names, surname, maiden name, spelling variants (e.g. Van der Merwe, v.d. Merwe), sex, birth and death as fuzzy dates, a deceased mark, notes. [NFR-10](#nfr-10) says when a Person is living                             | Must     |
| <a id="ppl-02"></a>PPL-02 | Relationships: parent–child (biological, adoptive, step) and spouse, with marriage and divorce dates. A Person's birth and death, and a spouse Relationship's marriage and divorce dates, are separate from the Pins of those events. Nothing syncs them | Must     |
| <a id="ppl-03"></a>PPL-03 | A simple pedigree or descendants view to move around the family                                                                                                                                                                                          | Should   |

**Pins**

| ID                        | Requirement                                                                                                                                                                                                                                                                                                                                        | Priority |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="pin-01"></a>PIN-01 | Create a pin by clicking the map, searching the Places of the Tree by their Place names (delivered with [EXP-04](#exp-04)), or typing coordinates; then choose the person, date and event type                                                                                                                                                     | Must     |
| <a id="pin-02"></a>PIN-02 | Pin fields: person, place, address as recorded (verbatim), event type, fuzzy date or date range, sources, notes. A Pin shows the precision of its Place: street address, building, erf, farm, suburb, town or city, district, province or approximate                                                                                              | Must     |
| <a id="pin-03"></a>PIN-03 | Event types: birth, baptism or christening, residence (census, voters roll, will), marriage, divorce, death, burial, land ownership, occupation, other                                                                                                                                                                                             | Must     |
| <a id="pin-04"></a>PIN-04 | Fuzzy dates follow GEDCOM conventions: exact, ABT, BEF, AFT, BET…AND, FROM…TO, plus EST (estimated) and CAL (calculated). A date is GEDCOM text, such as `14 MAR 1850`, `MAR 1850` or `1850`                                                                                                                                                       | Must     |
| <a id="pin-05"></a>PIN-05 | A Pin shows the jurisdiction chain over its span ([Data model](#data-model)). If the span is empty, the chain covers the Pin's date. The app computes the chain from the current boundary data on each read, and stores none                                                                                                                       | Must     |
| <a id="pin-06"></a>PIN-06 | Many pins can share one place (a family farm across generations)                                                                                                                                                                                                                                                                                   | Must     |
| <a id="pin-07"></a>PIN-07 | Sources are records of their own (title, repository, archive reference, URL, scan) linked to Pins and to person facts: a Person's birth, death and names, and the dates of a Relationship                                                                                                                                                          | Should   |
| <a id="pin-08"></a>PIN-08 | Warnings for impossible pins: dated before birth or after death, or overlapping residences                                                                                                                                                                                                                                                         | Should   |
| <a id="pin-09"></a>PIN-09 | Drag a pin to correct its location                                                                                                                                                                                                                                                                                                                 | Could    |
| <a id="pin-10"></a>PIN-10 | A Pin with no known place takes the Place of the Person's previous Pin. If the Person has no previous Pin, it takes the Place of the next Pin. Both cases mark the Place as inferred and replaceable. If the Person has no Pin with a Place, the record can't be a Pin: the form says so, and the user can keep the record as a note on the Person | Could    |
| <a id="pin-11"></a>PIN-11 | A Person with no birth date may show their baptism date in its place, marked as derived; the birth date is never overwritten                                                                                                                                                                                                                       | Could    |

**Acceptance checks**

- Given a residence pin at "Farm Rietfontein, district Graaff-Reinet" from 1840 to 1855, it shows at map date 1850 and is hidden at 1860.

- (M4) Given a Pin at Bloemfontein dated 1870, when the user saves it, then it shows "Orange Free State" as its polity.

- Given a Pin at Bloemfontein dated 1950, when the user saves it, then it shows "Orange Free State" as its polity.

- (M4) Given a Pin at Bloemfontein dated 1950, when the user saves it, then it shows "Orange Free State", then "Union of South Africa".

- Given a Pin in no Polity, when a deploy adds a Boundary version over its Place and span, then the unedited Pin shows that Polity.

## Exploring the family over time

The map date drives everything: only pins true on that date are shown, and uncertainty is visible rather than hidden.

| ID                        | Requirement                                                                                                                                                                                                                               | Priority |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="exp-01"></a>EXP-01 | Range pins (residence, land ownership) show while the map date falls inside their range; point events (birth, marriage, death) show within a configurable window around their date                                                        | Must     |
| <a id="exp-02"></a>EXP-02 | Fuzzy pins render faded or with a halo that grows with their uncertainty                                                                                                                                                                  | Must     |
| <a id="exp-03"></a>EXP-03 | Filter pins by person, surname, event type, or branch (ancestors or descendants of a chosen person)                                                                                                                                       | Must     |
| <a id="exp-04"></a>EXP-04 | Search people and places. The user can give a Place a Place name. Place search lists only the Places that have a Place name. Picking a person moves the map to their first pin and sets the map date to it                                | Must     |
| <a id="exp-05"></a>EXP-05 | Person panel: their pins in date order, by the first day of each span and then the last, each with the jurisdiction chain over its span ([PIN-05](#pin-05))                                                                               | Should   |
| <a id="exp-06"></a>EXP-06 | Life trail: draw a person's pins as a dated path                                                                                                                                                                                          | Should   |
| <a id="exp-07"></a>EXP-07 | Migration view: trails for all descendants of a chosen person, coloured by generation. Each trail also shows its generation number, so colour is not the only signal ([NFR-06](#nfr-06))                                                  | Should   |
| <a id="exp-08"></a>EXP-08 | Cluster dense pins (e.g. Cape Town) and expand on zoom                                                                                                                                                                                    | Could    |
| <a id="exp-09"></a>EXP-09 | The map labels each named Place of the Tree with its Place name valid on the Map date, while one of its Pins shows. A Place gets one label, however many of its Pins show. A Place with no Place name valid on the Map date gets no label | Should   |

**Acceptance checks**

- Filtering to "descendants of X" hides every pin of anyone not descended from X.

- With a life trail on, scrubbing the date control highlights the trail segment for the current map date.

- Given a Pin dated "ABT 1850", it shows with an uncertainty halo from 1848 to 1852.

- Given a residence Pin whose span crosses a border change, then the Person panel shows each polity of the span with its days.

- (M6) Given a Place of the Tree named "Rietfontein" with a residence Pin from 1840 to 1855. Then at Map date 1850 the map labels the Place "Rietfontein". At 1860 it shows no label for it.

- (M6) Given a Place of the Tree named "Port Elizabeth" to 2021 and "Gqeberha" from 2021, with a residence Pin from 2019 to 2023. Then its label reads Port Elizabeth at Map date 2020. It reads Gqeberha at 2022.

- (M6) Given a Place of the Tree named "Rietfontein" from 1850, with two residence Pins from 1840 to 1860. Then the map shows one "Rietfontein" label at Map date 1855. It shows no label for the Place at 1845.

## Data model

Everything that changes over time carries a half-open validity interval \[from, to), with an empty "to" meaning still current. Coordinates are WGS84.

| Entity          | Key fields                                                                                        | Notes                                                                                                                                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account         | id, sign-in identity                                                                              | Not linked to a Person ([NFR-09](#nfr-09))                                                                                                                                                                                                                                                                             |
| Tree            | id, name                                                                                          |                                                                                                                                                                                                                                                                                                                        |
| TreeAccount     | tree id, account id                                                                               | One row in v1; no roles                                                                                                                                                                                                                                                                                                |
| Person          | id, tree id, given names, surname, maiden name, name variants, sex, birth, death, deceased, notes | Birth and death are FuzzyDates. Nothing syncs them with the birth and death Pins. A Person is living only if all three of these are true. They have no death date. They have no deceased mark. Their latest possible birth date is 110 years before today or later. A Person with no birth date passes the birth test. |
| Relationship    | id, tree id, person A, person B, type (parent of, spouse of), subtype, start, end                 | Subtype: biological, adoptive, step. Nothing syncs start and end with the marriage and divorce Pins                                                                                                                                                                                                                    |
| Place           | id, tree id, lat, lon, precision                                                                  | Physical location only; names live in PlaceName                                                                                                                                                                                                                                                                        |
| PlaceName       | place id, name, from, to, source id                                                               | Follows its Place's Tree. From, to and source id are optional                                                                                                                                                                                                                                                          |
| Pin             | id, tree id, person id, place id, address verbatim, event type, date, sources (text), notes       |                                                                                                                                                                                                                                                                                                                        |
| Polity          | id, type (colony, republic, province, protectorate, homeland, district, country)                  |                                                                                                                                                                                                                                                                                                                        |
| PolityName      | polity id, name, from, to                                                                         |                                                                                                                                                                                                                                                                                                                        |
| PolityParent    | child id, parent id, from, to                                                                     | Dated nesting ([BND-03](#bnd-03))                                                                                                                                                                                                                                                                                      |
| BoundaryVersion | id, polity id, level, geometry, from, to, confidence, contested, source id                        | MultiPolygon, to allow exclaves and holes                                                                                                                                                                                                                                                                              |
| Source          | id, tree id, title, repository, reference, URL, attachment, notes                                 | Arrives with [PIN-07](#pin-07) (M5)                                                                                                                                                                                                                                                                                    |

Polity, PolityName, PolityParent and BoundaryVersion carry no tree id: every Account shares them ([NFR-09](#nfr-09)).

The app stores a **FuzzyDate** as: qualifier, date 1, date 2 (for BET and FROM), precision (day, month or year), and a span of whole days since 1652-01-01. The span is half-open like every validity interval: from its first day up to but not including the day after its last day. Each date filter uses the span, so the app queries 'ABT 1850' and 'BET 1848 AND 1852' the same way as a Boundary version. Each qualifier sets the span (`lib/domain/dates/fuzzy-date.mts`):

- An exact date, BET…AND and FROM…TO span their stated period.
- ABT, CAL and EST span the stated period and 2 years before and after it (`NEAR_YEARS`).
- BEF spans the 50 years before the stated period, and AFT spans the 50 years after it (`FAR_YEARS`).

A Pin's span starts no earlier than the first day of its Person's birth and ends no later than the last day of the death (`lib/domain/pins/span.mts`).

## Boundary data to build

The polity layer needs the units below between 1652 and today, and each later needs its internal districts. Check each date against its source before it goes into the data.

From is the first start date of a unit, and To is its last end date. An empty To means that the unit still exists. Notes give each gap, each other date and each confidence below high. That confidence is how sure the source is of the date. A Boundary version with a month or year date still gets low confidence ([BND-01](#bnd-01)).

| Polity                       | From        | To          | Source                                                                                                                                                                                                                 | Notes                                                                                                                                                        |
| ---------------------------- | ----------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| VOC Cape                     | 6 Apr 1652  | 16 Sep 1795 | [SAHO](https://www.sahistory.org.za/article/arrival-jan-van-riebeeck-cape-6-april-1652)                                                                                                                                | 16 Sep 1795: medium                                                                                                                                          |
| First British occupation     | 16 Sep 1795 | 21 Feb 1803 | [SAHO](https://www.sahistory.org.za/dated-event/britain-returns-cape-netherlands-and-flag-batavian-republic-hoisted-castle)                                                                                            |                                                                                                                                                              |
| Batavian Cape                | 21 Feb 1803 | 18 Jan 1806 | [SAHO](https://www.sahistory.org.za/dated-event/battle-blaauwberg-takes-place)                                                                                                                                         |                                                                                                                                                              |
| Cape Colony (British)        | 18 Jan 1806 | 31 May 1910 | [SAHO](https://www.sahistory.org.za/dated-event/cape-colony-ceded-britain)                                                                                                                                             | Ceded to Britain 13 Aug 1814. Ends with the Union.                                                                                                           |
| Republic of Natalia          | 1839        | 12 May 1843 | [SAHO](https://www.sahistory.org.za/dated-event/natal-annexed-britain-12-may-1843-becomes-district-cape-colony-under-lieutenant)                                                                                       | Medium. Day of 1839: `Unchecked`                                                                                                                             |
| Natal, district of the Cape  | 1844        | 15 Jul 1856 | [SAHO](https://www.sahistory.org.za/dated-event/natal-formally-separated-cape-colony)                                                                                                                                  | 1844: `Unchecked`                                                                                                                                            |
| Colony of Natal              | 15 Jul 1856 | 31 May 1910 | [SAHO](https://www.sahistory.org.za/dated-event/natal-formally-separated-cape-colony)                                                                                                                                  |                                                                                                                                                              |
| Orange River Sovereignty     | 3 Feb 1848  | 23 Feb 1854 | [SAHO](https://www.sahistory.org.za/place/green-lodge-81-st-george-street-bloemfontein)                                                                                                                                | Medium                                                                                                                                                       |
| Orange Free State            | 23 Feb 1854 | 31 May 1902 | [SAHO](https://www.sahistory.org.za/dated-event/annexation-orange-free-state-announced)                                                                                                                                | British annexation 24 May 1900. Contested with the Orange River Colony from 24 May 1900 ([BND-04](#bnd-04)).                                                 |
| Orange River Colony          | 24 May 1900 | 31 May 1910 | [SAHO](https://www.sahistory.org.za/dated-event/annexation-orange-free-state-announced)                                                                                                                                | Contested with the Orange Free State to 31 May 1902 ([BND-04](#bnd-04)).                                                                                     |
| South African Republic (ZAR) | 17 Jan 1852 | 31 May 1902 | [SAHO](https://www.sahistory.org.za/dated-event/sand-river-convention-under-which-britain-renounces-all-claims-authority-beyond-vaal-riv), [SAHO](https://www.sahistory.org.za/article/paul-kruger-timeline-1825-1904) | Gap: British Transvaal, 12 Apr 1877 to 3 Aug 1881. British annexation 1 Sep 1900. Contested with the Transvaal Colony from 1 Sep 1900 ([BND-04](#bnd-04)).   |
| British Transvaal            | 12 Apr 1877 | 3 Aug 1881  | [SAHO](https://www.sahistory.org.za/article/paul-kruger-timeline-1825-1904)                                                                                                                                            |                                                                                                                                                              |
| Transvaal Colony             | 1 Sep 1900  | 31 May 1910 | [AWM](https://www.awm.gov.au/collection/C2096253)                                                                                                                                                                      | Contested with the ZAR to 31 May 1902 ([BND-04](#bnd-04)).                                                                                                   |
| Lydenburg Republic           | 1856        | 1860        | [Wikipedia](https://en.wikipedia.org/wiki/Republic_of_Lydenburg)                                                                                                                                                       | Low: `Unchecked`. Into the ZAR.                                                                                                                              |
| Utrecht Republic             | `Unchecked` | 1860        | [Wikipedia](https://en.wikipedia.org/wiki/Republic_of_Lydenburg)                                                                                                                                                       | Low: `Unchecked`. Joined Lydenburg 1857 to 1858. Into the ZAR.                                                                                               |
| Zoutpansberg                 | 1849        | 1864        | [Wikipedia](https://en.wikipedia.org/wiki/Republic_of_Zoutpansberg)                                                                                                                                                    | Low: `Unchecked`. Into the ZAR.                                                                                                                              |
| Griqualand West              | 27 Oct 1871 | 18 Oct 1880 | [SAHO](https://www.sahistory.org.za/tn/article/griqua)                                                                                                                                                                 | Crown colony 1873. Into the Cape.                                                                                                                            |
| Griqualand East              | 1874        | 17 Sep 1879 | [SAHO](https://www.sahistory.org.za/tn/article/griqua)                                                                                                                                                                 | Medium. British from 1874. Into the Cape.                                                                                                                    |
| Stellaland                   | 26 Jul 1882 | 30 Sep 1885 | [Wikipedia](https://en.wikipedia.org/wiki/British_Bechuanaland)                                                                                                                                                        | Medium                                                                                                                                                       |
| Goshen                       | Oct 1882    | 30 Sep 1885 | [Wikipedia](https://en.wikipedia.org/wiki/British_Bechuanaland)                                                                                                                                                        | Medium                                                                                                                                                       |
| British Bechuanaland         | 30 Sep 1885 | 16 Nov 1895 | [SAHO](https://www.sahistory.org.za/place/british-bechuanaland)                                                                                                                                                        | Medium. Into the Cape.                                                                                                                                       |
| Nieuwe Republiek             | 16 Aug 1884 | 20 Jul 1888 | [archontology.org](https://www.archontology.org/nations/south_africa/new_republic/01_polity.php)                                                                                                                       | Medium. Into the ZAR.                                                                                                                                        |
| Zululand (British)           | 19 May 1887 | 30 Dec 1897 | [SAHO](https://www.sahistory.org.za/dated-event/britain-annexes-rest-zululand-dinuzulu-subsequently-banished-st-helena-date-given-19)                                                                                  | 30 Dec 1897: medium. Into Natal.                                                                                                                             |
| Basutoland under the Cape    | 3 Nov 1871  | 18 Mar 1884 | [Wikipedia](https://en.wikipedia.org/wiki/Basutoland)                                                                                                                                                                  | Medium                                                                                                                                                       |
| British Kaffraria            | 23 Dec 1847 | 1866        | [SAHO](https://www.sahistory.org.za/place/british-kaffraria-now-border-region)                                                                                                                                         | Medium. Into the Cape.                                                                                                                                       |
| Pondoland                    | `Unchecked` | Sep 1894    | [SAHO](https://www.sahistory.org.za/place/pondoland)                                                                                                                                                                   | Medium. Into the Cape. Port St John's 15 Sep 1884.                                                                                                           |
| Transkeian Territories       | `Unchecked` | `Unchecked` | `Unchecked`                                                                                                                                                                                                            | Low: `Unchecked`. Into the Cape in stages.                                                                                                                   |
| Swaziland, ZAR protectorate  | Dec 1894    | Oct 1899    | [archontology.org](https://www.archontology.org/nations/eswatini/01_notes.php)                                                                                                                                         | Medium. Not part of the ZAR.                                                                                                                                 |
| Walvis Bay                   | 12 Mar 1878 | 1 Mar 1994  | [SAHO](https://www.sahistory.org.za/dated-event/walvis-bay-handed-over-namibia)                                                                                                                                        | British from 12 Mar 1878, Cape from 7 Aug 1884, then South Africa. 1878 and 1884: medium.                                                                    |
| Union of South Africa        | 31 May 1910 |             | [SAHO](https://www.sahistory.org.za/dated-event/republic-south-africa-established)                                                                                                                                     | Republic from 31 May 1961. A `country`: no Boundary version, and the dated parent of the provinces ([BND-03](#bnd-03)).                                      |
| Four Union provinces         | 31 May 1910 | 27 Apr 1994 | [SAHO](https://www.sahistory.org.za/dated-event/republic-south-africa-established)                                                                                                                                     |                                                                                                                                                              |
| TBVC homelands               | 26 Oct 1976 | 27 Apr 1994 | [SAHO](https://www.sahistory.org.za/article/homelands)                                                                                                                                                                 | Transkei 26 Oct 1976, Bophuthatswana 6 Dec 1977, Venda 13 Sep 1979, Ciskei 4 Dec 1981.                                                                       |
| Self-governing homelands     | 2 Oct 1972  | 27 Apr 1994 | [World Statesmen](https://www.worldstatesmen.org/South_African_homelands.html)                                                                                                                                         | Lebowa 2 Oct 1972, Gazankulu 1 Feb 1973, QwaQwa 1 Nov 1974, KwaZulu 1977, KwaNdebele 1981, KaNgwane Aug 1984. KwaZulu, KwaNdebele and KaNgwane: `Unchecked`. |
| Nine provinces               | 27 Apr 1994 |             | `data/polities.json`, `data/sources.json`                                                                                                                                                                              | Renames 1995, 1997 and 2003. Borders moved 1 Mar 2006 and 3 Apr 2009.                                                                                        |

The 1900–1902 overlaps are the contested periods [BND-04](#bnd-04) exists for: Britain annexed both Boer republics in 1900, but their governments fought on until 1902.

**District layers, in suggested order**

1.  Cape districts, starting with Stellenbosch, Swellendam (1745) and Graaff-Reinet (1786), then their later subdivisions

2.  Magisterial districts of the four Union provinces, 1910–1994, the unit many archival records are organised by

3.  Districts of Natal and the Boer republics

4.  Homeland boundaries, from their creation to 1994, at the `homeland` level, not as districts

5.  Post-1994 adjustments, including the cross-border province changes of the mid-2000s

**Candidate sources to evaluate:** historical atlases and archive maps (National Archives, university map libraries), government gazette proclamations for district changes, Stats SA and the Municipal Demarcation Board for post-1994 boundaries, and NAAIRS and eGGSA for place names and record jurisdictions. None has been checked yet for licence or digital availability.

## Non-functional requirements

Sized for one researcher with a large family tree: assume up to 2,000 people and 10,000 pins.

| ID                        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Priority |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| <a id="nfr-01"></a>NFR-01 | A change of the map date redraws all layers and pins within 250 ms on the tech lead's laptop. The `map-date-redraw` measure of `features/map/components/MapView.tsx` gives the time. The tech lead checks it once per milestone. Before the PO closes the milestone's Intent, the tech lead posts the model, the browser and the time in a comment on that Intent. The CI e2e tests (`e2e/date-dock.spec.ts`, `e2e/pins.spec.ts`) allow 2500 ms on software WebGL. They guard only against a large slowdown                                                                                                                                                                                                                      | Must     |
| <a id="nfr-02"></a>NFR-02 | First load of the map in under 3 s on a typical home connection                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Should   |
| <a id="nfr-03"></a>NFR-03 | Private in v1: sign-in required, no public pages, nothing indexed by search engines. A later version may let the owner publish a Tree to be viewed at its own public URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Must     |
| <a id="nfr-04"></a>NFR-04 | One-click export of all data as JSON and GeoJSON                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Must     |
| <a id="nfr-05"></a>NFR-05 | Desktop-first; usable on a tablet; read-only lookups work on a phone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Should   |
| <a id="nfr-06"></a>NFR-06 | Date control fully usable by keyboard; colour never the only way meaning is shown                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Should   |
| <a id="nfr-07"></a>NFR-07 | Works offline for reading and adding pins (useful in archives and on farm visits), syncing later                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Could    |
| <a id="nfr-08"></a>NFR-08 | Licence and attribution recorded for every basemap and boundary source, and shown in the app                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Must     |
| <a id="nfr-09"></a>NFR-09 | Multi-user ready: sign-in is an Account; people, relationships, pins and places belong to a Tree (sources too, from M5); boundaries, polities and historical maps are shared by all Accounts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Must     |
| <a id="nfr-10"></a>NFR-10 | Publish-ready: the sign-in gate redirects anonymous requests. One server entry authorises every Tree read and write for a Viewer (an Account) and a Tree. It also decides what that Viewer may see under the living rule. No route or page reads Tree data another way. The living rule hides a living Person's details from a Viewer who does not own the Tree. The owner Account sees all. A Person is living only if all three of these are true. They have no death date. They have no deceased mark. Their latest possible birth date is 110 years before today or later. A Person with no birth date passes the birth test. A later change adds a publish state and URL, and reads work the same way. v1 publishes nothing | Must     |
| <a id="nfr-11"></a>NFR-11 | Daily automatic backup of all data. M6 decides how the backup fits the budget                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Must     |

## Suggested tech approach

The key to a live slider is loading every boundary version once and changing only a layer filter when the date moves, so no data is fetched while scrubbing. The rest is a suggestion, not a requirement.

- **Front end:** Next.js and TypeScript, with MapLibre GL JS for the map.

- **Time filtering:** each boundary feature carries from and to as integer properties (e.g. days since 1652-01-01); a date change sets one filter expression per layer. This is what meets [NFR-01](#nfr-01).

- **Large layers:** if districts plus homelands get heavy, serve them as vector tiles (PMTiles) with the same properties.

- **Jurisdiction lookup:** point-in-polygon on a day or over a range of days. Turf.js runs in the browser and on the server, and checks the bounding box of each shape first.

- **Storage:** Postgres hosted on Supabase, plain Postgres without PostGIS until server-side spatial queries need it, behind repository interfaces so the provider can change. Boundaries stay as GeoJSON in the repo ([BND-06](#bnd-06)).

- **Hosting:** Vercel for the front end.

- **Basemap:** hillshade, coastline and rivers only. Rivers matter: the Orange, Vaal, Great Fish and Tugela formed many historical borders.

- **Tests:** Vitest for date and jurisdiction logic, Playwright for the slider and acceptance checks, the boundary validator ([BND-07](#bnd-07)) in CI.

## Build milestones

Prove the live slider with a few easy epochs first. Then add people. Then spend the long tail on historical data. A milestone closes as [Intent, Spec, Plan](how-we-work.md#intent-spec-plan) says.

1.  **M0 Foundations.** Repo, CLAUDE.md pointing at this spec, stack scaffold, CI with lint, tests and an empty boundary validator. Exit: a blank map deployed.

2.  **M1 Time-aware map.** Boundary model and date control with the epochs of the data: 1910, 1994, 1 Mar 2006 and 3 Apr 2009, with the province renames of 1995, 1997 and 2003. Covers [MAP-01](#map-01) to [MAP-06](#map-06), [BND-01](#bnd-01), [BND-02](#bnd-02), [BND-06](#bnd-06), [BND-07](#bnd-07), [NFR-01](#nfr-01), [NFR-08](#nfr-08).

3.  **M2 People and pins.** [PPL-01](#ppl-01), [PPL-02](#ppl-02), [PIN-01](#pin-01) (by clicking the map or typing coordinates) to [PIN-04](#pin-04), [PIN-06](#pin-06), persistence and sign-in ([NFR-03](#nfr-03)), [NFR-09](#nfr-09), [NFR-10](#nfr-10). Exit: create a person, pin them, watch the pin appear and disappear as the date moves. Given a pin, when the map date is inside its earliest to latest dates, then it shows, and otherwise it is hidden; display windows and fuzzy halos stay in [EXP-01](#exp-01) and [EXP-02](#exp-02) (M3). Also:
    - Given the user entered the Tree, when the tech lead [creates a second Account](infrastructure.md#adding-an-account), then all the user's people and pins stay and the user enters none again.
    - Given two Accounts with separate Trees, when the second signs in, then they see none of the first Tree's people or pins, but the same historical maps.
    - Given an unpublished Tree, when a Viewer with no Account reads any of its data, then nothing is returned.
    - Given v1, when the user uses it, then they see only a sign-in: no sign-up, sharing or account screens.

4.  **M3 Jurisdiction and exploring.** [PIN-05](#pin-05), [MAP-07](#map-07), [EXP-01](#exp-01) to [EXP-05](#exp-05), [NFR-04](#nfr-04).

5.  **M4 Pre-Union boundaries.** Research and digitise the polity layer from 1652 to 1910 ([BND-03](#bnd-03) to [BND-05](#bnd-05)), then district layers ([BND-11](#bnd-11)) for the regions of the user's family first. M4 also takes each acceptance check tagged (M4).

6.  **M5 Apartheid-era homelands and richer views.** Homeland layers ([BND-12](#bnd-12)), [MAP-08](#map-08), [MAP-09](#map-09), [EXP-06](#exp-06), [EXP-07](#exp-07), [PIN-07](#pin-07), [PIN-08](#pin-08).

7.  **M6 Hardening.** Remaining Should and Could items, accessibility ([NFR-06](#nfr-06)), offline ([NFR-07](#nfr-07)), and each acceptance check tagged (M6). Last: the daily backup ([NFR-11](#nfr-11)).

## Out of scope and open questions

**Not in v1:** sharing or multiple users, publishing a Tree at a public URL (planned for v2 or later), GEDCOM import (export may come later), DNA data, integrations with FamilySearch or Ancestry, printed charts, and boundaries of units that were never part of the Cape, Natal, a Boer republic or South Africa, other than as context. A unit is in scope while it was part of one of them, such as Basutoland from 1871 to 1884 or Walvis Bay from 1884 to 1994.

**Open questions**

- [ ] Where do town names on the map come from ([BND-08](#bnd-08))? A shared gazetteer serves all Accounts, but Place names belong to one Tree. How does a Place link to a gazetteer town?

- [ ] Which families and regions get district-level boundaries first? This sets the order of M4.

- [ ] How deep below districts: drostdy and magisterial districts only, or also field cornetcies (veldkornetskappe), which many early tax and census rolls are organised by?

- [ ] How to show African kingdoms and chiefdoms, whose borders were fluid and poorly recorded?

- [ ] Homelands at full detail with all exclaves, or simplified shapes?

- [x] Hosted (Vercel plus Postgres) or local-first? Hosted (#13).

- [x] Hide living people's details by default, even in a private app? Yes, from a Viewer who does not own the Tree ([NFR-10](#nfr-10), #1336).
