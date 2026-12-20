# Plan: MS.4: One line for each border, and none on the coast

- **Spec:** #1570
- **Requirement IDs:** [BND-05](../docs/requirements.md#bnd-05), [MAP-04](../docs/requirements.md#map-04), [NFR-01](../docs/requirements.md#nfr-01)
- **Status:** approved

## Approach

**The lines.** A new pure function `borderLines(boundaries, coast)` in `lib/domain/map/borders/borders.mts` makes the border features. It has these phases, each in its own function:

1. `periodsOf`: the sorted distinct `validFrom` and `validTo` values of the Boundary versions. Each two values that follow each other bound one period. The last period ends at null.
2. `edgesOn`: for one period, each edge of each ring of each current version. The key of an edge is its two points, in sorted order. The value is the set of versions that have the edge. `map:prepare` simplifies all layers in one run, so a shared edge has equal points in both versions.
3. `isCoast` (`borders/coast.mts`): an edge is coast if both ends are points of the coastline (D5 rule 1). It is also coast if it has one owner, and its two ends and its middle are each within `COAST_KM` (1.75) of a coastline segment (D5 rule 2). A grid of the coastline segments, with cells of 0.05°, finds the near segments. The distance uses a local flat projection, with x scaled by the cosine of the latitude. A memo keyed by the edge computes rule 2 once for each edge.
4. `chainsOf`: the edges that are not coast, split by style. The style is `low` if each owner has low confidence, else `high` (Behaviour 3). A chain runs through each node with two edges of the same style, and stops at each other node. So two lines end at one point only where three or more border edges meet. A chain with no end is a closed ring. Each chain has a fixed start and direction, so equal chains give equal keys.
5. `mergeAcross`: the periods in order. A chain whose key and style equal those of a chain of the period before extends that feature's `validTo`. Else it starts a new feature (D6).

Each feature is a `LineString` with `kind: 'border'`, `confidence`, `validFrom` and `validTo`.

**The coastline.** `loadCoastline(path)` in `server/boundaries/load.mts` reads `public/map/coastline.geojson`. It skips each feature with a null geometry and returns the coordinate lists of each `LineString` and `MultiLineString`. `appCoast()` in `server/boundaries/app-data.ts` keeps it once for each process, as `appData()` does.

**The file.** `boundaryFile(data, coast)` in `lib/domain/map/features.mts` appends `borderLines(data.boundaries, coast)` to the features of `polityCollection`. The route passes `appCoast()`. `next build` runs the route once (`force-static`), so the work runs once for each build (D2, D4). `polityCollection` and `lookupOf` stay the same: `lookupOf` reads only `boundary` and `label`.

**The map.** `dateFilter` takes the kind `border` too. In `features/map/layers/polities.ts`, `polity-borders` and `polity-borders-low` filter `border` features in place of `boundary` features. The layer ids, paint and order stay, so the borders stay over the texture of MS.3.

**The type.** A new `lib/domain/map/borders/types.ts` holds `BorderFeature` and `Coast` (D7). `lib/domain/map/types.ts` and `lib/domain/boundaries/types.ts` stay the same, so the copied types of the design system stay the same.

## Decisions

#1570 answers D1 to D6. D3 accepts the size of about 1,030 lines.

**D7 · Where the border type goes** · Decides: Tech lead

`design-system.mts` copies each types file that a control reaches into `components/index.d.ts`. `lib/domain/map/types.ts` is one of them.

- **A.** A new `lib/domain/map/borders/types.ts` holds `BorderFeature` and `Coast`. `boundaryFile` returns `PolityFeature | BorderFeature`.
- **B.** Widen the geometry of `PolityFeature` in `lib/domain/map/types.ts` with `LineString`. Cost: a local session runs steps 3 to 5 of Changing the design system, and the PR stays a draft.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                      | Origin     | New / changed | What                                                                         |
| --------------------------------------------------------- | ---------- | ------------- | ---------------------------------------------------------------------------- |
| `lib/domain/map/borders/types.ts`                         | planned    | new           | `BorderFeature`, `Coast`                                                     |
| `lib/domain/map/borders/schemas.mts`                      | additional | new           | `coastFile` and `coast`: the schema that `loadCoastline` parses with         |
| `lib/domain/map/borders/coast.mts`                        | planned    | new           | `COAST_KM`, the point set, the segment grid and `isCoast`                    |
| `lib/domain/map/borders/borders.mts`                      | planned    | new           | `borderLines` and its phases                                                 |
| `lib/domain/map/borders/__tests__/coast.test.ts`          | planned    | new           | Both rules, null geometry skipped, the memo, the edge at 1.75 km             |
| `lib/domain/map/borders/__tests__/borders.test.ts`        | planned    | new           | Shared edge once, outer edge, style, chain ends, rings, merge across periods |
| `lib/domain/map/features.mts`                             | planned    | changed       | `boundaryFile(data, coast)` appends the lines                                |
| `lib/domain/map/__tests__/features.test.ts`               | planned    | changed       | `boundaryFile` takes a coast and holds the lines                             |
| `server/boundaries/load.mts`                              | planned    | changed       | `loadCoastline`                                                              |
| `server/boundaries/__tests__/load.test.ts`                | planned    | changed       | `loadCoastline` reads lines and multi-lines and skips null geometry          |
| `server/boundaries/app-data.ts`                           | planned    | changed       | `appCoast`                                                                   |
| `server/boundaries/__tests__/app-data.test.ts`            | planned    | changed       | `appCoast` reads the file once                                               |
| `app/map/polities.geojson/route.ts`                       | planned    | changed       | Passes `appCoast()`                                                          |
| `app/__tests__/polities-route.test.ts`                    | planned    | changed       | The "holds the features" test compares with `boundaryFile`; the data checks  |
| `features/map/filter.ts`                                  | planned    | changed       | `dateFilter` takes `border`                                                  |
| `features/map/layers/polities.ts`                         | planned    | changed       | Both border layers filter `border`                                           |
| `features/map/__tests__/layers.test.ts`                   | planned    | changed       | The border filters equal `dateFilter(day, 'border', …)`                      |
| `features/map/__tests__/__snapshots__/style.test.ts.snap` | planned    | changed       | The kind of the two border filters                                           |
| `e2e/map-borders.spec.ts`                                 | planned    | new           | Coast, the date change, "Polities" off                                       |
| `e2e/gate.spec.mts`                                       | planned    | changed       | The boundary file holds `border` features                                    |

## Order of work

1. `coast.mts` and its test.
2. `borders.mts` and its test.
3. `loadCoastline`, `appCoast` and their tests.
4. `boundaryFile`, the route and the route test.
5. The filter, the layers and the snapshot.
6. The e2e specs.

## Risks

- **Scale.** The work is about the periods times the current edges. Today it is 6 periods and about 50 ms. If M4 (#292) has about 800 periods and 50 current versions in each, the build takes a few more seconds. The lines then add about 0.45 times the size of the file, as today (252 KB on 554 KB). Not checked: needs a dry run at M4 scale. The `@perf` test of `e2e/date-dock.spec.ts` guards the date change; M4 owns the first load (NFR-02).
- **A style change at a node with two edges.** There, a solid line and a dashed line end at one point with two border edges. Acceptance check 3 then fails on that date. #1570 says that each data check passes on its dry run, so today's data has no such node.
- **Rule 1 on a land border.** A shared edge with both ends on the coastline loses its line. Not checked: needs a dry run.
- **Another tool.** A boundary file with edges that do not match gets two lines on a shared border again.
- **Tiles.** MapLibre starts the dashes again at each tile edge. Not checked: needs Chromium. The PO preview check covers it.

## Proof

| Acceptance check                                                              | Proven by                                                                  |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1910-07-01: each shared edge in one line only                                 | `app/__tests__/polities-route.test.ts`                                     |
| Each first day: no line edge on the coast, each other edge in one line        | `app/__tests__/polities-route.test.ts`                                     |
| Each first day: two line ends at one point need three edges                   | `app/__tests__/polities-route.test.ts`                                     |
| Walvis Bay coast has no line, its land border has one                         | `app/__tests__/polities-route.test.ts`                                     |
| 1910-07-01: no dashes and no dark line on the Cape and Natal coast            | `e2e/map-borders.spec.ts` (no border rendered at coast points); route test |
| 2007-01-01: Free State and Lesotho solid; Free State and Northern Cape dashed | `app/__tests__/polities-route.test.ts`                                     |
| 2010-01-01: each border solid                                                 | `app/__tests__/polities-route.test.ts`                                     |
| 1994-04-26 to 1994-04-27: lines change, no request                            | `e2e/map-borders.spec.ts`; `@perf` test of `e2e/date-dock.spec.ts`         |
| "Polities" off: no border line                                                | `e2e/map-borders.spec.ts`                                                  |
| Production build: the file holds the lines, `HIT`                             | `e2e/gate.spec.mts`                                                        |
| No session: 200                                                               | `e2e/gate.spec.mts` (as now)                                               |
| `@perf` test passes                                                           | `e2e/date-dock.spec.ts`                                                    |
| Even dashes on the Orange Free State and Transvaal border                     | PO preview check                                                           |
| Checks and 100% coverage                                                      | CI                                                                         |

## Out of scope

- Which land borders are dashed, and smoother borders (#1565).
- The fill at Walvis Bay.
- The coast on the boards: MS.2.

## Deviations

- `CoastIndex` is in `borders/types.ts`, not `coast.mts`: lint needs each exported type in the types file.
- `chainsOf` takes the edges of one style, so a node with two edges of one style passes the line through, as Approach step 4 says.
- A Zod schema (`coastFile` in `borders/schemas.mts`) parses the coastline, and `Coast` derives from it ([Schema first](../docs/patterns/domain.md)). `loadCoastline` throws on a file that is not valid. The schema is not in `boundaries/schemas.mts`: a control reaches that file, so the design system copy would change (D7).
- A closed ring starts at the lower end of its lowest-key edge, so a change of winding over a period change keeps one line.
- `boundaryFile` draws border lines from the Polity-level versions only, so a district version draws no line.
