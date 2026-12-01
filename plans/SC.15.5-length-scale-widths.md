# Plan: SC.15.5: Widths and large heights take steps of a length scale, and a typed token needs a reason

- **Spec:** #1265
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

Add `scale.length` with the settings of Spec item 1. `npm run tokens` writes its 16 steps through the existing `ratio` mode, so `scales.mts` does not change. Move each token of Spec item 2 to its step, reference or sum. Then point the local values, literals and loading bars of items 3 and 4 at tokens. A new check, `typedTokenProblems`, fails a typed px `size` or `layout` token that has no reason label. It sits beside `spacingTokenProblems`, and `design.test.ts` runs both. The design system steps follow, because the tokens and the `LoadingBar` control change.

`LoadingBar` takes `width: 'xs' | 's' | 'm' | 'l'`. It sets `data-width`, and `LoadingBar.module.css` maps each name to `var(--size-loading-<name>)`. This follows the "Variants are data attributes" pattern. `LoadingField` types `widths` from `ComponentProps<typeof LoadingBar>['width']`, so it needs no new type.

## Alternatives considered

- An inline `style={{ width: 'var(--size-loading-m)' }}` in `LoadingBar`. It works, but it breaks the data-attribute pattern of `docs/patterns/components.md`.
- The new check in `spacing.mts`. That file holds the spacing rule alone. A new module keeps one rule per file. `spacing.mts` imports the nudge label from the new module, so one file defines the label.

## Files that change

