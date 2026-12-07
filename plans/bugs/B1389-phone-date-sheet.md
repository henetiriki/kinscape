# Plan: B1389: The phone Map date sheet does not match map-phone.jpg

- **Spec:** #1389
- **Requirement IDs:** [MAP-03](../../docs/requirements.md#map-03), [NFR-05](../../docs/requirements.md#nfr-05), [NFR-06](../../docs/requirements.md#nfr-06). Must not break: [MAP-08](../../docs/requirements.md#map-08), [BND-04](../../docs/requirements.md#bnd-04).
- **Status:** approved

## Approach

**Labels.** `DateSlider` gets the prop `labels?: 'all' | 'ends'`, with `'all'` as the default. With `'ends'`, `Years` draws only 1652 and Today. `DateDock` passes `'ends'` when it has `sheet`. The desktop dock passes nothing, so its labels stay as on `main` (check 2). The ticks and the hatches do not change.

**Sheet top.** On `main`, the 20px grabber box holds the handle, and the date row has an 8px top margin. So the handle starts at 16px and the date row at 44px. The new sheet does this:

- The handle is the first child of the sheet, in the flow and `aria-hidden`. It is outside the button. The sheet's 8px top padding puts it at 8px. The 12px `space-gap-s` gap puts the date row at 24px (check 3).
- The grabber button is `position: absolute`, `var(--size-touch)` square, `top: calc(-1 * var(--size-touch) / 2)` and centred. It runs from 22px above the sheet top to 22px below it ([D2](#decisions)). The date row's 44px hit area starts 2px above its 40px box, at 22px, so the two areas touch and do not overlap (checks 5 and 6).
- `.sheet` gets `position: relative` for the button. `--grabber-height`, `--grabber-width`, the negative margin and `.sheetField > * { margin-top }` go.

**Date message.** In the sheet, the callout must end 8px above the grabber's top edge: 30px above the sheet top, 54px above the date row. `.sheetField` sets `--callout-lift: calc(var(--layout-date-callout-lift) + (var(--size-touch) - var(--size-control)) / 2)`. That is 52px plus the 2px that the row's hit area adds above the row (check 8).

**Credits.** The sheet is a stacking context after the credits line in the dock slot, so the grabber paints over the credits on `main`. `PhoneCredits` gets `position: relative; z-index: var(--z-furniture)`, so a credits control takes a tap where it overlaps the grabber (check 7).

**Collapsed height.** `layout.phone.sheet-collapsed` refers to `{scale.length.400}` (128px). `MapLayout`, the overlay, the Layers button and `layout.phone.date-message-bottom` (now 140px) read the token, so they follow it with no code change (check 4).

The token, `design/topics/components.md`, `BottomSheet` and `DateDock` are design system inputs. Steps 2 to 7 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system) apply. No board needs an edit: each changed board mounts `KinScape.DateDock`, and `map-phone.jpg` draws its own sheet.

## Decisions

**D2 · The grabber's button box** · Decides: Tech lead

The focus ring draws on the button box. On `main` it is a 60 × 20px box around the handle. The gallery hit-area test probes 21px from the box centre, so the box must be centred on the 44px hit area.

- **A.** The button is the 44 × 44px hit area itself, centred on the sheet's top edge. The focus ring is a 44px square, half above the sheet, with the handle in its lower half. Cost: none.
- **B.** The button is 44 × 24px, from 12px above the sheet top to 12px below it, with the `hitArea` composition for the 44px. The ring is smaller, but its bottom edge cuts across the handle at 8 to 12px. Cost: one more custom property and an override of `hitArea`'s `top`.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Hide the year labels with a phone media query: a tablet-width dock would lose them too, and jsdom cannot test it.
- Keep the handle in the button and offset only the hit area: the gallery test probes from the box centre, so it fails (Must not break 6).

## Files that change

| File                                                                                      | New / changed | What                                                                                                                                       |
| ----------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `features/map/components/DateSlider.tsx`                                                  | changed       | The `labels` prop; the doc comment.                                                                                                        |
| `features/map/components/__tests__/DateSlider.test.tsx`                                   | changed       | `'ends'` draws only "1652" and "Today", in order.                                                                                          |
| `features/map/components/DateDock.tsx`                                                    | changed       | The sheet passes `labels='ends'`.                                                                                                          |
| `features/map/components/DateDock.module.css`                                             | changed       | `.sheetField` lift; the row margin goes; the comments.                                                                                     |
| `features/map/components/__tests__/DateDock.test.tsx`                                     | changed       | Check 1 on the expanded sheet; check 2 on the dock with a last day in 2026.                                                                |
| `app/components/overlays/BottomSheet.tsx`                                                 | changed       | The handle leaves the button.                                                                                                              |
| `app/components/overlays/BottomSheet.module.css`                                          | changed       | The sheet and grabber of the Approach.                                                                                                     |
| `app/components/overlays/__tests__/BottomSheet.test.tsx`                                  | changed       | The first two tests check the CSS that this plan replaces. They check the new rules.                                                       |
| `features/map/components/MapShell.module.css`                                             | changed       | `.credits` stacks above the sheet.                                                                                                         |
| `features/map/components/Credits.module.css`                                              | changed       | The comment on the phone text and the callout.                                                                                             |
| `design/kinscape.tokens.json`                                                             | changed       | `layout.phone.sheet-collapsed` refers to `{scale.length.400}`.                                                                             |
| `app/tokens.css`, `design/tokens.generated.ts`                                            | changed       | `npm run tokens`.                                                                                                                          |
| `lib/design/__tests__/design.test.ts`                                                     | changed       | `sheet-collapsed` 400 and 128px; `date-message-bottom` 140px.                                                                              |
| `lib/design/__tests__/heights.test.ts`                                                    | changed       | The `--grabber-height` row and the grabber-sum exception go.                                                                               |
| `design/topics/components.md`                                                             | changed       | Phone date sheet: 128px collapsed; the slider labels only 1652 and Today; the grabber's hit area is centred on the sheet's top edge.       |
| `e2e/map-phone.spec.ts`                                                                   | changed       | The 152px test reads 128. The message test reads 30px above the sheet. New tests for checks 3, 5, 6 and 7 (a 320 × 844 block for check 7). |
| `e2e/gallery-looks.spec.ts`                                                               | changed       | The toast test title says 140px, not 164px. Its assertion reads the token.                                                                 |
| `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION` | changed       | Design steps 4 and 5.                                                                                                                      |
| `design/source/`, `design/*.jpg`, `design/cards/`                                         | changed       | The render workflow.                                                                                                                       |
| `plans/bugs/B1389-phone-date-sheet.md`                                                    | new           | This plan.                                                                                                                                 |

## Order of work

1. Write the tests of checks 1, 3 to 8 and the changed tests. See each fail on the behaviour. Paste the failing lines in the PR.
2. Change `DateSlider` and `DateDock`. Then change `BottomSheet`, the credits and the token, and run `npm run tokens`. Then change `components.md`.
3. Run `npm run design-system` (design step 2).
4. CI build: keep the PR a draft and ask in the PR for steps 5 to 7 ([design-system rule](../../.claude/rules/topics/scope.md#design-system)).
5. A local session that the tech lead starts runs `/publish-design-system`, "Updating the install" and "Refreshing the canvas copy" (design steps 3 to 5).
6. Design step 7 edits no board. The session runs Design: Render snapshots once.
7. Compare each JPG with `origin/main` (`cmp`). `map-phone.jpg` and `map-desktop.jpg` keep their bytes.
8. Run the [Commands](../../AGENTS.md#commands) checks. Do the ready check. Write the PR body.

## Risks

- **More boards change than the Bug lists.** `Map-phone-states.dc.html` mounts the collapsed sheet in `map-loading-phone`, `map-empty-tree-phone`, `map-empty-date-phone`, `map-districts-phone` and `map-offline-phone`. These five change too. A panel covers the sheet in `map-phone-layers`, `map-phone-filters` and `map-sources-phone` (B1071), so they keep their bytes.
- **The credits take the bottom 4px of the date message.** The credits buttons' hit areas reach 34px above the sheet. The message ends at 30px. The e2e tap test taps 8px inside the message, so it still passes. Text never overlaps: the credits line ends 4px above the sheet.
- **The `BottomSheet` card clips the grabber.** It reaches 22px above the sheet. If the card image cuts it, its state in `lib/design/states.mts` gets `pad`. Read `BottomSheet-*.png` after step 6.
- **200% text.** The collapsed date row ends at 128px, which is the sheet height. `e2e/large-text.spec.ts` checks it.

## Proof

| Acceptance check                                   | Proven by                                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1. Phone labels 1652 and Today                     | `DateDock.test.tsx`, `DateSlider.test.tsx`                                                                     |
| 2. Desktop labels                                  | `DateDock.test.tsx`; `DateSlider.test.tsx` "labels 1652, every 50th year and Today, but not a year at the end" |
| 3. Handle 8px, date row 24px                       | `e2e/map-phone.spec.ts`, collapsed and expanded                                                                |
| 4. 128px collapsed                                 | `e2e/map-phone.spec.ts`; `design.test.ts`                                                                      |
| 5. Tap 21px above toggles; 44 × 44px               | `e2e/map-phone.spec.ts`                                                                                        |
| 6. 1px above Back, the field and Forward           | `e2e/map-phone.spec.ts` (`elementFromPoint`)                                                                   |
| 7. Credits take the tap at 320px                   | `e2e/map-phone.spec.ts`, 320 × 844                                                                             |
| 8. Message 8px clear                               | `e2e/map-phone.spec.ts` message test                                                                           |
| Must not break: MAP-03 range, steps, Shift         | `DateSlider.test.tsx` Shift tests; `e2e/map-phone.spec.ts` "expanding shows the slider…"                       |
| Must not break: MAP-08 ticks                       | `DateSlider.test.tsx` "draws a tick at each epoch…"                                                            |
| Must not break: BND-04 hatches                     | `DateSlider.test.tsx` "draws a hatched span…"                                                                  |
| Must not break: NFR-05 look-up                     | `BottomSheet.test.tsx` expand and collapse tests; `e2e/pins.spec.ts`                                           |
| Must not break: NFR-06 keyboard                    | `e2e/map-phone.spec.ts` "the keyboard reaches Layers, the grabber…"                                            |
| Must not break: #947, #988 hit areas               | `e2e/gallery-looks.spec.ts` "each control under 44px…"                                                         |
| Must not break: message tap, map centre            | The two named tests of `e2e/map-phone.spec.ts`                                                                 |
| Must not break: desktop labels, drop near Today    | `DateSlider.test.tsx` "drops a year label…"; `cmp` of `map-desktop.jpg`                                        |
| Must not break: boards, `map-phone.jpg`, 200% text | Step 7; `e2e/large-text.spec.ts`                                                                               |

## Out of scope

- The desktop dock at tablet widths.

## Deviations

- The credits wrapper does not get `position: relative` and `z-index`. The phone credits are a `<p>` that can wrap, and a raised wrapper covers its whole box, also the empty space above the sheet. The `.credits button` rule gets `z-index: var(--z-furniture)` instead. The text stays below the sheet and the message.
- Big: check 7 cannot happen in the app. The phone credits are right-aligned text that wraps, and the `Attributions` button is its last word, at x 187 or more at 320px. The grabber's hit area ends at x 182, so no credits button overlaps it, at any phone width. The 344px figure of the Bug fits the one-line desktop credits. The e2e test at 320 × 844 proves what holds: the grabber takes a tap under the credits text, and `Attributions` stacks above the sheet in its own hit area.
- The render also changed `map-account-menu-phone-proposed.jpg`, which the Risks do not list. It mounts the collapsed sheet. `map-phone.jpg` and `map-desktop.jpg` keep their bytes.
- The grabber centres with `left: calc(50% - var(--size-touch) / 2)`, not `translateX(-50%)`. The snapshot export refuses the `matrix()` that a transform computes to.
- `components.md` also drops "as the phone Pin popup sits" from the Phone tap line, to stay inside its word budget.
- The e2e rows are built. No local browser run was possible (Docker was out of reach of the session), so the CI `e2e` job is the proof of checks 3 to 8.
