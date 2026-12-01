# Plan: SC.15.6: Each exception is justified, or it moves to a scale

- **Spec:** #1266
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

A new module `lib/design/reasons.mts` holds the one table of item 1. Each row has a name, a typed-token label, the properties that it passes, and a value form: grid px or em, 1px, any value, or none. `local.mts`, `typed.mts`, `spacing.mts` and `sizes.mts` read this table, and lose their own lists. The local-value check walks from each local value to the properties that read it, also through a custom property (D18). It fails each property outside the row of the reason, and each value off the form of the reason. The board check applies the same row to each size of a `data-own` element, and it also applies the map-point rule of D5. The CSS, token and board rows of items 2 to 4 then move to the forms that the Spec gives. The design system steps run last.

## Decisions

The tech lead answered D1 to D22 on the Spec. The plan makes no other choice for the tech lead.

## Files that change

P is `app/components/overlays/`, M is `features/map/components/`, D is `design/canvas/project/`.

| File                                                                                                                                                  | New / changed | What                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/reasons.mts`                                                                                                                              | New           | The reason table of item 1. `reasonFor(name)`, `listedReasons()`, `passes(reason, property, value)`.                                                                                                                                                                                          |
| `lib/design/types.ts`                                                                                                                                 | Changed       | The `Reason` type.                                                                                                                                                                                                                                                                            |
| `lib/design/local.mts`                                                                                                                                | Changed       | `REASONS`, `isListed`, `listedReasons`, `OWN` and the `own:` branch go. A walk from a local value through custom properties to its readers (D18). `spacingProblems` uses the same walk. A new `reasonProblems` fails a reader outside the row, a value off the form, and `frame` in app code. |
| `lib/design/typed.mts`                                                                                                                                | Changed       | Labels from `reasons.mts`. An "A shape:" token off the 4px grid fails.                                                                                                                                                                                                                        |
| `lib/design/spacing.mts`                                                                                                                              | Changed       | `NUDGE` from `reasons.mts`.                                                                                                                                                                                                                                                                   |
| `lib/design/sizes.mts`                                                                                                                                | Changed       | `cssSizes`, `boardOwns` and `boardSizeProblems` use `reasons.mts`. A `data-own` size passes only in its row and form. Under `drawing`, `left` and `top` pass only as a point form (D5, D21).                                                                                                  |
| `lib/design/literals.mts`                                                                                                                             | Changed       | `:60` reads the new reason list.                                                                                                                                                                                                                                                              |
| `scripts/design-export.mts`                                                                                                                           | Changed       | `:1301-1327` reads the new messages.                                                                                                                                                                                                                                                          |
| `design/kinscape.tokens.json`                                                                                                                         | Changed       | The token rows of item 3. `layout.legend-swatch` goes.                                                                                                                                                                                                                                        |
| `app/tokens.css`, `design/tokens.generated.ts`                                                                                                        | Changed       | `npm run tokens`.                                                                                                                                                                                                                                                                             |
| The CSS files of item 2, `DateField.module.css`, `MapPinCountScreen.tsx`                                                                              | Changed       | The rows of item 2, and the comments of item 6.                                                                                                                                                                                                                                               |
| `app/screens/map-pin-count/MapPinCountScreen.module.css`                                                                                              | New           | `--card: 400px`, `--tile: 64px`, `shape` (D14).                                                                                                                                                                                                                                               |
| `lib/design/off-token-sizes.json`                                                                                                                     | Changed       | `[]`.                                                                                                                                                                                                                                                                                         |
| `design/topics/tokens.md`                                                                                                                             | Changed       | The `## Exceptions` table and the cuts of item 5 (D16, D20).                                                                                                                                                                                                                                  |
| `design/topics/components.md`                                                                                                                         | Changed       | `:68`: a 2px edge.                                                                                                                                                                                                                                                                            |
| `design/CANVAS.md`, `design/COMPONENTS.md`                                                                                                            | Changed       | `:115` and `:39` link to `tokens.md` › Exceptions.                                                                                                                                                                                                                                            |
| The D files of item 4                                                                                                                                 | Changed       | The rows of item 4, in step 7 of the design system steps. The `Map.dc.html` popup is `K.PlacedPopup` in an `inset: 0` box, at `x: 863`, `y: 364`: the centre of the selected Pin ring (`Map.dc.html:342`) on the frame.                                                                       |
| `lib/design/__tests__/reasons.test.ts`                                                                                                                | New           | Each row, each form and each failure message.                                                                                                                                                                                                                                                 |
| `lib/design/__tests__/local.test.ts`, `typed.test.ts`, `sizes.test.ts`, `literals.test.ts`, `tokens-page.test.ts`, `design.test.ts`, `system.test.ts` | Changed       | The lines of item 6. `system.test.ts:101`: 240. The `own:` cases fail as an unlisted comment.                                                                                                                                                                                                 |
| `scripts/__tests__/sizes.test.ts`, `literals.test.ts`, `design-export.test.ts`                                                                        | Changed       | The fixtures of item 6 take a grid shape. New cases for a `data-own` size outside its row and a map point.                                                                                                                                                                                    |
| `e2e/design-export.spec.mts`                                                                                                                          | Changed       | `:182,239`: the 28px thumb.                                                                                                                                                                                                                                                                   |
| `BottomSheet.test.tsx`, `SignInHero.test.tsx`                                                                                                         | Changed       | The lines of item 6.                                                                                                                                                                                                                                                                          |