| File                                                                                                                                                          | New / changed | What                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/kinscape.tokens.json`                                                                                                                                 | changed       | `scale.length` (item 1). Each row of item 2. `notice-width-l` and `list-width` go. The 3 new `layout` tokens and the 4 `size.loading-*` tokens. The 4 `$description`s of item 5, and `sign-in.hero` says "Width"                                                                                   |
| `app/tokens.css`, `design/tokens.generated.ts`                                                                                                                | changed       | Written by `npm run tokens`                                                                                                                                                                                                                                                                        |
| `lib/design/typed.mts`                                                                                                                                        | new           | `typedTokenProblems`: each `size` or `layout` token with a typed px `$value`, no sum and no reason label. One message names each token. It exports the label list and `typedDimensions`                                                                                                            |
| `lib/design/spacing.mts`                                                                                                                                      | changed       | Reads the "A nudge:" label and `typedDimensions` from `typed.mts`                                                                                                                                                                                                                                  |
| `lib/design/__tests__/typed.test.ts`                                                                                                                          | new           | Fails each case: no label, an unknown label, a nested token. Passes each of the 4 labels, a sum, a reference and a token outside `size` and `layout`                                                                                                                                               |
| `lib/design/__tests__/design.test.ts`                                                                                                                         | changed       | Runs `typedTokenProblems(source)`. Tests the `scale.length` steps 76 to 1020. Test `:313-332`: rem only for a reference to a rem `scale` step. Test `:334-350`: allows `-2 *`. `SUMS`: `dock-left` 352 and `person-list-empty`. `:555-576`: the new literals. A test for each row of items 2 and 3 |
| `lib/design/__tests__/system.test.ts`                                                                                                                         | changed       | 236 tokens, 60 `layout` tokens, the new `layoutPx` values                                                                                                                                                                                                                                          |
| `lib/design/__tests__/cards.test.ts`                                                                                                                          | changed       | `SOURCES_BOX` `calc()`, the `360px` sheet box                                                                                                                                                                                                                                                      |
| `lib/design/states.mts`                                                                                                                                       | changed       | Item 3 rows. `SHEET_BOX` (`:177`) reads `$value.value` of `phone-sample`, which becomes a reference, so it becomes `'var(--layout-phone-sample)'`, as `PANEL_BOX`. The LoadingBar and LoadingField states take step names. The comments of `:173,176,179,788`                                      |
| `lib/design/off-token-sizes.json`                                                                                                                             | changed       | The 15 width entries go (`npm run sizes`)                                                                                                                                                                                                                                                          |
| `app/components/actions/Segmented.module.css`, `Tabs.module.css`, `PickerRow.module.css`, `RelationshipRow.module.css`                                        | changed       | Item 3 rows. `--seg-min` and `--count-min` lose `/* local: shape */`, because they hold no literal                                                                                                                                                                                                 |
| `app/components/overlays/Popup.module.css`, `app/components/forms/TextField.module.css`                                                                       | changed       | Item 3 rows                                                                                                                                                                                                                                                                                        |
| `app/components/feedback/LoadingBar.tsx`, `LoadingBar.module.css`, `LoadingField.tsx`                                                                         | changed       | Step names (item 4)                                                                                                                                                                                                                                                                                |
| `app/components/overlays/PinPopup.tsx`, `features/people/components/PinForm.tsx`                                                                              | changed       | Item 4 rows                                                                                                                                                                                                                                                                                        |
| `app/components/feedback/NoticeCard.module.css`, `app/components/layout/ColumnLayout.module.css`                                                              | changed       | Read `notice-width` and `content-width`                                                                                                                                                                                                                                                            |
| `app/components/feedback/__tests__/LoadingBar.test.tsx`, `app/components/feedback/__tests__/LoadingField.test.tsx`, `lib/design/__tests__/react-18-cases.tsx` | changed       | Step names, and `data-width` in place of `style.width`                                                                                                                                                                                                                                             |
| `app/components/layout/__tests__/SignInLayout.test.tsx`, `app/components/layout/__tests__/ColumnLayout.test.tsx`                                              | changed       | New values; `list-width` goes                                                                                                                                                                                                                                                                      |
| `e2e/dialog.spec.ts`, `e2e/date-dock.spec.ts`, `e2e/gallery-looks.spec.ts`                                                                                    | changed       | 724, 360, 512 and 264, 360                                                                                                                                                                                                                                                                         |
| `e2e/hits.ts`                                                                                                                                                 | changed       | `hitsControl` scrolls the point into view sideways, as it does up and down                                                                                                                                                                                                                         |
| Comments of item 7                                                                                                                                            | changed       | Each names the new width                                                                                                                                                                                                                                                                           |
| `design/topics/tokens.md`                                                                                                                                     | changed       | Item 6 lines                                                                                                                                                                                                                                                                                       |
| `design/topics/layout.md`, `components.md`, `feedback.md`                                                                                                     | changed       | Item 7 lines, with the same word counts                                                                                                                                                                                                                                                            |
| `design/canvas/project/Map-add-pin.dc.html`                                                                                                                   | changed       | Item 4 board lines. Step 7 only                                                                                                                                                                                                                                                                    |

## Order of work

1. Test first: `typed.test.ts` and the item 2 tests in `design.test.ts`. See them fail on the behaviour.
2. Add `scale.length` and the token rows. Run `npm run tokens`.
3. Add `typed.mts`. Change the labels.
4. Change the CSS, the components, `states.mts` and the tests. Run `npm run sizes`.
5. Change the docs and the comments.
6. Run the checks of `AGENTS.md` › Commands.
7. Run `npm run design-system` (step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system)).
8. The CI build agent stops here. It asks in the PR and keeps the PR a draft.
9. The tech lead, or a local Claude Code session that the tech lead starts, runs steps 3 to 5. The session needs a signed-in account.
10. The same person or session runs step 7: the `Map-add-pin.dc.html` edit, `npm run design:export`, the publish and the workflow Design: Render snapshots.

## Risks

- **Size.** About 1,560 lines against `CAP` 660 (`scripts/pr-checks.mts:17`). D11 B accepts it. A collaborator sets `size: accepted` on the PR.
- **Missed readers.** A `var()` of a gone token names no variable, and no unit test fails. Before step 6, run `git grep -E "notice-width-l|list-width" -- ":!plans"`. Expect only generated design-system copies, which step 3 rewrites.
- **200% text.** The px widths stay put while text grows. `e2e/large-text.spec.ts` and `lib/design/large-text.json` (`[]`) catch an overlap.
- **Snapshots.** Many screens move by a few px. The workflow renders new snapshots. `npm run design:check` proves them.

## Proof

| Acceptance check                                       | Proven by                                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| `scale.length` settings, steps 76 to 1020px            | `design.test.ts` new test; `scaleProblems`                                  |
| Each row of items 2, 3 and 4                           | `design.test.ts` new tests; `LoadingBar.test.tsx`; `LoadingField.test.tsx`  |
| `notice-width-l` and `list-width` gone                 | `design.test.ts` new test; `ColumnLayout.test.tsx`; the `git grep` of Risks |
| `off-token-sizes.json` holds no width of items 3 and 4 | `sizes.test.ts`                                                             |
| A typed px token with no label fails                   | `typed.test.ts`; `design.test.ts`                                           |
| A `size` token is rem only for a rem `scale` step      | `design.test.ts:313-332`                                                    |
| 200% text                                              | `npm run e2e` (`large-text.spec.ts`)                                        |
| `tokens.md` lines, no budget change                    | Review; `npm run words`                                                     |
| `npm run design:check` on new snapshots                | The workflow Design: Render snapshots, then `npm run design:check`          |
| Steps 2 to 7 done                                      | PR comments of the tech lead's session                                      |
| sha256 of `canvas/project/ds/kinscape/`                | Step 4.6 report                                                             |
| Checks of `AGENTS.md` › Commands                       | CI                                                                          |

## Out of scope

- Shapes, frames, `data-own` marks and the gallery frames: #1266.
- `MapPinCountScreen.tsx` entries and `line-heading`: #1210.

## Deviations

- `LoadingBar` types `width` as `'l' | 'm' | 's' | 'xs'`. Lint sorts the union members. The set is the same.
- `design/topics/layout.md` says all three `ColumnLayout` columns are `layout.content-width` wide. The line is 4 words shorter.
- `states.mts` gives the sheet box as `var(--layout-phone-sample)`, so `cards.test.ts` expects that text, not `360px`.
- The guard test of `design.test.ts` names `notice-width-l` and `list-width`, so one test does name them.
- Big: `e2e/hits.ts` is not in the plan. `hitsControl` scrolled the point into view up and down only. The 8px narrower `size.date-field` leaves the DateDock "5" speed segment flush with the right edge of a 390px viewport. Then the point 21px right of its centre is outside the viewport, and `elementFromPoint` returns `null`. The test "each control under 44px tall or wide keeps a 44px hit area" (`gallery-looks.spec.ts`) fails for 3 DateDock cards. The hit area is correct. The tech lead chose this fix. Other reading: leave the test red.
- The `PersonRow` card is 1032px wide in `states.mts` and `cards.test.ts`, not 992px. Each row is 20px wider, so two rows need 40px more to sit side by side. The frame is a gallery value (#1266).
- Step 7.2 of Changing the design system (the local `npm run design:export`) did not run. Chromium cannot start in the session. The workflow Design: Render snapshots ran the export and passed.
- `lib/design/typed.mts` also exports `typedDimensions`. It lists the typed `dimension` tokens of some groups. `typedTokenProblems` and `spacingTokenProblems` both call it.
