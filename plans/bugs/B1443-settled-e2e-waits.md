# Plan: B1443: CI e2e shards fail at random, and a Pin saved during the first Pins load does not show

- **Spec:** #1443
- **Requirement IDs:** [PIN-01](../../docs/requirements.md#pin-01), [PIN-02](../../docs/requirements.md#pin-02), [PIN-06](../../docs/requirements.md#pin-06), [EXP-03](../../docs/requirements.md#exp-03), [EXP-04](../../docs/requirements.md#exp-04), [NFR-01](../../docs/requirements.md#nfr-01), [NFR-03](../../docs/requirements.md#nfr-03), [NFR-10](../../docs/requirements.md#nfr-10)
- **Status:** approved

## Approach

A local session builds this Bug (D1). The Bug has three parts.

**1. The Pin save during the first load.** `useWritePin` (`features/pins/query.ts`) writes nothing when the cache has no Pins. Its `invalidateQueries` then joins the in-flight load, because TanStack Query 5.108.6 reuses a fetch while the query has no data (`query.js:353-358`). `cancelRefetch` does not help: it cancels only a query that has data. D3 picks the fix.

- With the recommended option of D3, `useWritePin` first runs `cancelQueries({ exact: true, queryKey: ['pins'] })` when the Pins query has no data and is in flight. Then `invalidateQueries` starts a new load. That load starts after the save returned, so it holds the new Pin.
- With cached Pins, the path stays as it is: write, then reload (PIN-01, PIN-02). The `predicate` that excludes the edit fields stays (NFR-10).

**2. The settled marker.** A new client component `QuerySettled` (`app/QuerySettled.tsx`) renders `<span data-e2e-settled hidden />`. It renders only if all of these are true:

- `process.env.NEXT_PUBLIC_E2E === '1'`. Next inlines the value at build time, so a production build has no marker (check 2).
- The component has mounted. The server HTML thus has no marker, and the marker cannot show before hydration.
- `useIsFetching()` is 0.

`QueryProvider` renders it after `{children}`. React runs the effects of the children first, so each `useQuery` of a mounted component starts its fetch before the mount effect of `QuerySettled` runs (check 3).

**3. The settled helper.** A new `e2e/settled.ts` exports `settled(page)`. It does these steps (D2, option A):

0. Await two animation frames (see **Deviations**).
1. Wait until `[data-e2e-settled]` is attached.
   1a. Wait until the DOM has no `template[id^="B:"]` and no `[hidden][id^="S:"]`: React has revealed each streamed Suspense boundary (see **Deviations**).
2. Await `document.fonts.ready`.
3. If `window.kinscapeMap` exists, poll `loaded()` each 100 ms. This loop moves from `openScreen` (`e2e/design-open.ts`).

Each of the nine `waitForLoadState('networkidle')` calls becomes `await settled(page)`. `openScreen` drops its own waits and calls the helper. An ESLint `no-restricted-syntax` selector in the `e2e/**` block of `eslint.config.mjs` rejects `waitForLoadState('networkidle')`. Its message names `settled` in `e2e/settled.ts` (check 4).

The helpers of `e2e/map-points.ts` that read or pick Pins call `settled` first: `shownTypes`, `shownHalos`, `pinPoint` and `emptyPoint`. `pickPin` reads Pins through `shownTypes`. `pinsAt` in `e2e/pin-edit.spec.ts` does the same (check 5).

**4. The `pins.spec.ts:444` trace (check 8).** The session reads the trace of artifact `16606255422` first. It writes the cause under `## Deviations`. If the cause is the load race, the build fixes it here. If not, the build files a new Bug with the cause.

## Decisions

**D3 · How a Pin that the Viewer saves during the first Pins load gets into the Pins** · Decides: Tech lead

Acceptance check 1 says that the Pin shows after the load ends, with no reload. It does not say how. The Must-not-break line of NFR-01 says that the Pins load once for the page. A save with cached Pins already loads them again.

- **A.** `useWritePin` cancels the in-flight first load, then starts a new load. The new load holds the saved Pin from the server. Cost: a second `/data/pins` request for a save during the first load; the browser drops the first response.
- **B.** `useWritePin` waits for the in-flight first load. Then it puts the saved Pin in the result with `withMapPin`. Cost: no extra request; `useWritePin` gets a second path that awaits the fetch.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- `invalidateQueries` with `cancelRefetch: true`: TanStack skips the cancel while the query has no data (`query.js:355`).
- A marker that counts the requests of the page: the queries already know which loads are in flight, and the map has `loaded()`.

## Files that change

| File                                                     | New / changed | What                                                                                                                                                               |
| -------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `features/pins/query.ts`                                 | changed       | `useWritePin`: the fix of D3; the comments of `usePins` and `useWritePin`                                                                                          |
| `features/pins/__tests__/query.test.tsx`                 | changed       | New test: a write during a held first load shows the Pin after the load ends (PIN-01). The existing `useWritePin` tests stay as they are                           |
| `app/QuerySettled.tsx`                                   | new           | The settled marker                                                                                                                                                 |
| `app/QueryProvider.tsx`                                  | changed       | Renders `QuerySettled` after `{children}`                                                                                                                          |
| `app/__tests__/QuerySettled.test.tsx`                    | new           | No marker without `NEXT_PUBLIC_E2E=1`; no marker while a query is in flight; the marker when the last query ends (`vi.stubEnv`, as `MapView.test.tsx` does)        |
| `e2e/settled.ts`                                         | new           | `settled(page)`                                                                                                                                                    |
| `e2e/settled.spec.ts`                                    | new           | `settled` waits while a streamed Suspense boundary is pending                                                                                                      |
| `e2e/design-open.ts`                                     | changed       | `openScreen` calls `settled`                                                                                                                                       |
| `e2e/design.spec.ts`                                     | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/fixture-people.spec.ts`                             | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/fixture-pin-form.spec.ts`                           | changed       | `settled` in place of both `networkidle` calls                                                                                                                     |
| `e2e/fixture-search.spec.ts`                             | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/navigation.spec.ts`                                 | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/sideways.ts`                                        | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/smoke.spec.ts`                                      | changed       | `settled` in place of `networkidle`                                                                                                                                |
| `e2e/map-points.ts`                                      | changed       | `shownTypes`, `shownHalos`, `pinPoint` and `emptyPoint` call `settled` first                                                                                       |
| `e2e/pin-edit.spec.ts`                                   | changed       | `pinsAt` calls `settled` first. New test of check 1: `page.route` holds the first `/data/pins` until the save returns                                              |
| `eslint.config.mjs`                                      | changed       | The `networkidle` selector in the `e2e/**` block                                                                                                                   |
| `scripts/__tests__/page-env-rules-config.test.ts`        | changed       | The rule flags `waitForLoadState('networkidle')` in an `e2e/` file and names `settled`; it allows `waitForLoadState()` with no argument (`navigation.spec.ts:143`) |
| `.claude/rules/topics/tests.md`                          | changed       | _Test quality_ line of check 7. A hand-back path: the local session builds it                                                                                      |
| `features/map/components/PlaceMarker.tsx`                | changed       | A mouse move outside the Place also folds the fan (check 8)                                                                                                        |
| `features/map/components/__tests__/PlaceMarker.test.tsx` | changed       | Two tests: a move outside folds the fan with no leave event; a move over it, or a touch move elsewhere, does not                                                   |

## Order of work

1. Read the `pins.spec.ts:444` trace before 2026-12-19, 07:48 UTC. Write its cause under `## Deviations` (check 8).
2. Run the new `query.test.tsx` test, and see it fail on the missing Pin. Fix `useWritePin`.
3. Write the `QuerySettled` test, see it fail, then add the marker and `QueryProvider` line.
4. Add the lint test and the selector.
5. Add `e2e/settled.ts`. Replace the nine calls and the `openScreen` wait. Add `settled` to the helpers of check 5.
6. Add the e2e test of check 1 to `pin-edit.spec.ts`.
7. Write a temporary spec that throttles the CPU 12× over CDP and runs `fixture-pin-form.spec.ts:36`. Run it 5 times on `main`, then 5 times on the branch, in `scripts/ci-container.sh e2e`. Paste both results in the PR Evidence. Do not commit the spec (check 6).
8. Add the line to `tests.md` (check 7). Run `npm run words`.
9. If step 1 found a cause other than the load race, file the new Bug.

## Risks

- **A Suspense boundary that hydrates late.** `app/people/(list)/loading.tsx` streams its segment. A component in a later boundary can start its query after the marker shows. The marker then shows too early on that route. `fixture-people.spec.ts` and `sideways.ts` read widths on `/people` routes after `settled`; a late query changes no width that they read. If a test fails on this, the build makes the helper wait for the Suspense placeholders (step 1a).
- **A held request and the helper.** The check 1 test holds `/data/pins`, so it cannot call `emptyPoint` before the release: `settled` would wait for the held load. The test picks its point with `johannesburg`, which reads no Pin, at a year of its own.
- **A client move.** The marker of the last page stays through a client-side move until a new query starts. Each `settled` call follows a `page.goto` or `page.reload`, or a helper of check 5 that reads drawn Pins.

## Proof

| Acceptance check                                       | Proven by                                                                                                                              |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Saved Pin shows after a held first load             | New test in `pin-edit.spec.ts`; new test in `features/pins/__tests__/query.test.tsx`                                                   |
| 2. No marker without `NEXT_PUBLIC_E2E=1`               | `app/__tests__/QuerySettled.test.tsx`                                                                                                  |
| 3. Marker follows the queries; helper order            | `app/__tests__/QuerySettled.test.tsx`; each e2e spec that calls `settled`                                                              |
| 4. Lint fails on `networkidle`                         | `scripts/__tests__/page-env-rules-config.test.ts`; `git grep -n networkidle -- e2e` prints nothing                                     |
| 5. Helpers await `settled`                             | Review of `e2e/map-points.ts` and `pinsAt`; the `pin-edit`, `pins` and `map-click` specs                                               |
| 6. 12× CPU throttle: fails on main, passes with fix    | PR Evidence of Order of work step 7                                                                                                    |
| 7. `tests.md` line                                     | Review; `npm run words`                                                                                                                |
| 8. `pins.spec.ts:444` cause named                      | `## Deviations` line; the new Bug if the cause is not the load race                                                                    |
| PIN-01, PIN-02: write at once when cached, then reload | Existing `useWritePin` tests in `query.test.tsx`                                                                                       |
| PIN-06: count markers and fans                         | `pins.spec.ts`                                                                                                                         |
| EXP-03: the map loads the Persons once                 | `fixture-pin-form.spec.ts:36`, now after `settled`                                                                                     |
| NFR-01: Pins load once; redraw times                   | `query.test.tsx` "loads the Pins once for the life of the page"; the `@perf` project                                                   |
| NFR-03: Tree data in memory only                       | `query.test.tsx` "leaves no Pin in local storage or session storage"                                                                   |
| NFR-10: no refetch of open edit fields                 | `query.test.tsx` "does not ask again for the fields of the open edit panel"                                                            |
| #1442 (EXP-04): search disabled until the Pins load    | `fixture-search.spec.ts`, now after `settled`                                                                                          |
| `design` and gallery checks                            | `npm run design:check` through `openScreen`. The gallery opens static files with no `openScreen`; `npm run design:gallery` stays green |

## Out of scope

- `pickMarker` in `pins.spec.ts` reads count markers, not Pins of `map-points.ts`. It changes only if step 1 finds the load race.

## Deviations

- The check 1 test picks its empty point on a second page, not with `johannesburg`: a count marker covers Johannesburg in 1930, so no Pin symbol shows there. `route.fetch()` holds the response, not the request: a held request reaches the server after the save, and the server answer then holds the new Pin.
- The marker uses `useSyncExternalStore` for "has hydrated" in place of a mount effect: `react-hooks/set-state-in-effect` rejects the effect.
- `eslint.config.mjs` also lists `QuerySettled.test.tsx` in the raw-markup block: the hidden marker has no Testing Library query.
- Check 8: the `pins.spec.ts:444` failure is not the load race. Each request of the page ended 3.1 s after the navigation, and the pointer left the fan 4.3 s after it. The fan stayed open for 10 s. A test that leaves at once after the fan opens passed 24 of 24, at CPU 1×, 6× and 12×. The cause is not confirmed.
- Big: the tech lead chose to fix `pins.spec.ts:444` here, not in a new Bug. `PlaceMarker` also folds the fan on a mouse move outside the Place. This guards a lost `pointerleave`, the likely cause: the fan replaces the count button as it opens. No test shows that cause.
- `settled` first awaits two animation frames. A review thread found that a click can leave the old marker in place. A query that the click started then begins before the helper reads the marker. This covers the `fixture-pin-form.spec.ts:51` call.
- `settled` also waits for the Suspense placeholders (step 1a), not for `document.readyState`. The CI `design` job failed on `people-list-phone`: the screenshot showed the `loading.tsx` fallback. React reveals the streamed list some time after the shell, and the marker showed first. The `load` event had already fired, so `readyState` would not wait. The font loads were done at the screenshot. The failure did not occur locally, with the old or the new helper. `e2e/settled.spec.ts` proves the wait on a synthetic page.
- Check 6: the 12× CPU throttle on `fixture-pin-form.spec.ts:36`, 5 runs each. `main` failed 5 of 5 (`Received length: 0`). The branch passed 5 of 5.
