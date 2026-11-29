# Plan: SC.15: The exporter fails a board size that is not a token, and the canvas brief says so

- **Spec:** #1209
- **Requirement IDs:** none (tooling, boards and docs)
- **Status:** approved

## Approach

The exporter collects each style that a board writes, in the page, before `mountImports`. Component renders do not exist yet, so the exporter never sees them (D3, D7). A new step wraps `React.createElement` while `renderVals()` runs. It records each `style` of an `h()` call. It also records each `[style]` element and each `<style>` block in the HTML of a `drawn()` string. After `fillTemplate`, a second step restores `createElement`. It returns these records with each `[style]` element and each board `<style>` block. Node then reads each size with the meaning of The size check (D5), in `lib/design/sizes.mts`. Thus the CSS reader stays in one place. `pageHtml` gets `defineValueHelpers`, a substitute function that it uses on `style` attributes and `<style>` blocks (D4).

## Decisions

**D12 · A part that two boards draw and no app part uses** · Decides: Tech lead

Behaviour gives a new purpose token to a part that more than one board draws. The legend swatch (14px) is on `Map-style` and `Map-style-phone`. The inline icon box (`1em`, `-0.125em`) is on `Map`, `Map-phone` and `Map-phone-states`. A DTCG dimension takes only px or rem, so `1em` takes `shape` in each option.

- **A.** A new token `layout.legend-swatch` (14px) for the swatch. The count in `system.test.ts` goes from 220 to 221. Steps 3 to 5 publish one token.
- **B.** `data-own="shape"` on each swatch. No token changes. Steps 3 to 5 find no difference.

**Answer: A** (@henetiriki)

**D13 · Repeats of one part on one board** · Decides: Tech lead

The 12 rows (`height: 48px`) and 9 `<strong>` weights of `Fuzzy-date-readings`, the 8 rows of `Relationship-messages` (`200px`, `176px`) and the 2 rows of the `Map` popup (`76px`) repeat one part of one board.

- **A.** Each repeat takes `data-own="shape"`. No token.
- **B.** Each repeated part gets a new purpose token: about 8 tokens.

**Answer: A** (@henetiriki)

**D14 · The count-marker looks panel of `Map-pin-count`** · Decides: Tech lead

`MapPinCountScreen.tsx` copies the panel (`left 400`, `top 130`, `width 400`, tiles `64px`). #1210 lists these five screen sizes for a local value, a token or a skip of screen frames.

- **A.** The board takes `data-own="shape"`. #1210 keeps its candidate.
- **B.** New `layout` tokens for the panel. The board uses them now. #1210 then gives the screen the same tokens.

**Answer: A** (@henetiriki)

**D15 · Column widths of two boards** · Decides: Tech lead

`PersonRow` draws the `200px` and `72px` columns. The messages table has `200px` and `176px` columns.

- **A.** Each row takes `data-own="shape"`.
- **B.** Four new purpose tokens, in `size` (`layout` is at its cap of 60).

**Answer: B** (@henetiriki)

## Files that change

