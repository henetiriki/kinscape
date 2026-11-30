# Plan: SC.15.3: The map furniture follows the space scale, through sum tokens

- **Spec:** #1263
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The control form of `lib/design/control-sizes.mts` becomes a general sum form (D1). `git mv` makes it `lib/design/sums.mts`, and `ControlParts` becomes `SumPart` (`{ token: string; times?: number }`). A part that is itself a sum gives its own sum, so the order of the tokens in the file does not matter. The 14 tokens of Spec item 2 and the 3 control sizes take the form, and `npm run tokens` writes their CSS and `$value`.

`MapLayout` always renders the overlay box and sets `overlayRef` on it (D3, D10). A new hook `useFreeArea` in `MapShell` measures the edges of that box in the layout and follows each change with a `ResizeObserver`. `MapShell` renders `MapView` after the first measurement (D12), so the first view fits the free area. The phone `.layers` and `.overlay` tops take the `min()` clamps of Spec item 5 (D6, D7).

## Decisions

**D12 · How `MapView` gets the first padding** · Decides: Tech lead

`MapView` fits `FIRST_VIEW` with the padding at creation (`MapView.tsx:125-127`). The measurement of D3 is not ready on the first render.

- **A.** `useFreeArea` measures in a layout effect. `MapShell` renders `MapView` only after the first measurement, and `MapView` reads its `padding` prop at creation. Cost: one state and about 10 lines.
- **B.** `MapView` creates the map with zero padding, and fits `FIRST_VIEW` again after the first `setPadding`. Cost: a second fit, and the first frame shows a view off the free area.
- **C.** `MapView` takes the overlay ref and measures the box itself. Cost: `MapView` then depends on the markup of `MapLayout`, as D10 B does for `MapShell`.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Keep `control-sizes.mts` and add `sums.mts` beside it. Two forms then hold one rule, and D1 A says that the sum form replaces the control form.
- Observe only the overlay box. A move with no change of size then sends no event. `useFreeArea` observes the layout box too.

## Files that change

