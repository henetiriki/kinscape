# Plan: C1744: Make the boundary validator scale with the Boundary versions

- **Spec:** #1744
- **Requirement IDs:** [BND-07](../../docs/requirements.md#bnd-07)
- **Status:** approved

## Approach

`checkOverlaps` in `scripts/validate-boundaries.mts` visits each pair of the 277 versions. It computes two bounding boxes for each pair that passes the cheap filters. It intersects each pair whose boxes meet, also when an earlier pair had the same two geometries. The change keeps each check and each message. It cuts only repeated work:

1. **Named checks.** Split `validateBoundaries(root)` into two phases: the load, and `validateData(data, loadErrors)`. `validateData` runs an ordered list of named checks. The list keeps today's order, so the errors keep their order. An optional callback gets the time of each check. The scale script (D2) uses the callback as its profile, so a CI run needs no profile file.
2. **One geometry id.** Give each distinct geometry an integer id, from the JSON text of its coordinates. Compute each of these once per id:
   - the bounding box, with the shared `boxOf` of `lib/domain/boundaries/box.mts`;
   - `hasKinks`.
3. **Time index.** Sort the versions by `validFrom`. Sweep them in that order. Keep one active list for each level, and skip the level `area`. Drop each active version whose end is not after the start of the next version. Pair the next version only with the versions that stay active. This gives the same pairs as `overlaps(a, b)`, because a version that ends before it starts is never active.
4. **One intersection per geometry pair.** Cache the area of each geometry-id pair. A second pair of versions with the same two geometries reads the cache. It still adds its area to its Polity pair, so each total stays the same.
5. **Message order.** Today the map of Polity pairs keeps the order of the first pair `(i, j)` in file order. The sweep visits pairs in another order. Record the area of each pair with its `(i, j)`. Sort the areas of each Polity pair by `(i, j)` before the sum, so each total keeps its float value. Sort the messages by the lowest `(i, j)` of each Polity pair.
6. **Cost test.** Spy on `@turf/intersect` with `vi.mock` and `importOriginal`. On a fixed fixture, pin the number of calls. Use three Polities: two that meet, with date slices that share one geometry, and one far away. Today's code makes more calls on the same fixture. The production code gets no counter, so `knip --production` sees no test-only export.
7. **Measure.** If D2 is the recommended option, add `scripts/validate-boundaries-scale.mts`. It loads `data/` and adds copies of the data until the count reaches its argument. Each copy moves east or west by more than the width of the data, so no two copies meet. Each copy adds a suffix to each Polity id in each row. The script prints the time of each check, the total time and the number of errors. The build runs it at 277, 600 and 1,640 versions, and pastes the output in the PR Evidence.

## Decisions

**D1 · Pin counts in the measure** · Decides: Tech lead

"What to change" says to measure "with the Pin counts of the NFRs" (10,000 Pins, `docs/requirements.md` › Scale). On `main`, `validateBoundaries` reads only `polities.json`, `sources.json` and the `boundaries/` files. No check reads a Pin.

- **A.** Measure with the Boundary versions only. Write in the PR that the validator reads no Pin.
- **B.** Also load 10,000 synthetic Pins in the measure. No check reads them, so the times do not change.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · How to make 600 and 1,640 versions** · Decides: Tech lead

`data/` has 277 versions (`server/boundaries/__tests__/app-data.test.ts`). The Chore does not say how to make the larger sets. The 1,640 comes from `.claude/rules/topics/code.md` › Scale; no code enforces it.

- **A.** Commit `scripts/validate-boundaries-scale.mts` and its test, with the npm script `validate:boundaries:scale`. It copies `data/` with moved geometry (Approach step 7). It measures real polygons, and each later M4 Spec can run it again. Cost: one script, one test and about 80 lines.
- **B.** Measure on synthetic box Polities in the cost test only. Cost: no new file. The times leave out the cost of real polygons.
- **C.** Split each shipped version into date slices with the same geometry. Cost: as A. The geometry cache hides the cost of new shapes, so the times are too low.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The bar for "grows less than linearly per added version"** · Decides: Tech lead

The done check does not give a number. Today the load, `hasKinks` and the date checks grow linearly with the versions. Only the pair loop grows with the square.

- **A.** At 1,640 versions, the time per version is at most 1.5 times the time per version at 277. The total then grows about linearly.
- **B.** The total time at 1,640 versions is less than 35 times the time at 277 (5.9², less than the square).
- **C.** The total time at 1,640 versions is less than 5.9 times the time at 277 (less than linear). The fixed start-up time can make this pass or fail by chance.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A spatial grid of the bounding boxes. The time index and the box check of each pair cut enough. A grid adds code that the measure does not need.
- Stop the intersections of a Polity pair after its total passes the tolerance. This helps only data that fails, not the CI run of valid data.

## Files that change

| File                                                  | Origin     | New / changed | What                                                                                       |
| ----------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------------------ |
| `scripts/validate-boundaries.mts`                     | planned    | changed       | Named checks, geometry ids, time index, area cache, message order                          |
| `scripts/__tests__/validate-boundaries.test.ts`       | planned    | changed       | Cost test with the `intersect` spy; order test with two Polity pairs; time callback test   |
| `lib/domain/boundaries/box.mts`                       | additional | new           | The shared `boxOf` and `Box`                                                               |
| `lib/domain/boundaries/polities-at.mts`               | additional | changed       | Import `boxOf`                                                                             |
| `lib/domain/boundaries/__tests__/box.test.ts`         | additional | new           | `boxOf` test                                                                               |
| `scripts/__tests__/boundary-fixture.ts`               | additional | new           | The `box`, `source` and `version` helpers of both test files                               |
| `scripts/validate-boundaries-scale.mts`               | planned    | new           | If D2 is the recommended option: copies of `data/`, times of each check                    |
| `scripts/__tests__/validate-boundaries-scale.test.ts` | planned    | new           | If D2 is the recommended option: the copies move, the ids get a suffix, the count is exact |
| `package.json`                                        | planned    | changed       | If D2 is the recommended option: the script `validate:boundaries:scale`                    |

## Order of work

1. Add the order test with two overlapping Polity pairs. It passes on today's code, so it pins today's order.
2. Add the cost test. Run it, and paste the failing count in the Evidence.
3. Split the load from the checks, and add the named checks.
4. Add the geometry ids, the time index and the area cache. Run the validator tests.
5. If D2 is the recommended option, add the scale script and its test.
6. Run `npm run validate:boundaries` and the scale script at 277, 600 and 1,640 versions. Paste the times.
7. Run the checks of the CI build row in `.claude/rules/topics/tests.md`.

## Risks

- **A new error order.** The sweep visits pairs in a new order. Approach step 5 and the order test keep the order.
- **Copies past 180° longitude.** A copy that moves too far east can wrap. The scale script moves copies to both sides of the data.

## Proof

| Acceptance check                                     | Proven by                                                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Under 10 s on a CI runner with 277 versions          | The step "Validate the boundaries" of the CI job `boundaries` on the PR.                                                       |
| Grows less than linearly per added version           | The scale script output at 277, 600 and 1,640 versions in the PR Evidence, against the bar of D3                               |
| A test pins the cost                                 | `validate-boundaries.test.ts` › the cost test with the `intersect` spy // BND-07                                               |
| The errors do not change; each validator test passes | Each existing test of `validate-boundaries.test.ts` with no edit; the order test; `npm run validate:boundaries` gives no error |
| Do not weaken a check                                | Review: each check of `validateData` keeps its filter and message                                                              |
| `npm test` stays at 100% coverage                    | `npm test`                                                                                                                     |

## Deviations

- `measure` takes a second argument, the data folder, so its test runs on a small fixture. A full-data test takes over 5 s.
- The area cache and the geometry ids cut few calls on the shipped data. The cost stays in `@turf/intersect`.
- Review: `boxOf` and the test fixture each have one home: `lib/domain/boundaries/box.mts` and `scripts/__tests__/boundary-fixture.ts`. The scale script derives its step from the data.
- Big: the total at 277 versions is 9.5 s on this runner, so "under 10 s" holds by a small margin. The tech lead decides whether to cut the intersection cost, for example with a Polity pair that stops after its total passes the tolerance (listed as an alternative above).

## Out of scope

- A time limit in the CI job `boundaries`.
- A change to the overlap tolerance or to a message.
