# Plan: SC.14: Corners follow the rounding scale and the nesting rule, and borders use named widths

- **Spec:** #1208
- **Requirement IDs:** [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The CI build changes the code. `scale.radius` takes grid mode (`grid` 4, `steps` 4), and `npm run tokens` writes its steps 100 to 400. Each `radius` token refers to its step in the Spec's table (Spec D2). `radius.bar` refers to `{radius.full}` (D1). Its description becomes "Full round ends of a bar: a sheet handle, the date slider track and a progress bar." `radius.segment-item` goes.

Three CSS rules write their corner as `calc(<outer> - <gap>)` (Spec D3). The `TextField` eye takes `radius.control`. The Checkbox border takes `border.hairline` (Spec D4). Both `ProgressBar` corners take `radius.bar` (Spec D5). `foundations.md` gets one row for rounding (Spec D6).

A local session that the tech lead starts then deletes the Shapes board and its records. It runs steps 2 to 5 and 7, and the workflow Design: Render snapshots.

## Decisions

**D1 · The value of `radius.bar`** · Decides: Tech lead

The Spec table gives `bar` "full (999)". The token can hold the value or refer to `radius.full`. `layout.sign-in.pane-y` shows that a token can refer to a purpose name.

- **A.** `"$value": "{radius.full}"`. One line. A later change to full rounding moves both tokens.
- **B.** A literal `999px`, the same as `radius.full`. One line. The two values can become different.
- **Other:** your own.

**Answer: A** (@henetiriki)

**Reversals of earlier plans**

- [DM.4 D3](DM.4-design-kit.md) added `radius.segment`, `radius.segment-item` and `radius.link` for the board values 9px, 7px and 2px. Spec #1208 D2 and D3 replace them: `segment-item` goes, `segment` is 12px and `link` is 4px.
- [SC.9.1](SC.9.1-local-size-values.md) kept the Checkbox `--box-border: 1.5px` as a local value. Spec #1208 D4 replaces it with `border.hairline`.

## Files that change

| File                                                                                                                                                                                                                                                                                        | New / changed     | What                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/kinscape.tokens.json`                                                                                                                                                                                                                                                               | changed           | `scale.radius` in grid mode with four steps; each `radius` token refers to its step; `bar` refers to `{radius.full}` (D1) with its new description; `segment-item` goes                                                            |
| `app/tokens.css`, `design/tokens.generated.ts`                                                                                                                                                                                                                                              | changed           | Written by `npm run tokens`                                                                                                                                                                                                        |
| `app/components/actions/Segmented.module.css`                                                                                                                                                                                                                                               | changed           | `.segItem`: `calc(var(--radius-segment) - var(--space-inset-2xs))`                                                                                                                                                                 |
| `app/components/overlays/Menu.module.css`                                                                                                                                                                                                                                                   | changed           | `.item`: `calc(var(--radius-panel) - var(--space-inset-2xs))`                                                                                                                                                                      |
| `features/map/components/Panel.module.css`                                                                                                                                                                                                                                                  | changed           | `.panel .head [role='tab']`: `calc(var(--radius-panel) - var(--space-inset-2xs))`. The `.panel` rule stays free of a radius (`onSurface.test.tsx`)                                                                                 |
| `app/components/forms/TextField.module.css`                                                                                                                                                                                                                                                 | changed           | `.eye`: `var(--radius-control)`                                                                                                                                                                                                    |
| `app/components/forms/Checkbox.module.css`                                                                                                                                                                                                                                                  | changed           | `--box-border` goes; the border takes `var(--border-hairline)`                                                                                                                                                                     |
| `app/components/feedback/ProgressBar.module.css`                                                                                                                                                                                                                                            | changed           | Both corners: `var(--radius-bar)`                                                                                                                                                                                                  |
| `lib/design/off-token-sizes.json`                                                                                                                                                                                                                                                           | changed           | The `ProgressBar` `border-radius` entry goes                                                                                                                                                                                       |
| `design/topics/foundations.md`                                                                                                                                                                                                                                                              | changed           | A "Rounding" row first in the Shape and depth table, after the `$description` sentence: "Steps of 4, 8, 12 and 16px, plus full for pills and circles. A part inside another takes the outer rounding minus the gap, as a `calc()`" |
| `lib/design/__tests__/design.test.ts`                                                                                                                                                                                                                                                       | changed           | Checks 1 and 2: the grid settings and steps of `scale.radius`; each `radius` token resolves to the Spec's After value                                                                                                              |
| `lib/design/__tests__/system.test.ts`                                                                                                                                                                                                                                                       | changed           | Token count 221 to 220                                                                                                                                                                                                             |
| `app/components/__tests__/onSurface.test.tsx`                                                                                                                                                                                                                                               | changed           | Check 4: each nested rule holds its `calc()`, read as text with the file's `rule`. Check 6: the Checkbox rule holds `border: var(--border-hairline) solid`                                                                         |
| `e2e/gallery-looks.spec.ts`                                                                                                                                                                                                                                                                 | changed           | Check 4: on the Segmented, Menu and Panel cards, the computed `border-top-left-radius` of the nested part is `8px`                                                                                                                 |
| `design/canvas/project/Shapes.dc.html`, `design/source/shapes.html`, `design/shapes.jpg`, its `design/DESIGN.md` row, its `export.json` and `canvas.json` entries, `lib/design/__tests__/screens.test.ts`, `lib/design/__tests__/design.test.ts`, `scripts/__tests__/design-export.test.ts` | deleted / changed | The local session deletes the board and its records. `shapes` leaves `NO_ENTRY`. Both snapshot counts and the test title go from 85 to 84                                                                                          |
| `design/canvas/project/ds/kinscape/**`, `design/canvas/VERSION`                                                                                                                                                                                                                             | changed           | Steps 3 to 5 and 7                                                                                                                                                                                                                 |
| `design/source/*.html`, `design/*.jpg`, `design/cards/*.png`                                                                                                                                                                                                                                | changed           | The workflow Design: Render snapshots                                                                                                                                                                                              |

## Order of work

1. Write the tests of checks 1, 2, 4 and 6. See them fail.
2. Edit the token file. Run `npm run tokens`.
3. Edit the CSS modules, `off-token-sizes.json` and `foundations.md`. Change the token count.
4. Step 2: run `npm run design-system`.
5. Run the checks in AGENTS.md › Commands.
6. The local session with a signed-in account deletes the Shapes board and its records. It runs step 2 again, because the `DESIGN.md` row is an input. Then it runs steps 3 to 5 and step 7. It publishes the deleted board as `null`. It then runs the workflow Design: Render snapshots once.
7. Run `npm run design:check` on the new snapshots.

## Risks

- **The tests fail between the two halves.** The CI build leaves the Shapes records in place, so the counts stay 85 until the local session deletes the board ([deletion rule](../design/CANVAS.md#who-deletes-a-generated-file)).
- **A corner on a screen changes by 1 to 3px.** The boards read the radii through `var()`, so the new snapshots change with the app. If `design:check` fails on a screen, the build raises a Bug that names the screen. It does not hide the difference in code.
- **Word budget.** `foundations.md` has 34 words left (Spec D6). The row uses about 28.

## Proof

| Acceptance check                                                  | Proven by                                                                       |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1. `scale.radius` grid mode and steps                             | `design.test.ts`                                                                |
| 2. Each `radius` token equals the After column                    | `design.test.ts`                                                                |
| 3. No file names `segment-item`                                   | `git grep -n segment-item -- ':!plans'` in the PR Evidence                      |
| 4. Each nested part writes its `calc()`, 8px at 16px              | `onSurface.test.tsx`; `gallery-looks.spec.ts`                                   |
| 5. No 1.5px border width except `--key-rule`                      | `git grep -n "1\.5px" -- "app/**/*.css" "features/**/*.css"` in the PR Evidence |
| 6. The Checkbox border is `var(--border-hairline)`                | `onSurface.test.tsx`                                                            |
| 7. `off-token-sizes.json` has no `border-radius` entry            | `sizes.test.ts` fails on a stale entry; the diff                                |
| 8. `foundations.md` gives the steps and the nesting rule          | The diff                                                                        |
| 9. Each screen passes `design:check`                              | `npm run design:check` output in the PR                                         |
| 10. The Shapes board and its records are gone; both counts are 84 | `screens.test.ts`, `design.test.ts`, `design-export.test.ts`                    |
| 11. The AGENTS.md checks pass                                     | Their output in the PR                                                          |
| 12. Steps 2 to 7 are done, and the workflow rendered              | The commits of the session and the workflow                                     |
| 13. The canvas copy has the same sha256                           | Step 5.2 output in the PR                                                       |

## Out of scope

- The board size check and the canvas brief: SC.15 (#1209).
- The map drawing widths and the key rule value (#1188 › Out of scope).

## Deviations

- `lib/design/system.mts` changed: `radius` takes resolved values (`valued`), because the format rules allow an alias only in `color` and `radius.bar` now refers to `radius.full`.
