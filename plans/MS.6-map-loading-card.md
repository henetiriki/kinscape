# Plan: MS.6: Loading card on the first load

- **Spec:** #1579
- **Requirement IDs:** [NFR-02](../docs/requirements.md#nfr-02), [NFR-01](../docs/requirements.md#nfr-01), [NFR-05](../docs/requirements.md#nfr-05), [MAP-01](../docs/requirements.md#map-01)
- **Status:** approved

## Approach

The plan follows the recommended option of D5 to D8.

1. **Load steps.** `MapView` gets `onLoad(state)`. The state is `{ done, total }`, then `'ready'` once.
   - `total` is the number of style sources whose `data` is a URL, plus the number of `BASEMAP_IMAGES`. On `main` that is 5: land, coast, rivers, boundaries and the texture (D1).
   - A source is done on its first `sourcedata` event with `isSourceLoaded`, or on its first `error` event. The texture is done when its `loadImage` promise settles.
   - `'ready'` comes on the first `idle` after each source is done. The labels then show with their glyphs (Behaviour 4, NFR-02).
   - `MapView` names no layer. It counts each URL source.
2. **Card.** A new hook `useFirstLoad` in `features/map/components/useFirstLoad.ts` holds the state of the first load. A timer of `motionMs['loading-delay']` (D5) starts at the mount. When it fires, the card shows if the map is not ready. The card goes on `'ready'` or on a failed boundary file. After the first load the hook never shows the card again. A Map date change, a layer switch, a filter and a return from People show none (Behaviour 9). The `@map` slot stays mounted, so the hook keeps its state.
3. **Percent.** The bar is `done / total × 100`. The count only rises, so the bar never moves back (Behaviour 3).
4. **Notice.** A new `LoadingNotice` in `features/map/components/LoadingNotice.tsx` draws `NoticeCard` with `progress`, `phone`, the title and the line (Behaviour 10). It exports the two texts. `noticeOf` in `MapShell` gives the card first, so no other notice shows (Behaviour 6). Each file draws when it arrives (D6).
5. **Failed boundaries.** `useChain` already reads the failure of the `polities` source. `MapShell` shows a `Toast` with `tone='error'`, the text "The borders did not load." and "Try again" (D3). It shows only when the `toast` prop gives none (D8). The hook `useErrorToast` draws it, and `MapWithPins` shares it.
6. **Try again.** `MapHandle` gets `reload(id)`. It calls `setData` with the URL of the source again. `useChain` gets `retry`: it sets the state to `'loading'` and adds one to an attempt count. The count is in `lookupSource`, so `useLookup` reads the new data after the source loads again (D7). The toast goes at the click. No card shows on a retry (Behaviour 9).
7. **Pins row.** `MapWithPins` gives the "Pins" row the description "Loading…" while the Pins query has no data and no error (Behaviour 7). After a failed load, the row keeps `pinsLayer`'s count.
8. **Token.** A new `motion.loading-delay` of 500ms in `design/kinscape.tokens.json`, with its `$description` (D5). `npm run tokens` writes `app/tokens.css` and `design/tokens.generated.ts`.
9. **Boards.** A local session sets the line of the card on `Map.dc.html` and `Map-phone-states.dc.html` to the D4 text.

## Components

| Part         | Component                                  |
| ------------ | ------------------------------------------ |
| Loading card | `NoticeCard` (`app/components/feedback/`)  |
| Bar          | `ProgressBar` (`app/components/feedback/`) |
| Error toast  | `Toast` (`app/components/feedback/`)       |

## Decisions

**D5 · Where the 500 ms delay lives** · Decides: Tech lead

`lib/design/sizes.mts` fails a number literal in the delay of a `setTimeout`. It passes `0` and a `motionMs` read times a number. No `motion` token is 500 ms.

- **A.** A new token `motion.loading-delay` of 500ms. Cost: the tokens file is a design system input. The Spec gets the two done checks and the Constraint sentence of [Changing the design system](../design/CANVAS.md#changing-the-design-system). A local session runs steps 3 to 5.
- **B.** `motionMs.read * 0.125`. Cost: a change of the toast read time also changes the card delay, with no error.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D6 · The map under the card** · Decides: PO

The boards hide the land, the rivers and the texture while the card shows. On `main`, MapLibre draws each file when it arrives.

- **A.** Each file draws when it arrives, as now. Cost: the map under the card differs from the boards.
- **B.** The map stays empty until it is ready. Cost: about 25 more lines, and the land shows later.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D7 · The popup and the search after "Try again"** · Decides: PO

After a failed boundary file, the click popup has no rows, and the search finds no Polity (#1576: "the popup has no rows and no loading bar"). Behaviour 8 does not say whether "Try again" brings them back.

- **A.** They come back when the file loads. Cost: about 15 lines.
- **B.** They stay empty until a page reload. Cost: the map shows borders that the popup does not name.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D8 · Two toasts at once** · Decides: PO

The map shows one toast at a time. On `main`, a save toast, then a search toast, then a failed-load toast show.

- **A.** The borders toast shows only when no other toast shows. Cost: a failed Pins load hides the borders toast until the user dismisses it.
- **B.** The borders toast wins over each failed-load toast, but not over a save or a search toast. Cost: `MapWithPins` must know of the boundary failure, about 15 more lines.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                       | Origin     | New / changed | What                                                              |
| ---------------------------------------------------------- | ---------- | ------------- | ----------------------------------------------------------------- |
| `features/map/components/MapView.tsx`                      | planned    | changed       | `onLoad` steps and ready; `reload` on the handle                  |
| `features/map/types.ts`                                    | planned    | changed       | `MapHandle.reload`, the load state type                           |
| `features/map/components/useFirstLoad.ts`                  | planned    | new           | Delay, percent and end of the first load                          |
| `features/map/components/LoadingNotice.tsx`                | planned    | new           | The card and its two texts                                        |
| `features/map/components/MapShell.tsx`                     | planned    | changed       | Card first in `noticeOf`, borders toast, "Try again"              |
| `features/map/components/useChain.tsx`                     | planned    | changed       | `retry` and the attempt count                                     |
| `app/@map/MapWithPins.tsx`                                 | planned    | changed       | "Loading…" in the "Pins" row                                      |
| `design/kinscape.tokens.json`                              | planned    | changed       | `motion.loading-delay` (D5)                                       |
| `app/tokens.css`, `design/tokens.generated.ts`             | planned    | changed       | `npm run tokens`                                                  |
| `design/canvas/project/Map.dc.html`                        | planned    | changed       | Card line (D4), local session                                     |
| `design/canvas/project/Map-phone-states.dc.html`           | planned    | changed       | Card line (D4), local session                                     |
| `design/canvas/VERSION`                                    | planned    | changed       | Line 2 after the publish, local session                           |
| `features/map/components/__tests__/MapView.test.tsx`       | planned    | changed       | Steps, ready, a failed source, `reload`                           |
| `features/map/components/__tests__/useFirstLoad.test.tsx`  | planned    | new           | Delay, percent, end, first load only                              |
| `features/map/components/__tests__/LoadingNotice.test.tsx` | planned    | new           | Texts; the two boards hold the same texts                         |
| `features/map/components/__tests__/MapShell.test.tsx`      | planned    | changed       | `onLoad` and `reload` mocks; card, toast, retry                   |
| `features/map/style.ts`                                    | planned    | changed       | `loadParts`: the files that the first load counts; `imagesOf`     |
| `features/map/components/useErrorToast.tsx`                | additional | new           | The shared "Try again" error toast                                |
| `features/map/index.ts`                                    | additional | changed       | Exports `useErrorToast`                                           |
| `e2e/pin-form.spec.ts`                                     | additional | changed       | Comment: the "Loading…" caption                                   |
| `features/map/__tests__/style.test.ts`                     | additional | changed       | `imagesOf`                                                        |
| `e2e/widths.spec.ts`                                       | additional | changed       | `test.slow()` for the size loop                                   |
| `e2e/map-points.ts`, `e2e/pins.spec.ts`                    | additional | changed       | `pickPin` retries after its zoom                                  |
| `lib/design/__tests__/design.test.ts`                      | additional | changed       | Component count 108 to 110, with `useErrorToast.tsx`              |
| `features/map/components/__tests__/useChain.test.tsx`      | planned    | changed       | `retry` reads the new data                                        |
| `app/@map/__tests__/MapWithPins.test.tsx`                  | planned    | changed       | "Loading…", then "0 of 0 shown on this date"; mocks the hook      |
| `e2e/map-loading.spec.ts`                                  | planned    | new           | Held, failed and fast loads; desktop and phone                    |
| `design/topics/foundations.md`                             | additional | changed       | `loading-delay` in the Motion table (design system input)         |
| `design/topics/tokens.md`                                  | additional | changed       | `useFirstLoad.ts` reads a token file                              |
| `lib/design/__tests__/system.test.ts`                      | additional | changed       | Token count 245 to 246; `motion-loading-delay` in the motion list |

The design system steps also edit `design/canvas/project/ds/`, `design/canvas/project/canvas.json` and `design/canvas/VERSION`. The workflow renders `design/source/map-loading*.html` and their JPGs.

## Order of work

1. CI build: the code rows, the tests, the token and `npm run tokens`. Run step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system) (`npm run design-system`).
2. The CI build adds `hand-back` and leaves the PR a draft ([design-system rule](../.claude/rules/topics/scope.md#design-system)).
3. A local session that the tech lead starts runs steps 3 to 5.
4. The same session edits the two boards and runs steps 7.2 to 7.5. Then it runs the workflow Design: Render snapshots once.

## Risks

- On software WebGL in CI, a first load can pass 500 ms. The card then shows in other e2e tests until the borders show. A test that clicks the top of the map while it holds the boundary file can hit the card. An example is "the rows show the loading bar until the Polities load" in `e2e/map-click.spec.ts`. If one fails, the build adds an `additional` row.
- Not checked: `getData` after `setData(url)` gives the new data. The build reads only after the next loaded `sourcedata` event of the source.
- Until step 4, the board test of `LoadingNotice.test.tsx` fails. The PR stays a draft until then.
- Unlikely case: the coast or rivers file fails and the boundaries load. The bar counts that file as done, and no message shows. Likelihood: low. Cost of a fix: a toast for each file, about 20 lines.

## Proof

| Acceptance check                                              | Proven by                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Held file: card after 500 ms with title and bar               | `map-loading.spec.ts`; `useFirstLoad.test.tsx`              |
| File arrives, borders and names draw: card goes               | `map-loading.spec.ts`; `MapView.test.tsx` (ready on `idle`) |
| Ready in less than 500 ms: no card                            | `map-loading.spec.ts` (clock); `useFirstLoad.test.tsx`      |
| Held file, each other file loaded: bar between 0 and 100      | `map-loading.spec.ts` (`aria-valuenow`)                     |
| Map date 1950 while held: borders of 1950                     | `map-loading.spec.ts`                                       |
| Loaded map, Map date change: no card                          | `map-loading.spec.ts`; `useFirstLoad.test.tsx`              |
| People and back: no card                                      | `map-loading.spec.ts`                                       |
| Held Pins: "Loading…"; no Pins: "0 of 0 shown on this date"   | `MapWithPins.test.tsx`                                      |
| Failed file: no card, toast; "Try again": borders, toast goes | `map-loading.spec.ts`; `MapShell.test.tsx`                  |
| Phone: card below the layers button                           | `map-loading.spec.ts` (phone viewport)                      |
| Board text equals app text                                    | `LoadingNotice.test.tsx`                                    |
| `design:check` passes                                         | CI `design` job                                             |
| Tests, typecheck, lint, e2e, coverage                         | CI                                                          |

## Out of scope

- The first-load time: NFR-02 and M4 (#292).
- A message for an offline user: M6 (#60).

## Deviations

- Big: the diff has 965 counted lines, over the cap of 660.
- Big: the existing test `system.test.ts` changes, because it counts and lists each motion token.
- `foundations.md` and `tokens.md` must name the new token and its reader (additional rows).
- `features/map/style.ts` gets `loadParts`, so the file count comes from the style (additional row).
- `lib/design/__tests__/design.test.ts` counts two more components, `LoadingNotice.tsx` and `useErrorToast.tsx` (additional row).
- The borders toast goes at the "Try again" click, not when the data arrives. A slow second load shows no card.
- `MapShell` and `MapWithPins` share `useErrorToast` (additional rows).
- A failed land file counts its texture as done, so the first load ends (`imagesOf`).
- Big: the existing test `widths.spec.ts` gets `test.slow()`. Its `/people` test took 26.5 s of 30 s on `main`, and failed twice here at 8 loads.
- Big: the existing e2e helper `pickPin` retries after its zoom, and `pins.spec.ts` loses its own retry. A busy runner placed the Pin symbols late.
- The "ready in less than 500 ms" e2e test holds the 500 ms timer of the app with an init script. The Playwright clock also fakes `requestAnimationFrame`, which the map needs to become ready.
