# Plan: MS.5: Close Pins group

- **Spec:** #1571
- **Requirement IDs:** [EXP-08](../docs/requirements.md#exp-08), [PIN-06](../docs/requirements.md#pin-06), [MAP-04](../docs/requirements.md#map-04), [EXP-03](../docs/requirements.md#exp-03), [NFR-01](../docs/requirements.md#nfr-01), [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

The plan follows the recommended option of D11 to D13.

1. **Geometry.** A new `lib/domain/map/close.mts` holds the pure parts:
   - `worldPoint`: a position in px of the zoom-0 world (512px wide), with `mercatorY` of `zoom.mts`. A zoom `z` scales it by `2 ** z`.
   - `closeGroups(points, zoom)`: the groups of Behaviour 1, with seed groups (D12). A grid of 40px cells finds the near points, so no loop is pairwise. The pass runs again on the group middles until no two are closer than 40px. A middle is the mean of the Pin points (D11).
   - `splitZoom(points, zoom)`: the first zoom, in steps of 0.05, at which `closeGroups` gives two groups or more. With none, it gives `MAX_ZOOM` (D3, D4).
   - `CLOSE_PX = 40` (D1).
2. **Closest zoom.** `MAX_ZOOM` moves from `MapView.tsx` to `lib/domain/map/view.mts`, with the zoom tolerance.
3. **Pins.** `pinGroups(places, day, zoom)` in `shared-places.mts` replaces `aloneParts` and `sharedPlaces`. For the Pins that show on `day`, it gives:
   - the key of each single Place;
   - each group, with its Pins in time order and its middle;
   - `zoomTo` on each group that can split below the closest zoom.

   A group of one Place, or one at the closest zoom, has no `zoomTo`, so it fans out (Behaviour 5).

4. **Pins layer.** The `pins` source holds each kept Pin once, with its shown days and its Place key. Each filter of the layer adds "the Place is single" (D13), so a Pin in a group has no symbol, ring or dashed ring (Behaviour 3). The layer keeps the result of `pinGroups` for the last day and zoom. The filters, the markers and the halos then share one grouping.
5. **Halos.** `halosLayer` becomes `halosLayer(single)`. `single(day, zoom)` is the Place filter of the Pins layer. `MapWithPins.tsx` passes it.
6. **Layer type.** `Layer.filters` and `Layer.markers` also take the zoom. `markers` also takes `onZoom(position, zoom, keyboard)`.
7. **Map.** `MapView` keeps the zoom in state. It sets it on `load` and on `zoomend`, so a pan changes no group (Behaviour 8, D7). `onZoom` uses the ease of `centreOn`, with no animation under reduced motion. After a keyboard press, it focuses the map canvas (D8). The marker key is the first Place key of the group, so a date change keeps the marker element.
8. **Markers.** `PlaceMarker` takes `onZoom`. With it, hover shows only the hover look (D5), and a press calls `onZoom`. A `click` with `detail` 0 is a keyboard press. `CountMarker` takes `zoom`, and its name is then "{count} Pins, zoom in" (D6). The ocean group stays apart (Behaviour 10).
9. **Design text.** `design/topics/components.md` says when a Count marker zooms in and when it fans out. The CountMarker card gets the state "CountMarker · zoom in".

## Components

| Part               | Component                                  |
| ------------------ | ------------------------------------------ |
| Group marker       | `CountMarker` (`features/map/components/`) |
| Fan of a group     | `PinFan` (`features/map/components/`)      |
| Group with its fan | `PlaceMarker` (`features/map/components/`) |
| Ocean group        | `OceanGroup` (`features/map/components/`)  |

## Decisions

**D11 · The middle of a group** · Decides: PO

D2 puts the marker "in the middle of its Pins". The Spec does not say which middle. The middle also decides which groups join (Behaviour 1).

- **A.** The mean of the Pin points. Each Pin counts once. Cost: the marker sits near the Place with the most Pins, not at the centre of the group.
- **B.** The centre of the box around the Pins. Cost: one Pin at the edge moves the marker as far as a Place of 20 Pins does.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D12 · How a group forms** · Decides: PO

Behaviour 1 does not say whether a chain of close Pins forms one group. `scripts/seed-ci.mts` puts its Places on a grid, 0.45° apart from south to north. At the first view, that is about 30px.

- **A.** Seed groups, as the clusters of MapLibre form. Each free Place takes in the free Places closer than 40px to it. Then the groups that are closer than 40px join. Cost: two Places 39px apart can start in different groups, until the second pass joins them.
- **B.** Chains. A Pin closer than 40px to any Pin of a group joins it. Cost: at the first view, each column of the seed grid becomes one marker, from the south coast to the north border.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D13 · How the map hides a Pin in a group** · Decides: Tech lead

- **A.** The source holds each Pin once. The filters keep only the Pins of single Places, with a list of Place keys (500 or fewer). Cost: the filter of each Pins layer grows with the number of Places.
- **B.** The app gives the `pins` source new data with the single Pins on each date change and zoom end. Cost: MapLibre parses the data again on each step of the slider.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- MapLibre clusters: D9 rejects them.
- A token for the 40px: rejected. `lib/domain` may not import `design`, and no drawing uses the value.

## Files that change

| File                                                     | Origin     | New / changed | What                                                                  |
| -------------------------------------------------------- | ---------- | ------------- | --------------------------------------------------------------------- |
| `lib/domain/map/close.mts`                               | planned    | new           | `worldPoint`, `closeGroups`, `splitZoom`, `CLOSE_PX`                  |
| `lib/domain/map/__tests__/close.test.ts`                 | planned    | new           | 39px and 40px, joins, middle, split zoom, closest zoom                |
| `lib/domain/map/view.mts`                                | planned    | changed       | `MAX_ZOOM` and the zoom tolerance                                     |
| `lib/domain/pins/shared-places.mts`                      | planned    | changed       | `pinGroups` replaces `aloneParts` and `sharedPlaces`                  |
| `lib/domain/pins/types.ts`                               | planned    | changed       | `PinGroup` replaces `SharedPlace` and `AlonePart`                     |
| `lib/domain/pins/__tests__/shared-places.test.ts`        | planned    | changed       | Tests of `pinGroups` replace those of `aloneParts` and `sharedPlaces` |
| `features/map/types.ts`                                  | planned    | changed       | Zoom in `filters` and `markers`; `onZoom`                             |
| `features/map/layers/pins.ts`                            | planned    | changed       | Source, single-Place filter, group markers, `single`                  |
| `features/map/layers/halos.ts`                           | planned    | changed       | `halosLayer(single)`                                                  |
| `features/map/components/MapView.tsx`                    | planned    | changed       | Zoom state, `onZoom`, focus                                           |
| `features/map/components/PlaceMarker.tsx`                | planned    | changed       | `onZoom`: no hover fan, press zooms                                   |
| `features/map/components/CountMarker.tsx`                | planned    | changed       | `zoom` and its name                                                   |
| `app/@map/MapWithPins.tsx`                               | planned    | changed       | `halosLayer(single)`                                                  |
| `lib/design/states.mts`                                  | planned    | changed       | "CountMarker · zoom in"                                               |
| `design/topics/components.md`                            | planned    | changed       | Count marker and Fan of Pins texts                                    |
| `features/map/__tests__/layers.test.ts`                  | planned    | changed       | New source and filters, groups, `halosLayer(single)`                  |
| `features/map/__tests__/style.test.ts`                   | planned    | changed       | `halosLayer(single)`                                                  |
| `features/map/components/__tests__/MapView.test.tsx`     | planned    | changed       | Zoom state, `onZoom`, reduced motion, focus; the list of events       |
| `features/map/components/__tests__/MapShell.test.tsx`    | planned    | changed       | `halosLayer(single)`                                                  |
| `features/map/components/__tests__/PlaceMarker.test.tsx` | planned    | changed       | No hover fan with `onZoom`; tap                                       |
| `features/map/components/__tests__/CountMarker.test.tsx` | planned    | changed       | The zoom-in name                                                      |
| `app/@map/__tests__/MapWithPins.test.tsx`                | planned    | changed       | The `halosLayer` mock and the `markers` call                          |
| `e2e/fixture-pin-groups.spec.ts`                         | planned    | new           | Acceptance checks on routed synthetic Pins                            |
| `e2e/map-points.ts`                                      | planned    | changed       | `pickPin` zooms in until a single Pin shows                           |
| `e2e/pins.spec.ts`                                       | planned    | changed       | Count marker tests, `@perf` tests                                     |
| `e2e/pin-steps.ts`                                       | additional | changed       | `startAt` removes the seeded Pins                                     |
| `e2e/map-click.spec.ts`                                  | additional | changed       | `start` removes the seeded Pins                                       |
| `e2e/pin-edit.spec.ts`                                   | additional | changed       | One point moves clear of the Person panel                             |
| `lib/design/__tests__/react-18-cases.tsx`                | additional | changed       | Case "CountMarker · zoom in" for the new state in `states.mts`        |
| `e2e/fixture-filters.spec.ts`                            | additional | changed       | Its Pins now group at the first view                                  |

The design system steps also change `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION` and the CountMarker card image.

## Order of work

1. `close.mts` and its tests, test first.
2. `pinGroups`, the types and their tests.
3. The Layer type, the Pins and halos layers, and their tests.
4. `MapView`, `PlaceMarker`, `CountMarker` and their tests.
5. The e2e specs. Run `npm run e2e:seeded` on `pins.spec.ts`.
6. `components.md` and `states.mts`.
7. Steps 2 to 6 of [Changing the design system](../design/CANVAS.md#changing-the-design-system). Only a local session runs steps 3 to 5. A CI build asks in the PR and leaves it a draft.

## Risks

- NFR-01: each date step now groups up to 10,000 Pins on about 500 Places. The grid keeps it linear. The `@perf` tests and the laptop `map-date-redraw` time prove it.
- `splitZoom` checks only the Pins of the group. At the new zoom, the global grouping can join one of them with a Pin outside the group.
- Most seeded Pins group at the first view. Not checked: needs a dry run, for which e2e tests of `pickPin` fail. `e2e/fixture-inferred-pin.spec.ts` also calls `pickPin`.
- No dev screen mounts the live Pins layer, so no design screen changes.
- `components.md` is in `DESIGN_FILES`, so the PR gets `hand-back`.
- Unlikely case: a group of hundreds of Pins at one Place gives a large fan. #863 sets no limit. A limit needs a board.

## Proof

| Acceptance check                                   | Proven by                                                  |
| -------------------------------------------------- | ---------------------------------------------------------- |
| 39px gives a marker of 2; 40px gives two Pins      | `close.test.ts`; `fixture-pin-groups.spec.ts`              |
| No two markers closer than 40px; the counts add up | `close.test.ts`; `pins.spec.ts` at three zooms and dates   |
| A press zooms until both Pins show                 | `fixture-pin-groups.spec.ts`                               |
| Reduced motion                                     | `MapView.test.tsx`; `fixture-pin-groups.spec.ts`           |
| Three Pins, two very close                         | `close.test.ts`; `fixture-pin-groups.spec.ts`              |
| Closest zoom, then fan                             | `fixture-pin-groups.spec.ts`                               |
| One Place fans at the first view                   | `PlaceMarker.test.tsx`; `fixture-pin-groups.spec.ts`       |
| No fan on hover of a zoom-in group                 | `PlaceMarker.test.tsx`; `fixture-pin-groups.spec.ts`       |
| "3 Pins, zoom in" and "3 Pins"                     | `CountMarker.test.tsx`; `fixture-pin-groups.spec.ts`       |
| Map date changes the count                         | `layers.test.ts`; `fixture-pin-groups.spec.ts`             |
| A surname filter                                   | `layers.test.ts`; `fixture-pin-groups.spec.ts`             |
| A zoom changes the groups once                     | `MapView.test.tsx`                                         |
| Open Pin in a group                                | `layers.test.ts`; `fixture-pin-groups.spec.ts`             |
| Ocean group stays apart                            | `layers.test.ts`                                           |
| Enter zooms and focuses the map                    | `MapView.test.tsx`; `fixture-pin-groups.spec.ts`           |
| A tap on a phone                                   | `fixture-pin-groups.spec.ts` with touch                    |
| 10,000 Pins redraw, one request                    | `@perf` tests of `pins.spec.ts`; the laptop time in the PR |
| `design:check`, design system steps, sha256        | CI `design` job; the local session                         |
| Checks pass, coverage 100%                         | CI                                                         |

## Out of scope

- The ocean list: GEO.11 (#1516).
- A zoom closer than `MAX_ZOOM` 10.
- Place labels (EXP-09).

## Deviations

- Big: the new state breaks `react-18-cases.tsx`, so the build adds a case. It needs the `tests: accepted` label.
- Big: a saved Pin near a seeded Pin joins its group. `startAt` of `pin-steps.ts` and `start` of `map-click.spec.ts` remove the seeded Pins. One point of `pin-edit.spec.ts` then needs to move clear of the Person panel. This needs the `tests: accepted` label.
- `PinGroup.zoomTo` is a function, not a number. Only a press calls `splitZoom`, so a date step does less work.
- `pickPin` zooms in only if the first view has no free single Pin. The `@perf` tests stay at the first view, where the groups make the most work.
- `lib/domain/map/types.ts` gains the types `CloseGroup` and `ClosePoint` of `close.mts`. `lib/domain/map/zoom.mts` exports `WORLD_PX`.
- A local session built the design system steps 2 to 5. The session used the `claude-artifacts` tools in place of the `Artifact` tool. No board shows the change, so step 7 did not run.
