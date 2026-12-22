# Plan: B1621: A map click right after a data change can throw and do nothing

- **Spec:** #1621
- **Requirement IDs:** [PIN-01](../../docs/requirements.md#pin-01), [PIN-02](../../docs/requirements.md#pin-02), [PIN-05](../../docs/requirements.md#pin-05)
- **Status:** approved

## Approach

`onMapClick` in `features/map/components/MapView.tsx` calls `queryRenderedFeatures` in the click listener. MapLibre throws `feature index out of bounds` from `VectorTileLayer.feature` when a tile's feature index is older than its data. The throw leaves the listener, so neither `onOpenPin` nor `onEmptyClick` runs. A CI e2e run reached this case (#1613), so the [unlikely-cases rule](../../.claude/rules/topics/scope.md#unlikely-cases) does not stop the fix.

`e2e/map-points.ts` › `shownProperty` already handles the same throw: it reads again on the next frame. The fix does the same in the app, with the recommended option of D1:

1. `pickAt(created, point, layers)` holds the query phase. With no layers it returns `undefined`. It returns the first feature, or `undefined` for none. It catches only an error whose text holds `feature index out of bounds`, and returns `STALE` for it. It throws each other error again.
2. The click listener holds the open phase. On `STALE` it calls `requestAnimationFrame` and asks again. Each new ask reads `latest.current.select` and gets the point from `created.project(lngLat)`, so a move of the map between frames keeps the clicked place.
3. A feature calls `onOpenPin`. `undefined` calls `onEmptyClick` with the `lngLat` of the click.
4. After `PICK_FRAMES` (10) asks that each return `STALE`, the listener drops the click. It opens nothing and throws nothing.
5. The listener counts the clicks. A click that waits asks no more after a newer click.

`STALE` and `PICK_FRAMES` are module constants in `MapView.tsx`. A comment names the MapLibre error and the e2e helper that reads again for the same reason.

## Decisions

**D1 · What a click does while the feature index is stale** · Decides: Tech lead

The Bug says the click opens "the Pin or the point under it". It does not say how long the click waits for a good index, or what it does if the index stays stale. No related issue holds a value for it.

- **A.** Ask again on each next frame, up to 10 frames (about 170 ms at 60 Hz). Then drop the click. Cost: one small loop and three unit tests.
- **B.** Wait for the next `idle` event, then ask once more. Then drop the click. The wait has no upper limit: a long tile load, or a Map date that plays, can delay the popup for seconds. Cost: as A, plus a listener to remove on unmount.
- **C.** Treat a stale index as a click on empty map at once. A Pin under the click then opens the click popup in place of the Pin popup. Cost: the least code.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- **Share the error check with `e2e/map-points.ts`.** The e2e check runs inside `page.waitForFunction`, which Playwright sends to the browser as text. It cannot import a helper, so each file keeps its own check.
- **Catch every error of `queryRenderedFeatures`.** This hides a real fault, such as a layer id that the style lacks.

## Files that change

| File                                                 | Origin     | New / changed | What                                                                  |
| ---------------------------------------------------- | ---------- | ------------- | --------------------------------------------------------------------- |
| `features/map/components/MapView.tsx`                | planned    | changed       | `pickAt` and the frame loop of `onMapClick`, as the Approach says     |
| `features/map/components/__tests__/MapView.test.tsx` | planned    | changed       | New tests of a stale index. The existing click tests stay as they are |
| `app/@map/MapWithPins.tsx`                           | additional | changed       | `useSaveToast`: a toast removes only itself                           |
| `app/@map/__tests__/MapWithPins.test.tsx`            | additional | changed       | Two new tests of the toast. The `part` helper moves up a level        |

## Deviations

- Big: the PR also fixes the "Pin saved." toast (PIN-05). The timer of one toast could remove the next one, which failed an e2e test of this PR. The tech lead chose to fix it here.
- A newer click drops an older click that still waits. The tech lead chose to build this unlikely case.

## Order of work

1. Add a test to the click tests of `MapView.test.tsx` (`// PIN-02`). The `queryRenderedFeatures` mock throws `new Error('feature index out of bounds')` once, then gives `{ properties: { id: 'p1' } }`. `vi.useFakeTimers({ toFake: ['requestAnimationFrame'] })` runs the frame on demand. Expect no callback before the frame and `onOpenPin('p1')` after it. Expect the second query at the point that `project` gives.
2. Run the test file. See the test fail on the thrown error. Paste the line in Evidence.
3. Add `pickAt` and the frame loop to `MapView.tsx`. Run the test file.
4. Add four more tests:
   - The mock throws once, then gives `[]`. After the frame, `onEmptyClick` gets the `lngLat` of the click (`// PIN-01`).
   - The mock throws on each call. After 10 frames, no callback runs and no frame waits.
   - The mock throws another error. The listener throws that error.
   - A newer click comes while an older click waits. After the frame, only the newer click opens.
5. Run the checks of the CI build row in [tests.md](../../.claude/rules/topics/tests.md#checks-per-run).

## Risks

- **Unlikely case: the map goes before the frame.** The failure: the map unmounts between the click and the next frame, and the frame asks a removed map. The query then throws a `TypeError`, which `pickAt` throws again. The likelihood is low: `MapShell` keeps one map for the whole session, and the window is one frame. The fix costs a frame id and a `cancelAnimationFrame` in the cleanup of `useCreateMap`.
- **The index stays stale for more than 10 frames.** The click then does nothing, as it does now, but with no error. D1 B is the option if a user reports it.

## Proof

| Acceptance check                                          | Proven by                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| The click does not throw on `feature index out of bounds` | New tests in `MapView.test.tsx`                                    |
| The click opens the Pin under it after the throw          | New test in `MapView.test.tsx` (`onOpenPin('p1')` after a frame)   |
| The click opens the point under it after the throw        | New test in `MapView.test.tsx`: the mock throws, then gives `[]`   |
| Another error still throws                                | New test in `MapView.test.tsx`                                     |
| A newer click drops an older click that waits             | New test in `MapView.test.tsx`                                     |
| A toast removes only itself (PIN-05)                      | Two new tests in `MapWithPins.test.tsx`                            |
| The existing clicks still work                            | The existing click tests of `MapView.test.tsx`, `e2e/pins.spec.ts` |
