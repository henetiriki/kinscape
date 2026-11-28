# Plan: SC.13.1: Screens hold at 200% text, and shared sizes get names

- **Spec:** #1211
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The 200% check skips 390px for a set of desktop-only states (D2). Two layout fixes then clear the five other entries, so `lib/design/large-text.json` becomes `[]` (D3). Each SC.2 entry outside _Stays_ moves to a token, a `calc()` of tokens or a local value, by the kind table (D4 to D14). `npm run tokens` writes the 20 new tokens to `app/tokens.css` and `design/tokens.generated.ts`. `lib/design/sizes.test.ts` and `literals.test.ts` prove that no literal is left, and `npm run sizes` rewrites the list. The design system steps and Design: Render snapshots then refresh the cards, the boards and the snapshots.

## Decisions

**D1 · The `TextLink` anchor entries** · Decides: Tech lead

`TextLink.test.tsx` asserts the exact `padding-block` and `margin-block` text of `.anchor`, and the plan did not list it.

- **A.** Add `app/components/actions/__tests__/TextLink.test.tsx` to Files that change. `.anchor` takes the local values `--line-box: 1em` and `--pad-step: 1px`, each with the reason `shape`. The test reads the new text. `off-token-sizes.json` then holds only _Stays_.
- **B.** Keep the 2 entries on the list. The list holds 8 entries, not only _Stays_.

**Answer: A** (Tech lead)

**D2 · The owner of the `MapPinCountScreen.tsx` entries** · Decides: Tech lead

#1202 (SC.9.1) is closed. It left the five inline sizes of `app/screens/map-pin-count/MapPinCountScreen.tsx` on the SC.2 list, and no open issue named them.