| File                                                                                             | New / changed      | What                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/design/control-sizes.mts` → `lib/design/sums.mts`                                           | changed (`git mv`) | `sumOf`, `sumCss`, `withSums` and `sumProblems`. `times` is 1 when it is not given. The CSS writes `n * var(…)` for `times` > 1, so the control CSS does not change. A message names the token, as today.                                                                                                          |
| `lib/design/types.ts:44-45`                                                                      | changed            | `SumPart` replaces `ControlParts`.                                                                                                                                                                                                                                                                                 |
| `lib/design/style-dictionary.mts:15,46-49`                                                       | changed            | `cssValue` writes `sumCss` for a sum token.                                                                                                                                                                                                                                                                        |
| `scripts/tokens.mts:13,29`                                                                       | changed            | `withSums` replaces `withControlSizes`.                                                                                                                                                                                                                                                                            |
| `lib/design/__tests__/control-sizes.test.ts` → `sums.test.ts`                                    | changed (`git mv`) | Cases for `times`, a nested sum, a stale `$value` and a part that names no token.                                                                                                                                                                                                                                  |
| `lib/design/__tests__/design.test.ts`                                                            | changed            | `sumProblems` replaces `controlProblems`. The px case (`:249`) lets `gutter` and `gutter-phone` be rem. The layout case (`:265`) also takes a `calc()` sum and a `var()` of a `size` or `layout` token. The `dock-left` case goes. A new case checks each token of Spec item 2 against its reference or its parts. |
| `design/kinscape.tokens.json`                                                                    | changed            | The 14 tokens of item 2, and the 3 control sizes as sums of line + 2 × inset + 2 × `border.hairline`. Each `$description` stays true.                                                                                                                                                                              |
| `app/tokens.css`, `design/tokens.generated.ts`                                                   | changed            | Written by `npm run tokens`. `sizePx` loses `gutter` and `gutter-phone`.                                                                                                                                                                                                                                           |
| `app/components/layout/MapLayout.tsx`                                                            | changed            | `freeArea` and the import of `design/tokens.generated.ts` go. The overlay box always renders, with `overlayRef`.                                                                                                                                                                                                   |
| `app/components/layout/MapLayout.module.css:103-107,133-138`                                     | changed            | The `min()` clamps of item 5.                                                                                                                                                                                                                                                                                      |
| `app/components/layout/__tests__/MapLayout.test.tsx`                                             | changed            | The `freeArea` case (`:66-79`) goes. "draws no box for a slot left empty" (`:43-47`) also counts the overlay box. New cases: `overlayRef` gets the overlay box, and the two clamps.                                                                                                                                |
| `features/map/components/useFreeArea.ts`                                                         | new                | The hook of D3 and D12.                                                                                                                                                                                                                                                                                            |
| `features/map/components/MapShell.tsx:23,270`                                                    | changed            | Passes `overlayRef` and the measured padding.                                                                                                                                                                                                                                                                      |
| `features/map/components/MapView.tsx:27-28,34,124-127,509-510`                                   | changed            | Its own `Padding` type. `createMap` reads the `padding` prop, so the `PHONE` import goes.                                                                                                                                                                                                                          |
| `features/map/components/__tests__/MapShell.test.tsx`                                            | changed            | A stubbed `ResizeObserver` and box. The padding follows the box.                                                                                                                                                                                                                                                   |
| `features/map/components/__tests__/MapView.test.tsx`                                             | changed            | A literal padding replaces `freeArea`. The phone case passes a phone padding.                                                                                                                                                                                                                                      |
| `features/map/components/__tests__/useFreeArea.test.ts`                                          | new                | The edges, a resize and the clean-up.                                                                                                                                                                                                                                                                              |
| `app/components/feedback/Toast.module.css:99,101`                                                | changed            | `size.gutter-phone`.                                                                                                                                                                                                                                                                                               |
| `features/map/components/Credits.module.css:33`                                                  | changed            | The comment follows `credits-bottom`.                                                                                                                                                                                                                                                                              |
| `e2e/map-phone.spec.ts`                                                                          | changed            | The test reads the overlay box, and the comment names `layout.phone.overlay-top`.                                                                                                                                                                                                                                  |
| `e2e/map-desktop.spec.ts`                                                                        | changed            | 4px, not 6px.                                                                                                                                                                                                                                                                                                      |
| `e2e/gallery-looks.spec.ts`                                                                      | changed            | The banner top reads `layoutPx.phone['banner-top']` (82 now, 80 after SC.15.4).                                                                                                                                                                                                                                    |
| `e2e/map-furniture.spec.ts`                                                                      | new                | Acceptance checks 5 to 7, at 100% and 200% text.                                                                                                                                                                                                                                                                   |
| `design/topics/tokens.md`                                                                        | changed            | Item 7.                                                                                                                                                                                                                                                                                                            |
| `design/topics/layout.md:16,20`                                                                  | changed            | Item 7.                                                                                                                                                                                                                                                                                                            |
| `docs/architecture.md:32`                                                                        | changed            | Item 7 (D9).                                                                                                                                                                                                                                                                                                       |
| `app/components/actions/ActionBar.module.css`, `app/components/foundation/PageHeader.module.css` | changed            | Each keeps its side padding in px as a local value, because the rem gutter pushed 8 screens past the large-text check at 390.                                                                                                                                                                                      |
| `app/components/actions/__tests__/ActionBar.test.tsx`                                            | changed            | The `max-width` case reads the local value.                                                                                                                                                                                                                                                                        |
| `design/canvas/project/Map-phone-states.dc.html:28`                                              | changed            | `size.gutter-phone` (step 7).                                                                                                                                                                                                                                                                                      |

## Order of work

1. Write the failing tests of `sums.test.ts`, the token case of `design.test.ts` and `useFreeArea.test.ts`. Paste the lines in the Evidence.
2. Build `sums.mts` and its readers. Move the 3 control sizes, then run `npm run tokens`. Their CSS and px values must not change.
3. Move the 14 tokens of item 2, then run `npm run tokens`.
4. Build the `MapLayout`, `useFreeArea`, `MapShell` and `MapView` changes, then the clamps.
5. Edit the Toast, the Credits comment, the e2e tests and the docs.
6. Do steps 2 to 7 of [Changing the design system](../design/CANVAS.md#changing-the-design-system). The build runs step 2. A local Claude Code session that the tech lead starts runs steps 3 to 5, and step 7 for `Map-phone-states.dc.html:28`. The session needs a signed-in account. Step 6 does not run, because boards show the change.
7. Run the checks in AGENTS.md › Commands. The PR lists each board from the Render snapshots run.

The CI build stops after step 5 and keeps the PR a draft.

## Risks

- **The `tokens.md` budget.** The sum sentence and the two `size` names add about 30 words to a file with no room. The build cuts as many words, and lists each cut line under Deviations.
- **A `min()` in the export.** The snapshot export refuses a `max()` that stays in a computed style. The clamp sits in `top`, which computes to px on a visible box. The Render snapshots run proves it on `Map-phone` and `Map-phone-states`.
- **The map mounts one render later (D12).** The `@perf` e2e tests and `map-zoom.spec.ts` catch a slower first view.
- **Unlikely, not built: a sum cycle.** If a sum names itself through other sums, `npm run tokens` fails with "Maximum call stack size exceeded" and names no token. It needs a token edit that loops. A fix is a set of visited paths and one test, about 10 lines.
- **Two snapshot rounds.** The furniture moves 2 to 4px now, and again after SC.15.4 (#1264). The 22 screens get new snapshots each time.

## Proof

| Acceptance check                                                   | Proven by                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Each token of item 2 refers or holds its sum, and none is typed px | `design.test.ts`, the new token case                                            |
| A sum gives the `calc()` and the px `$value`                       | `sums.test.ts`; `design.test.ts:211-215`                                        |
| A stale `$value` or an unknown part fails and names the token      | `sums.test.ts`; `design.test.ts:217-225`                                        |
| The 3 control sizes hold the same values as on `main`              | `design.test.ts:178-215` (unchanged)                                            |
| No overlap at 1440 × 900, 390 × 844 and 844 × 390, 200% text       | `e2e/map-furniture.spec.ts`                                                     |
| The 844 × 390 overlay is 0px high or more, at or above the sheet   | `e2e/map-furniture.spec.ts`                                                     |
| The map padding equals the overlay gaps, at 100% and 200%          | `e2e/map-furniture.spec.ts` (`kinscapeMap.getPadding()`); `useFreeArea.test.ts` |
| A placed Toast or Banner sits `size.gutter-phone` from each edge   | `e2e/gallery-looks.spec.ts`                                                     |
| Each screen passes `design:check`                                  | `npm run design:check` in CI                                                    |
| Steps 2 to 7 are done, and the workflow rendered the snapshots     | The PR's Render snapshots run link                                              |
| The sha256 of each `canvas/project/ds/kinscape/` file matches      | Step 4.6 report in the PR                                                       |
| The AGENTS.md › Commands checks pass                               | The PR's Evidence                                                               |

## Out of scope

- Each item that the Spec carries forward to SC.15.3.1 (#1269), SC.15.4 (#1264), SC.15.5 (#1265) and SC.15.6 (#1266).
- The Banner at 844 × 390 and 200% text when offline (Spec › Flagged concerns).

## Deviations

- `tokens.md` budget: the build cuts 4 lines. These are "A name below 100 fails.", "A halfway value rounds to the larger multiple.", "Any other size fails the test." and "**Add a query.** Add it to `queries`."
- `Padding` lives in `features/map/types.ts`. `MapShell`, `MapView` and `useFreeArea` share it, so no file defines it twice.
- The layout unit case of `design.test.ts` also takes a rem length, because `layout.credits-bottom` refers to `{scale.space.100}`.
- `MapShell.tsx` gets a helper, `noticeOf`, because `ShellLayout` passed the line cap of the lint rule.
- `e2e/gallery-looks.spec.ts` also reads `date-message-bottom` and `size.gutter-phone` from the generated tokens, not numbers.
- The unit tests that need a `ResizeObserver` stub it with `vi.fn(class …)`, because the lint rules ban a class method.
- The sandbox cannot start Chromium. `npm run e2e` did not run, so CI's e2e job is the check for `map-furniture.spec.ts` and the edited specs.
- The review and CI found three more changes. The first CI run failed `design` and `e2e`.
  - `ActionBar` and `PageHeader` keep their side padding in px as a local value (`--bar-gutter`, `--header-gutter`). The rem gutter made the 200% text check fail on 8 screens at 390. The tech lead chose this over a list entry in `large-text.json`.
  - `useFreeArea` leaves a free area of 1px: a landscape phone at 200% text gave a free area with no height, and MapLibre threw `Invalid LngLat object`.
  - The phone Layers clamp also subtracts `layout.furniture-bottom`, so the button ends above the credits line. The overlap test in `map-furniture.spec.ts` now counts a slot before it reads its box.
- Big: acceptance check 5 cannot hold at 844 × 390 and 200% text. The search bar, the Layers button and the credits line need about 276px, and 238px is free above the sheet. The tech lead chose to put the Layers button beside the search bar on a phone on its side. This adds the query `breakpoint.landscape` to the token file, a `landscape` block in `MapLayout.module.css`, and a new design system pass.
