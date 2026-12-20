# Plan: RD.2: Public boundary file

- **Spec:** #1576
- **Requirement IDs:** [NFR-03](../docs/requirements.md#nfr-03), [NFR-08](../docs/requirements.md#nfr-08), [BND-06](../docs/requirements.md#bnd-06), [BND-07](../docs/requirements.md#bnd-07), [NFR-01](../docs/requirements.md#nfr-01)
- **Status:** approved

## Approach

**The file.** A new route handler, `app/map/polities.geojson/route.ts`, exports `dynamic = 'force-static'` and a `GET` with no session check. `GET` returns `Response.json(boundaryFile(appData()))`. `next build` runs it once and keeps the body. `loadAppData` throws on invalid data, so the build stops (Behaviour 1). The app has no `cacheComponents`, so `force-static` applies (`node_modules/next/dist/docs/app/getting-started/route-handlers.md` › Caching). `app/data/polities/route.ts` goes.

**The content.** Two pure functions, each with one home:

- `citedSources(data)` in `lib/domain/boundaries/model.mts`: the rows of `data.sources` that a Boundary version cites, in the order of D1.
- `boundaryFile(data)` in `lib/domain/map/features.mts`: `{ ...polityCollection(data), sources: citedSources(data) }`. Its type `BoundaryFile` goes in `lib/domain/map/types.ts`.

`sourceRow` keeps each key that `data/sources.json` has today, so a row in the file equals its row in the JSON.

**The gate.** `/map/polities.geojson` joins `PUBLIC_PATHS`. `gateBreaks` then checks that the `proxy.ts` matcher skips it, which it does (`.geojson`). The route moves its `JSON_EXEMPT` key. The route is outside `/data/`, so `referenceUrls` in `scripts/safety.mts` exempts nothing. `namesTreeUrl` drops it: each `/data/` string outside the query layer is then a break.

**The map.** `features/map/layers/polities.ts` names `/map/polities.geojson`.

**Licence check.** `scripts/validate-boundaries.mts` gets a `LICENCES` list (`Public domain`, `CC0-1.0`, `CC BY-IGO`) and `checkLicences`. For each row of `citedSources(data)` off the list, it gives one error: `Source "<id>": licence "<licence>" is not on the list in scripts/validate-boundaries.mts`. A source that no Boundary version cites (`photon`, `public-sans`) is not checked.

**Browser copy and robots.** These need no code:

- The `/:path*` rule in `next.config.ts` already sends `X-Robots-Tag: noindex`.
- `app/robots.ts` already disallows `/`.
- On Vercel, a prerendered route gets `public, max-age=0, must-revalidate` and an ETag, so the browser asks each time (Behaviour 6). The preview check proves it.

## Decisions

**D1 · The order of the `sources` list** · Decides: Tech lead

Behaviour 2 and the fourth Acceptance check name the rows, not their order. The check lists the ids by id; `data/sources.json` has another order.

- **A.** The order of `data/sources.json`. The test compares the ids sorted. Cost: none.
- **B.** Sorted by id. Cost: one sort, and the file then lists the sources in a different order from the Sources dialog.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The content type of the file** · Decides: Tech lead

Behaviour 1 names a `.geojson` address but no content type. `Response.json` sends `application/json`, as `/data/polities` does now.

- **A.** `application/geo+json`, the type of RFC 7946. Cost: one header in the route. Not checked: that Vercel compresses this type.
- **B.** `application/json`. Cost: none. A client that reads the type sees plain JSON.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- **A `Cache-Control` rule in `next.config.ts` for Behaviour 6:** rejected. Vercel already sends the header that Behaviour 6 asks for. A wrong rule can stop the CDN copy.
- **Keep `referenceUrls`:** rejected. It then exempts no URL that it can see.
- **`sources` in `polityCollection`:** rejected. `lookupOf`, `useChain` and the tests read `polityCollection`, and the check compares the features with it.

## Files that change

| File                                                         | Origin     | New / changed | What                                                                                                                                                                                         |
| ------------------------------------------------------------ | ---------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/map/polities.geojson/route.ts`                          | planned    | new           | Static `GET` of `boundaryFile`; D2 header if A                                                                                                                                               |
| `app/data/polities/route.ts`                                 | planned    | deleted       | The old route goes                                                                                                                                                                           |
| `app/__tests__/polities-route.test.ts`                       | planned    | changed       | Imports the new route; drops the session mock and the 401 test; adds features equal `polityCollection`, the five source ids, each row equal to its raw JSON row, `dynamic` is `force-static` |
| `lib/domain/boundaries/model.mts`                            | planned    | changed       | `citedSources`                                                                                                                                                                               |
| `lib/domain/boundaries/__tests__/model.test.ts`              | planned    | changed       | `citedSources`: cited rows only, the order of D1, an unknown id drops                                                                                                                        |
| `lib/domain/map/features.mts`, ~~`lib/domain/map/types.ts`~~ | planned    | changed       | `boundaryFile`, ~~`BoundaryFile`~~                                                                                                                                                           |
| `lib/domain/boundaries/__tests__/source.ts`                  | additional | new           | The `Source` fixture of `model.test.ts` and `features.test.ts`                                                                                                                               |
| `lib/domain/map/__tests__/features.test.ts`                  | planned    | changed       | `boundaryFile`: features of `polityCollection` plus `sources`                                                                                                                                |
| `scripts/validate-boundaries.mts`                            | planned    | changed       | `LICENCES`, `checkLicences`                                                                                                                                                                  |
| `scripts/__tests__/validate-boundaries.test.ts`              | planned    | changed       | Fixture licence `CC0` becomes `CC0-1.0`; `ODbL 1.0` fails with the source and licence; each listed licence passes; an uncited source is not checked                                          |
| `scripts/safety.mts`                                         | planned    | changed       | `PUBLIC_PATHS`, `JSON_EXEMPT` key, `referenceUrls` goes                                                                                                                                      |
| `scripts/__tests__/gate.test.ts`                             | planned    | changed       | The repo routes hold `/map/polities.geojson`, not `/data/polities`                                                                                                                           |
| `scripts/__tests__/json-routes.test.ts`                      | planned    | changed       | The listed fixture route is `app/map/polities.geojson/route.ts`                                                                                                                              |
| `scripts/__tests__/tree-urls.test.ts`                        | planned    | changed       | A map source with `/data/polities` is now a break                                                                                                                                            |
| `features/map/layers/polities.ts`                            | planned    | changed       | Source URL                                                                                                                                                                                   |
| `features/map/__tests__/style.test.ts`, its `.snap`          | planned    | changed       | Source URL                                                                                                                                                                                   |
| `features/map/components/useChain.tsx`                       | planned    | changed       | Comment: the source holds `boundaryFile`                                                                                                                                                     |
| `e2e/gate.spec.mts`                                          | planned    | changed       | Signed out: 200, features, source ids, `x-nextjs-cache: HIT`, `x-robots-tag: noindex`                                                                                                        |
| `e2e/smoke.spec.ts`                                          | planned    | changed       | Reads the new file; signed-in `/data/polities` is 404                                                                                                                                        |
| `e2e/date-dock.spec.ts`, `e2e/map-click.spec.ts`             | planned    | changed       | Request filter and `page.route` pattern name the new file                                                                                                                                    |
| `docs/patterns/data.md`                                      | planned    | changed       | Row and `paths:` name the new route and `LICENCES`                                                                                                                                           |
| `docs/architecture.md`                                       | planned    | changed       | Data patterns path list                                                                                                                                                                      |

These readers of `/data/polities` stay: `__tests__/proxy.test.ts`, `e2e/sign-out.spec.ts` and lines 56, 70 and 184 of `gate.test.ts` use it as a sample `/data/` path. `layers-config.test.ts` and `scoping.test.ts` use the old file name as a fixture. Each stays true.

## Order of work

1. `citedSources` and `boundaryFile`, test first.
2. The licence check, test first.
3. The new route and its test; delete the old route.
4. `safety.mts` and its tests.
5. The map source URL, the style test and the e2e specs.
6. Docs.
7. The checks of the [CI build row](../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- **MapLibre and `sources`.** Not checked: that MapLibre ignores a top-level `sources` member. `date-dock.spec.ts` and `map-click.spec.ts` draw from the file and prove it.
- **`x-nextjs-cache`.** `next start` sets `HIT` for a prerendered route (`node_modules/next/dist/build/templates/app-route.js:336`). Locally, a reused `next dev` server sends none, so the check runs on a build.
- **Size.** The Spec estimates about 560 lines, under the cap of 660 in `scripts/pr-checks.mts`. The test file keeps its name, so git counts no rename.

## Proof

| Acceptance check                                  | Proven by                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| No session: 200 and the features                  | `e2e/gate.spec.mts` (route loop and new test)                       |
| No session: Tree data route is 401 or sign-in     | `e2e/gate.spec.mts` route loop                                      |
| Features equal `polityCollection`                 | `polities-route.test.ts`                                            |
| The five source ids; each row equals its JSON row | `polities-route.test.ts`; `e2e/gate.spec.mts`                       |
| `x-nextjs-cache` is `HIT`                         | `e2e/gate.spec.mts` on the production build                         |
| `X-Robots-Tag: noindex`                           | `e2e/gate.spec.mts`                                                 |
| Signed in, `/data/polities` is 404                | `e2e/smoke.spec.ts`                                                 |
| `ODbL 1.0` fails and names the source and licence | `validate-boundaries.test.ts`                                       |
| `main` data passes                                | `validate-boundaries.test.ts` › "passes the shipped data files"; CI |
| No boundary request on a Map date change          | `e2e/date-dock.spec.ts`                                             |
| Failed load: popup with no rows and no bar        | `e2e/map-click.spec.ts`                                             |
| Second load is 304 or from a cache                | Tech lead, on the preview                                           |
| Design snapshots do not change                    | `npm run design:check`                                              |

## Out of scope

- Map tiles and the load time with M4 data: M4 (#292).
- The basemap files in `public/map/`, the credits line and the Sources dialog.
- Vercel Authentication on production.

## Deviations

- `e2e/gate.spec.mts`: the noindex test uses `/data/pins` for its 401 row, because `/data/polities` no longer exists.
- `BoundaryFile` is not a named type. `boundaryFile` writes its return type in place, because the design system copies each type of `lib/domain/map/types.ts` into `index.d.ts`.
- `lib/domain/boundaries/__tests__/source.ts` is a new helper with the `Source` fixture of two tests.