- **A.** SC.16 (#1210) takes them as a candidate. This Spec changes no code for them.
- **B.** This Spec moves them to local values. The diff grows by about 10 lines, and the _Stays_ list changes.
- **C.** A new Chore takes them.

**Answer: A** (Tech lead). The build added the candidate to #1210 and the `ProgressBar` line to #1208 (D13).

## Alternatives considered

- A `Set<keyof typeof states>` type for the desktop-only set: `states` is a `Record<string, …>`, so the type checks nothing. A Playwright test checks the names.
- A `NoticeCard` spacer element in the markup: a `::before` spacer changes no markup, so `NoticeCard.test.tsx` and its three React 18 cases stay as they are.

## Files that change

| File                                                                                                          | New / changed | What                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/design-states.ts`                                                                                        | changed       | Export `DESKTOP_ONLY`, a `Set` of the 21 states of Behaviour.                                                                                                                                                                                                                                                                                                                                            |
| `e2e/large-text.spec.ts`                                                                                      | changed       | A screen with a state in `DESKTOP_ONLY` runs at `SIZES[0]` (1440) only. New test: each name of `DESKTOP_ONLY` is a key of `states`.                                                                                                                                                                                                                                                                      |
| `lib/design/large-text.json`                                                                                  | changed       | `[]`.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `app/components/feedback/NoticeCard.module.css`                                                               | changed       | `.actions::before` is the spacer: `flex: 0 0 calc(var(--space-inset-2xl) - var(--space-gap-xs))`, in place of the `padding-left`. Each action takes `white-space: normal`, `height: auto`, `min-height: var(--size-control-s)` and `padding-block: var(--space-inset-2xs)`. The phone rules and `[data-phone]` take `min-height: var(--size-touch)`. `[data-phone]` width: `var(--layout-phone-sample)`. |
| `features/people/components/PersonField.tsx`                                                                  | changed       | `closeOnScroll` returns early if the field (`wrap`) or the list holds the scroll target.                                                                                                                                                                                                                                                                                                                 |
| `features/people/components/__tests__/PersonField.test.tsx`                                                   | changed       | New test (NFR-05): a scroll on the input keeps the list open; a scroll on `document` closes it.                                                                                                                                                                                                                                                                                                          |
| `design/kinscape.tokens.json`                                                                                 | changed       | 17 `layout` tokens, `size.handle-height` (4px), `size.row-xl` (60px), `motion.autofill-hold` (600000s), each with a `$description`.                                                                                                                                                                                                                                                                      |
| `app/tokens.css`, `design/tokens.generated.ts`                                                                | changed       | Written by `npm run tokens`.                                                                                                                                                                                                                                                                                                                                                                             |
| `Divider`, `Menu`, `PageHeader`, `DateDock`, `SearchBar`, `ZoomControls` `.module.css`                        | changed       | Hairline: `var(--border-hairline)`.                                                                                                                                                                                                                                                                                                                                                                      |
| `BottomSheet`, `Dialog`, `PinPopup`, `Popup`, `Sheet` `.module.css`                                           | changed       | Handle: `var(--size-handle-height)`. `Dialog`: padding `var(--space-inset-2xl)`, `max-height: calc(100dvh - var(--layout-dialog-gap))`. `Sheet`: `calc(100dvh - var(--layout-sheet-gap))`. `Popup`: `.chain` `var(--space-inset-2xs)`, `.pin` `var(--layout-popup-pin-min)`. `BottomSheet` `.grabber` 64px: local `shape`.                                                                               |
| `PersonRow`, `Toast`, `PersonRelationships` `.module.css`                                                     | changed       | `var(--size-row-xl)`. `PersonRow` gaps: `var(--space-gap-2xs)`.                                                                                                                                                                                                                                                                                                                                          |
| `Alert`, `PinPopup`, `Tabs`, `Credits`, `SignInHero`, `SourcesDialog` `.module.css`                           | changed       | The space steps of the kind table: gap and inline margin take `space.gap`, padding takes `space.inset`.                                                                                                                                                                                                                                                                                                  |
| `ClickPopup`, `Credits`, `SourcesDialog`, `PeopleList`, `PersonField`, `PersonForm`, `DateDock` `.module.css` | changed       | `var()` of the layout token of each row of the layout table.                                                                                                                                                                                                                                                                                                                                             |
| `app/components/forms/TextField.module.css`                                                                   | changed       | `11px`: `calc(var(--space-inset-s) - var(--border-emphasis) + var(--border-hairline))`. `9px`: `calc(var(--space-inset-s) - var(--border-emphasis) - var(--border-hairline))`. `-10px`: `calc(var(--border-emphasis) - var(--space-inset-s))`. `-1px`, `-2px`: `calc(-1 * var(--border-hairline))`, `calc(-1 * var(--border-emphasis))`. Autofill: `var(--motion-autofill-hold)`.                        |
| `app/components/forms/TextAreaField.module.css`                                                               | changed       | `--mark-size: 18px; /* local: shape */` beside `--mark-top`. `right` takes the 11px `calc()`. Gutter: `calc(<the 11px calc> + var(--mark-size) + var(--space-gap-xs))`.                                                                                                                                                                                                                                  |
| `DateText`, `DateSlider`, `ProgressBar`, `TextLink` `.module.css`                                             | changed       | Local values with the reason `shape`. `ProgressBar` `border-radius` stays.                                                                                                                                                                                                                                                                                                                               |
| `app/components/actions/__tests__/TextLink.test.tsx`                                                          | changed       | The anchor rules read `--line-box` and `--pad-step` with the reason `shape`. The test compares the text without white space, because the formatter wraps the declarations (D1).                                                                                                                                                                                                                          |
| `features/map/components/Panel.tsx`, `Panel.module.css`                                                       | changed       | `gap?: 'm' \| 'l'`, default `'l'`. `.body[data-gap='m']` takes `var(--space-gap-m)`.                                                                                                                                                                                                                                                                                                                     |
| `features/map/components/MapShell.tsx`, `app/screens/map-frame.tsx`                                           | changed       | The Layers tab passes `gap='m'`.                                                                                                                                                                                                                                                                                                                                                                         |
| `lib/design/states.mts`                                                                                       | changed       | Layers case `gap: 'm'`, Filters case `'l'`. `SHEET_BOX` is `layout['phone-sample']` from `design/tokens.generated.ts`. `SOURCES_BOX` is `'696px'`: 760px less the 32px `Dialog` padding on each side (D4).                                                                                                                                                                                               |
| `lib/design/__tests__/react-18-cases.tsx`                                                                     | changed       | The two `Panel` cases pass `'m'` and `'l'`.                                                                                                                                                                                                                                                                                                                                                              |
| `features/map/components/__tests__/Panel.test.tsx`                                                            | changed       | The default `data-gap` is `'l'`; `gap='l'` in place of `20`.                                                                                                                                                                                                                                                                                                                                             |
| `app/components/forms/__tests__/TextField.test.tsx`                                                           | changed       | The autofill rule reads `var(--motion-autofill-hold)`. New assertion: `motion['autofill-hold']` is `600000s`.                                                                                                                                                                                                                                                                                            |
| `lib/design/__tests__/system.test.ts`                                                                         | changed       | Layout count 41 → 58. New test: each token of the layout table has its px value.                                                                                                                                                                                                                                                                                                                         |
| `lib/design/__tests__/cards.test.ts`                                                                          | changed       | The `SourcesList` box is `696px`. New assertion: the `list` state box equals `layout['phone-sample']`.                                                                                                                                                                                                                                                                                                   |
| `e2e/gallery-looks.spec.ts`                                                                                   | changed       | New tests at the default text size: the field compensations have their `main` px values; the `TextAreaField` gutter is 37px; the `Sheet` at 390 × 844 has a 760px `max-height`.                                                                                                                                                                                                                          |
| `e2e/map-desktop.spec.ts`                                                                                     | changed       | New test (NFR-05): the open Layers panel body has a 16px gap.                                                                                                                                                                                                                                                                                                                                            |
| `lib/design/off-token-sizes.json`                                                                             | changed       | Only the 6 entries of _Stays_ (`npm run sizes`).                                                                                                                                                                                                                                                                                                                                                         |
| `design/topics/tokens.md`                                                                                     | changed       | Units: a state in `DESKTOP_ONLY` runs at 1440px only. Names: a `layout` token can hold a size of one use. Direct readers: `lib/design/states.mts` under "Scripts that build files". Cuts in Units keep the file within 860 words.                                                                                                                                                                        |
| `design/canvas/project/Map.dc.html`                                                                           | changed       | `gap: tabs.filtersOn ? 'l' : 'm'`.                                                                                                                                                                                                                                                                                                                                                                       |
| `design/canvas/project/Map-add-pin.dc.html`, `Map-credits-narrow.dc.html`, `Map-pin-count.dc.html`            | changed       | `gap: 'm'`.                                                                                                                                                                                                                                                                                                                                                                                              |
| `design/canvas/project/ds/`, `canvas.json`, `VERSION`, `design/source/`, `design/*.jpg`, `design/cards/`      | changed       | Written by the design system steps and Design: Render snapshots.                                                                                                                                                                                                                                                                                                                                         |

`e2e/gallery-looks.spec.ts` pins no gap or padding of the kind table. Its 30px `NoticeCard` test stays as it is.

## Order of work

1. Add the tokens. Run `npm run tokens`.
2. Change each CSS module by the kind table, then `Panel` and its callers. Run `npm run sizes`.
3. Write the `PersonField` test, and see it fail on the open list. Fix `closeOnScroll`.
4. Change the `NoticeCard` actions.
5. Add `DESKTOP_ONLY` and the spec change. Set `lib/design/large-text.json` to `[]`. Run `npm run e2e -- e2e/large-text.spec.ts`.
6. Change `states.mts`, the tests and `tokens.md`.
7. Run the checks of AGENTS.md › Commands.
8. Add a `ProgressBar` line to the Behaviour of #1208 (D13).
9. Design system steps (_Issue text_ of [Changing the design system](../design/CANVAS.md#changing-the-design-system)):
   1. Step 2: run `npm run design-system`.
   2. Steps 3 to 5: a local Claude Code session that the tech lead starts runs them. The session needs a signed-in account.
   3. Step 7: the same session edits the four `Panel` boards, then runs Design: Render snapshots once.
   4. Run `npm run design:check`. If a board that draws a value of the kind table fails, that session edits the board (Constraints). The PR lists each board edit.

## Risks

- About 960 changed lines, over the cap of 660. The tech lead adds `size: accepted` (D1).
- A field compensation is now in rem, so it grows at 200% text. The `main` px values hold at the default text size only. The gallery test reads them there.
- A new token can equal a literal elsewhere. Only the converted rules hold 4px or 60px in a size property, so `literals.test.ts` stays green.
- A check can reject a `motion` duration that does not refer to `scale.duration`. If `design.test.ts` fails on it, the build reports it as a "Big:" line.
- The 22 desktop-only screens lose their 390px run. The 8 phone screens keep it.

## Proof

| Acceptance check                                    | Proven by                                                        |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| Each screen at 1440 and 390 holds at 200%           | `e2e/large-text.spec.ts`                                         |
| A desktop-only state runs at 1440 only              | `e2e/large-text.spec.ts` (the test titles)                       |
| Each desktop-only name is a key of `states`         | the new test in `e2e/large-text.spec.ts`                         |
| `large-text.json` is `[]`                           | the file; `e2e/large-text.spec.ts`                               |
| The SC.2 list holds only _Stays_                    | `lib/design/__tests__/sizes.test.ts`                             |
| Each off-scale space uses its step and role         | `sizes.test.ts`, `literals.test.ts`; review of each rule         |
| The field compensations keep their px               | `e2e/gallery-looks.spec.ts`                                      |
| The `Panel` `gap` type and default; no `14` or `20` | `npm run typecheck`, `Panel.test.tsx`, `git grep`                |
| The live Layers panel gap is 16px                   | `e2e/map-desktop.spec.ts`                                        |
| `NoticeCard` buttons are 30px                       | `e2e/gallery-looks.spec.ts` (existing test)                      |
| The Person list on a scroll                         | `PersonField.test.tsx`                                           |
| The `TextAreaField` gutter is 37px                  | `e2e/gallery-looks.spec.ts`; `npm run sizes` lists `--mark-size` |
| The layout tokens                                   | `system.test.ts`; `sizes.test.ts`                                |
| `SHEET_BOX` comes from `layout.phone-sample`        | `cards.test.ts`                                                  |
| The `Sheet` is 760px at 390 × 844                   | `e2e/gallery-looks.spec.ts`                                      |
| The autofill rule and token                         | `TextField.test.tsx`                                             |
| Each screen passes `npm run design:check`           | the `design` job after Design: Render snapshots                  |
| The checks and the 860-word budget                  | AGENTS.md › Commands; `npm run words`                            |
| The design system steps                             | the step 9 commits and the workflow run                          |
| The canvas copy sha256                              | step 4.6 of Updating the install                                 |

## Out of scope

- The 200% list file, the code that reads it, and the SC.2 list file: SC.16 (#1210).
- The `ProgressBar` rounding: SC.14 (#1208).
- The five inline sizes of `MapPinCountScreen.tsx`: SC.16 (#1210) takes them (D2).

## Deviations

- A local session built the four `design/canvas/project/Map*.dc.html` board rows and ran design system steps 3 to 7 and Design: Render snapshots. That session has no browser, so it did not run `npm run design:check`. The CI `design` job runs it when the PR leaves the draft state.
- `lib/design/states.mts` reads `design/kinscape.tokens.json`, not `design/tokens.generated.ts`: lint bars a `.ts` import in a `.mts` file.
- `features/people/components/PersonForm.module.css`: `.dialogActions` wraps. The 32px `Dialog` padding left the "Leave without saving" button 23px too wide at 200% text.
- `design/topics/foundations.md`: a `motion` row for `autofill-hold`. `system.test.ts` requires one row for each motion token.
- `Panel.test.tsx` passes `gap='m'` in the second render, so the test shows a change from the default `'l'`.
