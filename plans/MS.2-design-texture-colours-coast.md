# Plan: MS.2: Design for the land texture, the Union colours and the coast

- **Spec:** #1568
- **Requirement IDs:** [MAP-02](../docs/requirements.md#map-02), [BND-01](../docs/requirements.md#bnd-01), [BND-05](../docs/requirements.md#bnd-05), [EXP-08](../docs/requirements.md#exp-08)
- **Status:** approved

## Approach

The work has two parts. A CI build does part 1 (steps 1 and 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system)). A local session that the tech lead starts does part 2, because only a local session edits `design/canvas/` and deletes generated files.

**Part 1: tokens, samples, text and tests (CI build).**

1. **Polity colours.** In `design/kinscape.tokens.json`, set the four `map.polity` hex values and `components` of Behaviour 1. Each other Polity keeps its value (D1).
2. **Texture token.** Delete the `map.hillshade` group. Add `map.texture.opacity`, a `number` with the value 0.3. It gets no `$description`: `lib/design/notes.mts` asks a note only for a `map` colour.
3. Run `npm run tokens`. Only `design/tokens.generated.ts` changes. `app/tokens.css` writes only the `MAP_SHARED` entries of `lib/design/css.mts`, and none of these is one.
4. **Samples.** Delete the `terrain` row from the Basemap group of `LAYER_GROUPS` (`lib/design/samples.mts`). Its readers follow with no edit: `app/screens/map-frame.tsx`, `MapNoPlaceScreen.tsx`, `lib/design/states.mts` and `react-18-cases.tsx`.
5. **Design text.**
   - `design/topics/map.md`, line 32: "one `fill-pattern` hatch, a hillshade layer" becomes "a `fill-pattern` hatch, a `fill-pattern` texture on the land".
   - The "Hillshade" row becomes "Land texture | `map.texture.opacity`; a `fill-pattern` on the land, under the borders".
   - The "Polity border" row becomes "`map.border`; dashed when confidence is low; no line on the coast".
   - `design/topics/feedback.md`: delete the "Terrain failed" row.
6. **Tests.**
   - `Alert.test.tsx` takes the text "You are offline.", the text of the `Banner · offline` card in `lib/design/states.mts`.
   - `notes.test.ts`: the `hillshade` fixture group becomes `hatch`, with `colour` and `opacity`. The note paths follow. The count of 20 stays.
   - `system.test.ts` expects `map-polity-natal` to be `#dcd3bd`.
   - `style.test.ts` checks the four colours of Behaviour 1 in the `polity-fills` match. Its snapshot file updates four lines.
   - `design.test.ts` checks that `map.texture.opacity` is 0.3 and that `map.hillshade` is gone.
7. Run `npm run design-system` (step 2). Push. Leave the PR a draft, and ask the tech lead for part 2.

**Part 2: boards, deletions and the design system (local session).**

1. **`Map.dc.html`.**
   - Delete the `terrain` layer state and its "Terrain" row.
   - Delete the `offline` variant, its `v.offline` flag and its `Banner`.
   - The texture group shows when the map is not loading.
   - Rename the filter id `hillshade` to `texture`, and the `d.terrain` key to `d.texture`. The acceptance grep then finds no hillshade layer.
   - **Coast:** the first path of the dark border group traces the Cape outline with its coast. Split it into two paths with no coast: `M714 312 … L924 594 L955 635` and `M234 488 L283 495 … L420 474`. The thin `#7E9A98` coastline stays.
2. **`Map-phone-states.dc.html`.**
   - Delete the "Terrain" row.
   - Delete the `offline` variant and its banner.
   - The texture group shows when the map is not loading. Rename its key `terrain` to `texture`.