## Order of work

1. Test first: the new `reasons.test.ts` cases and the changed check cases fail on `main`.
2. Write `reasons.mts`, then move `local.mts`, `typed.mts`, `spacing.mts`, `sizes.mts`, `literals.mts` and `design-export.mts` to it. `npm test` then names each CSS line and token of items 2 and 3.
3. Change the tokens (item 3), run `npm run tokens`, then change the CSS and TSX (item 2).
4. Change the docs (items 5 and 6). Run `npm run words` once.
5. Run the checks of AGENTS.md › Commands, then `npm run e2e` for `large-text.spec.ts`.
6. Design system steps, from [Changing the design system](../design/CANVAS.md#changing-the-design-system):
   1. Step 2: the CI build runs `npm run design-system`.
   2. Steps 3 to 5: the tech lead runs them, or a local Claude Code session that the tech lead starts. The session needs a signed-in account.
   3. Step 7: the same session edits the boards of item 4, runs `npm run design:export` with each mark, and adds a PR row for each size that the export finds and the static read missed. It publishes the boards, compares each sha256, and runs the workflow Design: Render snapshots once.
   4. The CI build keeps the PR as a draft and asks for steps 3 to 7 in the PR.

## Risks

- The custom property walk can loop if two properties read each other. The walk keeps a set of the names that it saw.
- A board style from a template (`{{r.sw}}`, `{{tryIt.style}}`, `${…}`) is not in the static read. Step 6.3 reads each one from the export.
- The webkit and moz thumbs centre in different ways. The e2e DateDock snapshots at 100% and 200% text show the `margin-top` of D9.
- The estimate is about 635 lines against a `CAP` of 660 (Flagged concerns). If the diff passes `CAP`, the build follows the [too-big rule](BUILD.md#too-big).

## Proof

| Acceptance check                                            | Proven by                                                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1. The rows of items 2 to 4                                 | `sizes.test.ts`, `typed.test.ts`, `system.test.ts`; the board rows by `design-export.test.ts` and the export of step 6.3 |
| 2. A reader outside the row, also through a custom property | `local.test.ts`, `reasons.test.ts`                                                                                       |
| 3. A `shape` off the grid                                   | `local.test.ts`, `sizes.test.ts`, `scripts/__tests__/design-export.test.ts`                                              |
| 4. A `data-own` size outside its row                        | `sizes.test.ts`, `scripts/__tests__/design-export.test.ts`                                                               |
| 5. A map point under `drawing`                              | `sizes.test.ts`, `scripts/__tests__/design-export.test.ts`                                                               |
| 6. An unlisted reason or `own:`                             | `local.test.ts`, `sizes.test.ts`                                                                                         |
| 7. A typed px token                                         | `typed.test.ts`                                                                                                          |
| 8. `off-token-sizes.json` is `[]`                           | `sizes.test.ts`                                                                                                          |
| 9. The Exceptions table, words                              | `npm run words`; review                                                                                                  |
| 10. 200% text                                               | `e2e/large-text.spec.ts`                                                                                                 |
| 11. `design:check`                                          | `npm run design:check` against the snapshots of the workflow                                                             |
| 12. Steps 2 to 7                                            | the commits of step 6                                                                                                    |
| 13. The sha256 of `ds/kinscape/`                            | step 4 of the publish, in the PR                                                                                         |
| 14. The checks of AGENTS.md                                 | the pasted output                                                                                                        |

## Out of scope

The Spec's _Out of scope_ list. The board closure styles go to SC.16 (#1210).

## Deviations

- Big: the CI build did not build the boards of item 4 or the design system steps 3 to 7, because the sandbox has no Chromium. A local session built the boards. The export (step 6.3) and the publish are not done.
- Big: the phone width is 392px, not 390px. The `frame` form fails 390px, which is off the 4px grid. The tech lead chose to move the phone, not to widen `frame`. These change to 392: `design/screens.json`, `design/canvas/export.json`, `canvas.json`, the phone boards, `CARD_WIDTHS`, `large-text.mts`, `shots.mts` and the phone e2e specs. The 24 `design/cards/*-390.png` images are deleted. The workflow Design: Render snapshots writes the 392px snapshots and card images.
- The map paint swatches of `Map-style` and `Map-style-phone` write each gradient stop as a percent of the 80 × 36px box, or as the `map.hatch` tokens. The `drawing` row does not pass `background`. The stops differ from the map paint by less than 1px.
- `substitute` in `design-export.mts` reads a `var()` of a style attribute from its own element, not from `:root`. D5 puts `--point-x` and `--point-y` on the element, and the export threw "no value on :root".
- `onForm` in `reasons.mts` returns false for a size that is not `px`, `rem` or `em`. It threw before. `reasons.test.ts` covers it.
- Big: `npm run e2e` fails 10 `design:check` screens (`pin-form*`, `pin-edit*`: 0.51% to 0.97% against a 0.5% limit). They show the 28px thumb and 2px ring. The workflow Design: Render snapshots re-renders them.
- `design/CANVAS.md:115` names the Exceptions table in text, not a link: a link makes a link cycle with `tokens.md`, and the test of the allowlist is not in the plan.
- `local.mts` has one `reasonProblems`, not a separate `spacingProblems`: it keeps the spacing message when each stray reader is a spacing property.
