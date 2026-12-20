# Plan: MS.3: Paper texture on the land

- **Spec:** #1569
- **Requirement IDs:** [MAP-02](../docs/requirements.md#map-02), [NFR-01](../docs/requirements.md#nfr-01), [NFR-02](../docs/requirements.md#nfr-02)
- **Status:** approved

## Approach

The texture is a basemap layer, not a `Layer`. The Layers panel shows only the rows of `Layer`, so it gets no row, and "Polities" off does not hide it.

1. **Layer.** `features/map/style.ts` adds `land-texture` to `BASEMAP`, after `land` and before `rivers`:
   - `type: 'fill'`, `source: 'land'`;
   - `fill-pattern: 'land-texture'`;
   - `fill-opacity: map.texture.opacity`.

   `polityLayer` puts `polity-fills` before `land-texture`, not before `rivers`. The order is then `land`, `polity-fills`, `land-texture`, `rivers`. The ids match the `Map-style` board.

2. **Image.** `style.ts` exports `BASEMAP_IMAGES`: the image id `land-texture` and the URL `/map/land-texture.png`. The resolver of `MapView` reads it. For an id in `BASEMAP_IMAGES`, the resolver calls `loadImage` once for each map. It then calls `addImage` with `pixelRatio: 1`, so one tile pixel is one CSS pixel at each zoom and on each screen. The resolver keeps the one promise, so a later missing-image call or a date change sends no new request. A failed load adds nothing, shows no message and sends no second request.
3. **Tile script.** `scripts/map-texture.mts` (`npm run map:texture`) writes `public/map/land-texture.png`. Each phase is one function:
   1. `textureFilter` reads the `<filter id="texture">` attributes from `design/canvas/project/Map.dc.html`.
   2. `tileSvg` builds an SVG that is 1536 × 1536 px. The viewBox scale is that of the desktop board: 1600 user units on 1440 px. In it:
      1. `feTurbulence` has `stitchTiles="stitch"` on a 512 px subregion.
      2. `feTile` repeats that subregion 3 × 3.
      3. `feDiffuseLighting` lights the result.

      The lighting then has no edge in the centre tile.

   3. The main block (v8 ignore) renders the SVG in Chromium with `launch` from `scripts/design-shots.mts`. It takes a screenshot of the centre 512 × 512 px.
   4. `toAlphaTile` makes each pixel black, with the alpha `255 − L` for its grey value `L`. A black pixel with that alpha, at `map.texture.opacity`, gives the result of the board's `multiply` at the same opacity. The PNG is grey and alpha (pngjs `colorType: 4`), so the grey channel compresses to almost nothing.

4. **Pinned image.** `scripts/ci-container.sh` accepts `map:texture` and runs it on `linux/amd64` in the pinned Playwright image (D3).

## Decisions

**D3 · Who makes the tile file** · Decides: Tech lead

Behaviour 5 makes the tile in the pinned Playwright image. Only `scripts/ci-container.sh` runs that image on a branch, and it needs Docker. A CI build has no Docker.

- **A.** The CI build writes the script and all other rows, and adds the `hand-back` label. The tech lead runs `scripts/ci-container.sh map:texture` in a local session and commits the PNG. Cost: the PR waits for a local session, and the tile tests fail until the PNG is on the branch.
- **B.** The CI build runs `npm run map:texture` on the runner, with the Chromium of `@playwright/test` 1.66.0. The image has the same version. Cost: Behaviour 5 changes, and a later run in the image can give other bytes.
- **C.** `design-agent-shots.yml` gets a step that runs the script in the image and commits the PNG. Cost: a workflow edit is a hand-back path, and each run of the workflow runs the script.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A `sprite` in the style. Rejected: a sprite also needs a JSON file, and a failed sprite fires the map's `error` event.
- `addImage` in an effect after the map starts. Rejected: a tile that MapLibre lays out before the image arrives draws no texture. The resolver runs before the layout.
- Read the filter from `design/source/map-desktop.html`. Rejected: Behaviour 5 names `Map.dc.html`.

## Files that change

| File                                                      | Origin     | New / changed | What                                                                                |
| --------------------------------------------------------- | ---------- | ------------- | ----------------------------------------------------------------------------------- |
| `features/map/style.ts`                                   | planned    | changed       | `land-texture` layer; `BASEMAP_IMAGES`                                              |
| `features/map/layers/polities.ts`                         | planned    | changed       | `polity-fills` before `land-texture`                                                |
| `features/map/components/MapView.tsx`                     | planned    | changed       | The resolver loads a basemap image once                                             |
| `features/map/__tests__/style.test.ts`                    | planned    | changed       | Layer order lists get `land-texture`; the texture stays visible with "Polities" off |
| `features/map/__tests__/__snapshots__/style.test.ts.snap` | planned    | changed       | The new layer                                                                       |
| `features/map/components/__tests__/MapView.test.tsx`      | planned    | changed       | The fake gets `loadImage`; one load, `pixelRatio: 1`, a failed load adds nothing    |
| `scripts/map-texture.mts`                                 | planned    | new           | The tile script                                                                     |
| `scripts/__tests__/map-texture.test.ts`                   | planned    | new           | Filter parse, SVG, alpha; size and seams of the committed PNG                       |
| `public/map/land-texture.png`                             | planned    | new           | The tile, 512 × 512 px (D3)                                                         |
| `package.json`                                            | planned    | changed       | `map:texture` script                                                                |
| `scripts/ci-container.sh`                                 | planned    | changed       | Accepts `map:texture`; usage text                                                   |
| `scripts/__tests__/ci-container.test.ts`                  | planned    | changed       | `map:texture` runs on `linux/amd64`                                                 |
| `e2e/map-texture.spec.ts`                                 | planned    | new           | Land and sea, "Polities" off, panel rows, failed load, no request on a date change  |
| `docs/infrastructure.md`                                  | planned    | changed       | The launcher runs `map:texture`                                                     |
| `docs/architecture.md`                                    | planned    | changed       | _Where_ row of basemap files names `npm run map:texture`                            |
| `scripts/types.ts`                                        | additional | changed       | `TextureFilter`: lint needs each exported type here                                 |
| `e2e/pins.spec.ts`                                        | additional | changed       | "Add a pin here" picks a seeded Person, not the first match for "a"                 |

## Order of work

1. `scripts/map-texture.mts`, its npm script and its launcher row, with tests.
2. If D3 is the recommended option, the tech lead runs `scripts/ci-container.sh map:texture` in a local session and commits the PNG.
3. `style.ts`, `polities.ts` and `MapView.tsx`, with unit tests.
4. `e2e/map-texture.spec.ts`.
5. Docs rows.

## Risks

- `stitchTiles` rounds the frequency to whole periods on the tile. With 512 px at the board scale, 0.011 gives 6.26 periods, so 6. The grain is then about 4% larger than on the board. The PO preview check judges it.
- With `pixelRatio: 1`, a screen with a ratio of 2 enlarges the tile, and the grain is softer than on `map-desktop.jpg`. A 1024 px tile breaks the 512 px limit of `fill-pattern` and the 150 KB limit.
- If the PNG is over 150 KB, the build stops and asks the tech lead. It does not shrink the tile.

## Proof

| Acceptance check                                    | Proven by                                                                                            |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Land has the texture, the sea has none (1910-07-01) | `e2e/map-texture.spec.ts`: `queryRenderedFeatures` on `land-texture` at a land point and a sea point |
| Texture after `polity-fills`, before `rivers`       | `style.test.ts`: layer order                                                                         |
| "Polities" off leaves the texture                   | `style.test.ts`; `e2e/map-texture.spec.ts`                                                           |
| No Layers panel row                                 | `e2e/map-texture.spec.ts`: the panel rows                                                            |
| Tile edges meet                                     | `map-texture.test.ts`: each edge step is at most the largest step inside the tile                    |
| At most 150 KB                                      | `map-texture.test.ts`: file size                                                                     |
| Failed request: land, borders, Pins, no message     | `e2e/map-texture.spec.ts` (route abort); `MapView.test.tsx`                                          |
| No new request on a date change; `@perf` passes     | `e2e/map-texture.spec.ts`; the `@perf` tests of `date-dock.spec.ts` and `pins.spec.ts`               |
| PO preview comparison                               | Preview check by the PO                                                                              |
| Checks pass, 100% coverage                          | CI                                                                                                   |

## Deviations

- `docs/architecture.md` is at its word budget, so the row names `map:texture` with no `npm run`, and one "also" is gone from the knip line.
- `tileSvg` starts the noise square at 0,0, because Chromium does not join stitched noise elsewhere. A new test in `map-texture.test.ts` finds a line along the tile edges.
- Big: `e2e/pins.spec.ts` changes, to repair a test that also fails on `main`. It picked a Person that another test made, whose Pin with no Place could take the Place of the new Pin.