| File                                                                                                                 | New / changed | What                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/local.mts`                                                                                               | changed       | `REASONS` gets `frame`.                                                                                                                                                                                                                                                |
| `app/components/actions/PersonRow.module.css`, `app/components/actions/__tests__/PersonRow.test.tsx`                 | changed       | D15 tokens.                                                                                                                                                                                                                                                            |
| `lib/design/sizes.mts`                                                                                               | changed       | `boardSizeProblems(file, styles)`: each size in any property that is no pass form and no `var()`, unless `data-own` has a listed reason. A number in an `h()` style takes `px`, except React's unitless properties (`flex`, `z-index`, `opacity`, …). Messages as D10. |
| `lib/design/types.ts`                                                                                                | changed       | `BoardStyle`: `tag`, `own`, `style` (text or object), `selector`.                                                                                                                                                                                                      |
| `scripts/types.ts`                                                                                                   | changed       | `render` returns `{ html, styles }`. `DesignExportDeps` gets `log`.                                                                                                                                                                                                    |
| `scripts/design-export.mts`                                                                                          | changed       | `recordBoardStyles` and `boardStyles` (page steps); `defineValueHelpers`; `pageHtml` substitutes `var()` in `<style>`; `exportSnapshots` adds the size problems by board, once each, and logs each `data-own` with its board and reason.                               |
| `lib/design/__tests__/local.test.ts`                                                                                 | changed       | `REASONS` equals the four reasons.                                                                                                                                                                                                                                     |
| `lib/design/__tests__/tokens-page.test.ts`                                                                           | changed       | Its `REASONS` cases now include `frame`.                                                                                                                                                                                                                               |
| `lib/design/__tests__/sizes.test.ts`                                                                                 | changed       | `boardSizeProblems`: `padding: 13px`, a `<style>` `font-size: 13px`, `data-own` `shape`, `frame` and `misc`, `var()`, a `flex: 1` number.                                                                                                                              |
| `scripts/__tests__/design-export.test.ts`                                                                            | changed       | The render stubs return `{ html, styles }`. New: a failing size stops the write, `log` gets each `data-own`, `<style>` `var(--focus-offset)` becomes `2px`.                                                                                                            |
| `e2e/design-export.spec.mts`                                                                                         | changed       | In Chromium: a script `gap: 6px` fails; a component's inline size, an SVG `stroke-width="3.5"` and `data-own="frame"` with `width: 1440px` pass.                                                                                                                       |
| `design/topics/tokens.md`                                                                                            | changed       | `frame` in The size check; part "Boards".                                                                                                                                                                                                                              |
| `design/CANVAS.md`                                                                                                   | changed       | The two rules.                                                                                                                                                                                                                                                         |
| `design/COMPONENTS.md`                                                                                               | changed       | Board swap prompt: the two rules.                                                                                                                                                                                                                                      |
| `design/kinscape.tokens.json`, `app/tokens.css`, `design/tokens.generated.ts`, `lib/design/__tests__/system.test.ts` | changed       | If D12 is A: `layout.legend-swatch`; count 221.                                                                                                                                                                                                                        |
| `design/canvas/project/*.dc.html`                                                                                    | changed       | Step 7, by [Board sizes](#board-sizes).                                                                                                                                                                                                                                |

**Doc trims (D9).** In `tokens.md`, cut these:

- "How a token value travels."
- "It also has `hatchLine` and `breakpointQuery`."
- "A rem token gets no `*Px` number."
- "A state in `DESKTOP_ONLY` runs at 1440px only."
- The "Tokens are the one source" sentence.
- "with its file, line and reason".

In `CANVAS.md`, do these:

- Cut "If this list differs from `scripts/design-export.mts`, the code wins."
- Cut "and tokens" from the components bullet.
- Change the PR bullet to "each `data-own` element, with its reason".

## Board sizes

**F** `frame`, **S** `shape`, **N** `nudge`, **D** `drawing`, **R** removal. A token is `--name`. Each root and each `h()` map overlay (1440×900, 390×844, 800×900, 1440×1240, 1440 with `min-height 1640` and `padding 72px`) takes **F**. These boards have only **F**: `People-list-phone`, `People-loading`, `People-loading-phone`, `Person-form-phone`, `Person-not-found`.

| Board                                                      | Choices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Fuzzy-date-readings`                                      | `max-width 720`, `width 840`, `gap 72`, `th` 180 and 220, rows `48` (12), `<strong>` 600 (9), icon `top 13`, field `height 44` and `40` padding: S. Caption 1px and −1px, `padding-top 1px` (4): N. `th` weights 400 (12) and 600 (3): R. Field borders `--border-emphasis`, `--border-hairline`; `12px` `--space-inset-s`; `11px` `calc(--space-inset-s − --border-hairline)`.                                                                                                                                                               |
| `Map`                                                      | Popup `left 545`, `top 250`: D; `width 304` `--layout-popup-width`; pointer `top 106`, 16px, `radius 2`, `gap 2`, rows `76px` (2), icon `1em`, banner `left 628`, `width 500`, `lower()` 212 and 232: S. Close `radius 18` `--radius-full`. `min-height 32` `--layout-popup-pin-min`. Scale bar `72`, `17`, `z-index 2`: D; `bottom 6` `--layout-credits-bottom`. Menu `top 76` the calc of line 101; `296` `--layout-menu-width`; dividers `--border-hairline`. Dialog `left 340` `calc((100% − --layout-dialog-width) / 2)`. Map labels: D. |
| `Map-credits-narrow`                                       | Scale bar as `Map`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Map-phone-states`                                         | `top 80` `--layout-phone-banner-top`; `top 156`, 48px box, badge 20 and 10, row `min-height 48`, switch 32, 16 and 4, icons `1em`, input 100 and 36, `lower()` 116 and 156: S. Menu `top 76` `calc(--layout-phone-pill-top + --size-touch + --space-inset-m)`; 296 and dividers as `Map`. Sheet `top 76` `--layout-phone-sheet-top`; handle `4px` `--size-handle-height`. `radius 22` and 18 `--radius-full`. Tab `44` `--size-touch`, `radius 8` `--radius-control`. Map labels: D.                                                          |
| `Map-phone`                                                | `432` `--layout-phone-sheet-expanded`; handle `--size-handle-height`; play `radius 22` `--radius-full`; divider `--border-hairline`. `gap 6`, `gap 2`, `34`, track 4, labels `top 22` (2), rows `72px` (2), thumb (26, 13, 4, `top 1`, `− 13px`), icon `1em`: S. Map labels: D.                                                                                                                                                                                                                                                               |
| `Map-add-pin`                                              | Skeleton bars `${width}px`, `20`; panel `height 784`: S. Map labels: D.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Map-pin-count`                                            | Looks panel and tiles: S (D14). Marker and fan positions, map labels: D.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Map-pin-fan-phone`                                        | Fan position, map labels: D.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Map-style`                                                | `max-width 760`, h1 (44, 48, 700, −0.02em), swatches 14 and `radius 3` (D12), grid columns (2), chip `padding 2`, link `text-underline-offset 3` (8): S. `border-top 2` `--border-emphasis`; row `52` `--size-row-l`; `<pre>` `radius 8` `--radius-control`; link thickness `--border-hairline`; glyph `gap 4` `--space-gap-2xs`. Layer swatches (`{{r.sw}}`): D.                                                                                                                                                                             |
| `Map-style-phone`                                          | h1 (28, 32, 700, −0.015em), swatches 14 (D12), grid `104px`: S. Swatch `radius 4` `--radius-small`; others as `Map-style`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `People-list`                                              | 480 `--layout-people-filter`, 420 `--layout-people-no-match`, 560 `--layout-people-failed`.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Person-new`                                               | 640 (2) `--layout-person-alert`; toast `bottom 88` `calc(--layout-action-bar + --space-inset-m)`.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `Person-relationships`                                     | Hidden text 1px and −1px (2): N; bar `60`: S.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Relationship-messages`                                    | `1136`: S. Rows: D15 tokens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Sign-in`, `Sign-in-unavailable`, `Sign-in-proposed`       | 520 `--layout-sign-in-copy`, 380 `--layout-sign-in-tagline`, 360 `--layout-sign-in-form`, `min-height 420` `--layout-sign-in-hero-min`, `flex` 560 `--layout-sign-in-hero`. Key rule 22 and 1.5px: D. Logo box 20: S.                                                                                                                                                                                                                                                                                                                         |
| `Sign-in-phone-proposed`, `Sign-in-phone-default-proposed` | 188 `--layout-sign-in-hero-phone`; logo box 20: S.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

The three focus rules take `--focus-width` and `--focus-offset`. Each kept shadow takes `--shadow-floating`, `--shadow-sheet` or `--shadow-thumb`. A static read found this list. The first export lists each size that it reads. The session settles a new one by the same rules and lists it in the PR.

## Order of work

1. Write the tests, then the code and the docs. Run the checks.
2. If D12 is A, add the token. Run `npm run tokens`, then `npm run design-system` (step 2).
3. A local Claude Code session that the tech lead starts runs steps 3 to 5. It needs a signed-in account.
4. The same session runs step 7: it edits the boards by [Board sizes](#board-sizes), runs `npm run design:export`, publishes, compares and commits `design/canvas/`. It then runs the workflow Design: Render snapshots.
5. The session compares `design/source/` with `main`, rem as px at 16px, and checks that no JPG changed. The PR lists each choice by board.

## Risks

- A removal (`th` weights) can change a JPG. Then that size takes S, and the PR says so.
- A `calc()` that the session writes can round differently. The size compare catches it.
- One `data-own` passes each size on its element (`Map-style` root holds `padding 72px`). The PR lists each one.
- The recorder misses a component that a board calls as a function in `renderVals()`. No board does this today.

## Proof

| Acceptance check | Proven by                                           |
| ---------------- | --------------------------------------------------- |
| 1, 3, 5, 6, 7    | `sizes.test.ts`, `design-export.test.ts`            |
| 2, 8, 9          | `e2e/design-export.spec.mts`                        |
| 4                | `design-export.test.ts` (`pageHtml`)                |
| 10               | The workflow export and the CI `design` job         |
| 11               | `local.test.ts`, `tokens-page.test.ts`              |
| 12               | The diff of `CANVAS.md` and `COMPONENTS.md`         |
| 13               | The checks of AGENTS.md › Commands                  |
| 14               | The PR Evidence: steps 2 to 7, the workflow run     |
| 15, 16           | The one-off size compare and the JPG list in the PR |

## Out of scope

- The `app/screens/` frames and the SC.2 list: #1210.

## Deviations

- A local session ran steps 3 to 5 and 7. No JPG changed.
- `--radius-full` replaces the radii 18px and 22px, as the table says. The snapshots write `999px`.
- 15 `th` weights are removed from `Fuzzy-date-readings`.
- A board shadow takes its `--shadow-*` token. The snapshots write `rgb(… / a)`.
- The table did not name these sizes:
  - The `Map-style` header row takes `shape`.
  - The `Sign-in-proposed` pane takes `--layout-sign-in-pane`.
  - The `Person-relationships` row border takes `--border-hairline`.
  - The `People-list` header and the `Relationship-messages` columns take four `size` tokens (D15).
- `tokens-page.test.ts` does not change: its `it.each(REASONS)` reads `frame`.
- The `Map-phone` slider track takes `--size-handle-height`. It equals the 4px of the track.
- `listedReasons` in `local.mts` makes the reason list. One `REACT_UNITLESS` list serves `h()` and `.tsx` styles. `boardSizeProblems` reads each `@media` condition. `substitute` takes a `var()` fallback.
- `BoardStyle` has no `selector`. `boardSizeProblems` reads the selector of each rule in a `<style>` block.
- `boardOwns` in `lib/design/sizes.mts` makes the `data-own` log lines.
- `exportSnapshots` loads `sizes.mts` with `import()`, and the e2e spec with `createRequire`. A static import makes the other Playwright specs fail to load `css.mts`.
- `scripts/doc-links.mts` loses the `tokens.md` and `architecture.md` cycle entry. The trim of "The rule is the 'Tokens are the one source' row" removed that link (D9).
- The `data-own` log line is `<board>: <tag> style="<first 60 characters>": data-own="<reason>"`.