3. **`Map-add-pin`, `Map-credits-narrow` and `Map-pin-count`:** delete the "Terrain" row. The boards that import them follow with no edit.
4. **`Map-style` and `Map-style-phone`:** change the rows of Behaviour 6:
   - `polity-fill`: key properties `fill-color match polity_id → tint`.
   - `hillshade` becomes `land-texture`, type `fill`, source "Coastline polygon (land only)". Its key properties are `fill-pattern "land-texture" · fill-opacity map.texture.opacity (0.3)`. It covers MAP-02. Its swatch shows the land colour under the `texture` filter at 0.3. It keeps its place after `polity-contested`.
   - `polity-line`: source "Border lines · onDate · a Polity on it has high confidence · none on the coast".
   - `polity-line-approx`: source "Border lines · onDate · each Polity on it has low confidence · none on the coast".
   - `pin-cluster`: type `HTML marker`. The source is "Pins of the Map date closer than 40px · no MapLibre cluster", and the key properties are "count marker · count of the group".
5. **Deletions** ([who deletes a generated file](../design/CANVAS.md#who-deletes-a-generated-file)).
   - Delete `Map-offline.dc.html` and `Map-phone-offline.dc.html`, and their two entries and two page names in `canvas.json`.
   - Delete their entries in `design/canvas/export.json`.
   - Delete `design/source/map-offline.html`, `map-offline-phone.html` and their two JPGs.
   - Delete the two Screens rows of `design/DESIGN.md` and the two `NO_ENTRY` names in `screens.test.ts`.
   - The counts in `design.test.ts` and `design-export.test.ts` go from 142 to 140.
6. Run steps 3 to 5, then step 7. Then run the workflow Design: Render snapshots once.

## Alternatives considered

- Keep the filter id `hillshade` in `Map.dc.html`. Rejected: the acceptance grep finds it, and the filter now draws the texture.
- Add `texture.opacity` to `MAP_SHARED`, so that a board reads `var(--map-texture-opacity)`. Rejected: only the MapLibre layer of MS.3 reads it, and the boards write the hatch opacity as a value too.

## Files that change

| File                                                      | Origin  | New / changed | What                                                       |
| --------------------------------------------------------- | ------- | ------------- | ---------------------------------------------------------- |
| `design/kinscape.tokens.json`                             | planned | changed       | Four polity colours; `map.texture.opacity`; no `hillshade` |
| `design/tokens.generated.ts`                              | planned | changed       | `npm run tokens`                                           |
| `lib/design/samples.mts`                                  | planned | changed       | No `terrain` row                                           |
| `design/topics/map.md`                                    | planned | changed       | Texture sentence and row; coast in "Polity border"         |
| `design/topics/feedback.md`                               | planned | changed       | No "Terrain failed" row                                    |
| `design/DESIGN.md`                                        | planned | changed       | No Screens rows of the two offline boards                  |
| `app/components/feedback/__tests__/Alert.test.tsx`        | planned | changed       | Sample text "You are offline."                             |
| `lib/design/__tests__/notes.test.ts`                      | planned | changed       | `hatch` fixture in place of `hillshade`                    |
| `lib/design/__tests__/system.test.ts`                     | planned | changed       | New Natal colour                                           |
| `features/map/__tests__/style.test.ts`                    | planned | changed       | Four colours of Behaviour 1 // BND-01                      |
| `features/map/__tests__/__snapshots__/style.test.ts.snap` | planned | changed       | Four colour lines                                          |
| `lib/design/__tests__/design.test.ts`                     | planned | changed       | Texture token check; 140 snapshots                         |
| `scripts/__tests__/design-export.test.ts`                 | planned | changed       | 140 snapshots                                              |
| `lib/design/__tests__/screens.test.ts`                    | planned | changed       | No offline names in `NO_ENTRY`                             |
| `design/canvas/project/Map.dc.html`                       | planned | changed       | Part 2, item 1                                             |
| `design/canvas/project/Map-phone-states.dc.html`          | planned | changed       | Part 2, item 2                                             |
| `design/canvas/project/Map-add-pin.dc.html`               | planned | changed       | No "Terrain" row                                           |
| `design/canvas/project/Map-credits-narrow.dc.html`        | planned | changed       | No "Terrain" row                                           |
| `design/canvas/project/Map-pin-count.dc.html`             | planned | changed       | No "Terrain" row                                           |
| `design/canvas/project/Map-style.dc.html`                 | planned | changed       | Rows of Behaviour 6                                        |
| `design/canvas/project/Map-style-phone.dc.html`           | planned | changed       | Rows of Behaviour 6                                        |
| `design/canvas/project/Map-offline.dc.html`               | planned | deleted       | Board goes                                                 |
| `design/canvas/project/Map-phone-offline.dc.html`         | planned | deleted       | Board goes                                                 |
| `design/canvas/project/canvas.json`                       | planned | changed       | No entries of the two boards                               |
| `design/canvas/export.json`                               | planned | changed       | No `map-offline` and `map-offline-phone`                   |

The design system steps and the workflow also write `design/canvas/project/ds/`, `design/canvas/VERSION`, `design/source/`, `design/*.jpg` and `design/cards/`.

## Order of work

1. Part 1, items 1 to 6 (step 1). Run the affected tests, then the checks of the CI build.
2. Run `npm run design-system` (step 2). Push. The CI build asks the tech lead in the PR and leaves it a draft.
3. The local session does part 2, items 1 to 5, as step 7.1. It runs `npm run design:export` (step 7.2).
4. The local session runs steps 3 to 5, then steps 7.3 to 7.5.
5. The local session runs the workflow Design: Render snapshots once.

## Risks

- From item 1 to item 5, `design:check` fails: the dev screens lose the "Terrain" row before the snapshots do. The PR stays a draft until the workflow renders.
- The phone boards draw the texture at 0.28. The token holds the 0.3 of `Map.dc.html`. The Constraint keeps the other phone boards as they are (MS.3 flags it).
- The MS.3 script reads the filter of `Map.dc.html`. It must use the new id `texture`.
- Until MS.4 merges, the app draws a border line on the coast, and the boards do not.
- The new Natal colour equals `default` and `kwazulu-natal`. The new Cape colour equals `western-cape`, and the new Transvaal colour equals `north-west`. Each pair has different dates, so two of them never touch on one date.
- The `Panel` card shows two Basemap rows. The workflow renders its card image.

## Proof

| Acceptance check                                     | Proven by                                                                         |
| ---------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1910-07-01: the four colours of Behaviour 1          | `style.test.ts` checks the four colours in `polity-fills` // BND-01               |
| 1994-04-27: each province keeps its colour           | The diff of `style.test.ts.snap` changes only the four lines                      |
| `map.texture.opacity` and no `map.hillshade`         | `design.test.ts`                                                                  |
| No "Terrain didn't load", "Terrain" row or hillshade | `git grep -n -i -E "terrain\|hillshade" -- ":!plans"` finds nothing // MAP-02     |
| Offline boards and records gone; counts two lower    | `design.test.ts` and `design-export.test.ts` expect 140; `screens.test.ts` passes |
| `map-desktop.jpg`: no dark line on the coast         | Tech lead review of the rendered JPG // BND-05                                    |
| `map-style.jpg` and `map-style-phone.jpg`            | Tech lead review of the rendered JPGs // EXP-08                                   |
| `npm run design:check` passes                        | The CI `design` job after the workflow                                            |
| Steps 2 to 7 ran                                     | The PR body lists each step and its commit                                        |
| Same sha256 under `ds/kinscape/`                     | The report of steps 4.6 and 5.2                                                   |
| `npm test`, `typecheck`, `lint`; 100% coverage       | The commands                                                                      |

## Out of scope

- The texture in the app: MS.3 (#1569). The borders and the coast in the app: MS.4 (#1570). Close Pins and the count marker text: MS.5 (#1571).
- The texture of the sign-in boards.

## Deviations

- For the word budget, the "Land texture" row of `design/topics/map.md` does not repeat "a `fill-pattern` on the land".
- For the word budget, the SDF icon sentence of `map.md` does not say "in `--pin`".
- For the word budget, the NFR-08 sentence of _Attributions_ in `map.md` is shorter.
- The Layers and Filters sheet of `Map-phone-states` fits its content, as the app's `Sheet` does.
- `system.test.ts` also lowers the note count from 248 to 245.
- The `git grep` of _Proof_ also finds the test in `design.test.ts` that proves `map.hillshade` is gone.
- The `land-texture` swatch of the two Map style boards holds an inline SVG with the `texture` filter.
