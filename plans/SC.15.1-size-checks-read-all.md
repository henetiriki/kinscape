# Plan: SC.15.1: The size checks read every CSS property, JSX size props, the map paint and TS breakpoints

- **Spec:** #1261
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The size check in `lib/design/sizes.mts` stays the one reader of CSS sizes. `partsOf` reads every property. `lengthsIn` gets the `calc()` and nested `translate()` fixes, so the board check gets them too. `tsxSizes` gets a second reader: the JSX size props, through the TypeScript AST that it already parses. A new module `lib/design/map-sizes.mts` reads the MapLibre paint and layout values of `features/map/`. `breakpoints.mts` gets a reader for media query strings in TS. Each reader returns `Size` records or messages with the file and the line, as the CSS reader does. Then the app, the tokens and the boards move to pass, and the design system steps run last.

## Files that change

| File                                                                              | New / changed | What                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/groups.mts`                                                           | changed       | `RULES`: `text-decoration-thickness` → `border`; `text-underline-offset` → `space`; `stroke-width` → `border` and the map widths of D17 (a `map` leaf whose last key is `width` or ends in `-width`, not `max-width`).                                                                                                              |
| `lib/design/sizes.mts`                                                            | changed       | `isRead` and `GROUPLESS` go. `UNITLESS` takes `stroke-width`. `font` splits into weight, size and `/line`, each read as `font-weight`, `font-size` and `line-height`. `lengthsIn`: `N * 1px` and `N * 1rem` read as `Npx` and `Nrem`; `translations` scans `translate*()` by bracket depth. `tsxSizes`: the JSX size props (below). |
| `lib/design/map-sizes.mts`                                                        | new           | `mapSizeProblems(file, text)`: a number literal in the value of a key with a D14 suffix, zoom stops too, or in the module `const` that the value names, if that `const` holds a number expression. Each message names the file and the line.                                                                                        |
| `lib/design/breakpoints.mts`                                                      | changed       | `isQueryFile` (`.ts`, `.tsx` outside tests, `e2e/` and `design/tokens.generated.ts`). `queryStringProblems`: a string or template literal with a `width` or `height` media feature that holds a number.                                                                                                                             |
| `lib/design/dtcg.mts`                                                             | changed       | `resolvedText` carries the paths it has seen. A repeat throws `Token reference cycle: a → b → a`.                                                                                                                                                                                                                                   |
| `lib/design/scales.mts`                                                           | changed       | Hybrid: the ratio part starts from `count × grid`, and its note names that value. `scaleProblems`: an explicit list whose values do not go up names the scale.                                                                                                                                                                      |
| `lib/design/css.mts`                                                              | changed       | `MAP_SHARED` takes the 6 paths of Spec item 8, and its comment names them.                                                                                                                                                                                                                                                          |
| `lib/design/__tests__/sizes.test.ts`                                              | changed       | Acceptance checks 1 to 7, 10 to 12 and 20, in CSS and in `boardSizeProblems`.                                                                                                                                                                                                                                                       |
| `lib/design/__tests__/map-sizes.test.ts`                                          | new           | A literal in `line-width`, a zoom stop and a named `const` fail; `ringRadius`, a token and a test path pass; `features/map/` on `main` passes.                                                                                                                                                                                      |
| `lib/design/__tests__/breakpoints.test.ts`, `dtcg.test.ts`, `scales.test.ts`      | changed       | Acceptance checks 18, 21, 22 and 23.                                                                                                                                                                                                                                                                                                |
| `lib/design/__tests__/system.test.ts`                                             | changed       | 225 → 233; the new `size` names.                                                                                                                                                                                                                                                                                                    |
| `lib/design/__tests__/design.test.ts`                                             | changed       | The stylesheet count 77 → 78 (`Icon.module.css`); `map.hatch` holds `period` and `stripe`; a `size` token of an icon, a Wordmark or a small hatch may be rem.                                                                                                                                                                       |
| `lib/design/states.mts`                                                           | changed       | The `Icon` and `Wordmark` cards name steps: `Icon · search · s`, `m`, `l` and `Wordmark · s`, `m`, `l`.                                                                                                                                                                                                                             |
| `lib/design/off-token-sizes.json`                                                 | changed       | The 15 entries of D19 and D26, from `npm run sizes`.                                                                                                                                                                                                                                                                                |
| `design/kinscape.tokens.json`, `app/tokens.css`, `design/tokens.generated.ts`     | changed       | The 13 tokens of Spec item 8, with a `$description` on each `size` token.                                                                                                                                                                                                                                                           |
| `app/components/foundation/types.ts`                                              | changed       | `IconSize` = `'s' \| 'm' \| 'l'`; `WordmarkSize` = `'s' \| 'm' \| 'l'`.                                                                                                                                                                                                                                                             |
| `app/components/foundation/Icon.tsx`, `Icon.module.css` (new)                     | changed       | `size = 'm'` sets `data-size`; the CSS reads `--size-icon-*`. The `<svg>` drops `width` and `height`. `FilledIcon` is `m`. The doc comment says 20px.                                                                                                                                                                               |
| `app/components/foundation/Wordmark.tsx`, `Wordmark.module.css`                   | changed       | `NAME` keys `s`, `m`, `l`; default `l`. The `<img>` drops `width`, `height` and `style`; the CSS reads `--size-wordmark-*`.                                                                                                                                                                                                         |
| `app/components/overlays/Modal.tsx`, `Dialog.tsx`, `Sheet.tsx`                    | changed       | `ModalClose` loses `iconSize` and draws `m`.                                                                                                                                                                                                                                                                                        |
| The other callers of Spec item 2                                                  | changed       | Each passes a step name: 14 and 16 → `s`, 18 and 20 → `m`, 24 and 28 → `l`. `Button` `ICON_SIZE` holds names.                                                                                                                                                                                                                       |
| `features/map/components/DateDock.tsx`, `DateDock.module.css`                     | changed       | The chevron `<svg>` reads `--size-icon-s`.                                                                                                                                                                                                                                                                                          |
| `features/map/components/Legend.tsx`, `Legend.module.css`                         | changed       | The 3 `<svg>` boxes drop `width` and `height`; `drawing` local values give 32 × 12 and 32 × 24. The hatch reads `map.hatch.*`.                                                                                                                                                                                                      |
| The CSS files of Spec list 1                                                      | changed       | Each row as its table says.                                                                                                                                                                                                                                                                                                         |
| `features/map/components/PinFan.module.css`                                       | changed       | `--map-fan-*-width`; `--glyph` reads `--map-pin-size`.                                                                                                                                                                                                                                                                              |
| `app/components/forms/TextAreaField.module.css`                                   | changed       | `--mark-size` reads `--size-icon-m`, so the error gutter is 39px: 11px, the 20px icon and an 8px gap.                                                                                                                                                                                                                               |
| `features/map/layers/pins.ts`, `features/map/icons.ts`                            | changed       | `ICON_SIZE = map.pin.size / GLYPH`; `GLYPH` is exported.                                                                                                                                                                                                                                                                            |
| `features/map/__tests__/layers.test.ts`                                           | changed       | `:145` reads `map.pin.size / 24`.                                                                                                                                                                                                                                                                                                   |
| Tests that pin a size                                                             | changed       | `Icon.test.tsx`, `Wordmark.test.tsx` (radius cases go), `Modal.test.tsx`, `NoticeCard.test.tsx` (`data-size`), `react-18-cases.tsx` (cards named by step), `hover.test.ts` and `hatch.test.ts` (`map.hatch` holds `period` and `stripe`), `Legend.test.tsx`, `PeopleList.test.tsx` (the column tokens).                             |
| `e2e/gallery-looks.spec.ts`                                                       | changed       | `:1152`: the xs icon is 16px. `:817`: the Wordmark is 44, 36 and 32px, with no radius check (D37). The phone test covers the 7 fields. Two new tests: the icon steps are 16, 20 and 24px, and at a 32px root an icon and the Wordmark are twice their size.                                                                         |
| `lib/design/large-text.json`                                                      | changed       | Only if `e2e/large-text.spec.ts` finds an overlap. The PR names each one.                                                                                                                                                                                                                                                           |
| `design/topics/tokens.md`, `design/topics/map.md`, `design/topics/foundations.md` | changed       | Spec item 7; `foundations.md:72` says "Draw at 16, 20 or 24px".                                                                                                                                                                                                                                                                     |
| `docs/architecture.md`                                                            | changed       | The "Tokens are the one source" row names `map-sizes.mts` and its test.                                                                                                                                                                                                                                                             |
| `design/canvas/project/*.dc.html`                                                 | changed       | Step 7: the boards of Spec items 1, 2 and 9. The tech lead's session builds them: the sandbox cannot start Chromium.                                                                                                                                                                                                                |

`LoadingBar.test.tsx` and `LoadingField` need no change: under D19 the widths stay numbers, and tests are outside the check.

**The JSX size props.** `tsxSizes` visits each JSX attribute `size`, `iconSize`, `width`, `height` or `widths`. It reads the attribute only on a tag that starts with a capital, or on an `<svg>` with no `<svg>` around it. A lower-case SVG tag such as `rect` or `filter` passes. The reader takes the numbers of these values:

- a number literal, or a string that holds only a number with or without `px`;
- each number literal in the branches of a conditional;
- each number literal of the module `const` that a name refers to: the name itself, an element access on it, or a destructured parameter of a `.map()` callback over it.

A size reads as `<n>px` under the attribute name. An entry on the list then reads `width 168px` or `widths 220px`.

## Order of work

1. Write the failing tests of the checks, and paste the lines in the Evidence.
2. Build `groups.mts`, `sizes.mts`, `map-sizes.mts`, `breakpoints.mts`, `dtcg.mts` and `scales.mts`.
3. Add the 13 tokens and `MAP_SHARED`, then run `npm run tokens`.
4. Move the CSS of list 1, then Icon, Wordmark and their callers, then `pins.ts`.
5. Run `npm run sizes` for the 15 entries, and check each one against D19 and D26.
6. Edit the docs and the tests that pin a size.
7. Do steps 2 to 7 of [Changing the design system](../design/CANVAS.md#changing-the-design-system):
   1. The build runs step 2 (`npm run design-system`).
   2. The tech lead, or a local Claude Code session that the tech lead starts, runs steps 3 to 5. The session needs a signed-in account.
   3. Step 6 does not run, because boards show the change.
   4. The same session runs step 7. It edits the boards of Spec items 1, 2 and 9, and then the workflow Design: Render snapshots runs once.
8. Run the checks in AGENTS.md › Commands. The PR lists each board from the Render snapshots run, and takes the `size: accepted` label (D7).

The CI build stops after step 6 and keeps the PR a draft. It asks the tech lead in the PR for step 7.

## Risks

- **An `<svg>` with no size.** If `Icon.module.css` does not load, an icon draws at 300 × 150. The jsdom test reads `data-size`, and the e2e test measures each step in px.
- **New 200% overlaps.** Icons and the Wordmark now grow with text. `e2e/large-text.spec.ts` finds each one. #1210 plans to remove the 200% list, so the PR names each new entry.
- **The `font` split.** A weight keyword (`bold`) or a family name with a digit could read as a size. The split reads a number only in the weight place, the size place or after `/`. A test covers `font: inherit` and `font: 600 14px var(--font-body)`.
- **The board nudges.** The 5 `size="18"` icons on `Fuzzy-date-readings` sit in a `data-own="nudge"` box. At 20px the nudge can be 1px off. The render shows it, and the PR names it.

## Proof

| Acceptance check                                 | Proven by                                                   |
| ------------------------------------------------ | ----------------------------------------------------------- |
| 1 to 4: every property, `font`, `stroke-width`   | `sizes.test.ts`                                             |
| 5: list 1                                        | `sizes.test.ts` on the tracked files                        |
| 6: 15 new entries                                | `sizes.test.ts` (`listProblems`), the PR diff of the list   |
| 7, 10 to 12: JSX props                           | `sizes.test.ts`                                             |
| 8: new `size` tokens refer to a step or `border` | `system.test.ts`                                            |
| 9: the hatch                                     | `sizes.test.ts` on the tracked files; the Legend snapshot   |
| 13: Icon steps                                   | `Icon.test.tsx` (`data-size`), `gallery-looks.spec.ts` (px) |
| 14: 200% growth                                  | `gallery-looks.spec.ts`                                     |
| 15: Wordmark                                     | `Wordmark.test.tsx`                                         |
| 16, 17: map check                                | `map-sizes.test.ts`, `layers.test.ts`                       |
| 18: TS breakpoints                               | `breakpoints.test.ts`                                       |
| 19: 7 fields at 390px                            | `gallery-looks.spec.ts`                                     |
| 20: `calc()`, nested `translate()`               | `sizes.test.ts`                                             |
| 21: token cycle                                  | `dtcg.test.ts`                                              |
| 22, 23: scales                                   | `scales.test.ts`                                            |
| 24: word budgets                                 | `npm run words`                                             |
| 25: screens                                      | `npm run design:check`                                      |
| 26, 27: design system steps                      | The Render snapshots run; the sha256 list in the PR         |
| 28: the checks                                   | The output of each command in the PR                        |

## Out of scope

- An `<img>` or other lower-case HTML tag with a literal size. The Spec reads components and `<svg>` only.
- The Spec's Out of scope list.

## Deviations

- `lengthsIn` reads `N * 1<unit>` for each unit, not only `px` and `rem`. This removes a branch that no input reaches.
- `tokens.md` also drops three duplicate lines (a control-size line, a scales test line and the design-system section) to stay within its budget.
