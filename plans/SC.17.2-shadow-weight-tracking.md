# Plan: SC.17.2: Shadows, weights and tracking come from settings

- **Spec:** #1301
- **Requirement IDs:** [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The Spec answers each choice (D1 to D13). The plan builds those answers in five parts.

1. **Generator.** A `grid` group with no `unit` writes each step as `$type` `fontWeight` and a bare number. Its note is "Grid of 100, step 1.". `ScaleSettings` moves `unit` into each mode, and it is optional only in `grid`. The `ratio` mode gets an optional `blur`, which only the shadow check reads.
2. **Tokens.** `scale.shadow` (D2, D9), `scale.weight` (D4) and `scale.tracking` (D6) go into the token file. The 6 shadows take the After values of the Spec table (D3). Each `type.*.weight` and `type.*.tracking` refers to a step. `h1` takes `{scale.weight.700}` and `{scale.tracking.tight}` (D5). `npm run tokens` writes `app/tokens.css` and `design/tokens.generated.ts`.
3. **Tracking text.** `isTracking` in `lib/design/dtcg.mts` also takes a `scale.tracking.*` step. Style Dictionary transforms the step, and a role that refers to it takes that text. Without this change, `--type-h1-tracking` is `-0.02` with no `em`.
4. **Step rules.** A new module, `lib/design/step-rules.mts`, holds two checks. `design.test.ts` runs each one on the token file.
   - `shadowProblems(tree)` reads the steps from the `scale.shadow` settings with `stepsOf`. It applies the shadow rule of Behaviour 1 to each layer. Each message names the token and the layer number, such as `shadow.raised layer 2: blur 20px is not 3 steps above 6px (16px)`.
   - `typeStepProblems(tree, uppercase)` fails a weight that does not refer to a `scale.weight` step. It also fails a tracking that is not the step of the rule of Behaviour 3. A "Bricolage role" is a role whose `font` is `{font.display}`. `uppercase` is the list of roles whose class in `Text.module.css` sets `text-transform: uppercase`. `uppercaseRoles(css)` reads the list and turns `monoTitle` into `mono-title`.
5. **Keyword weights (D7, D13).**
   - `lengthsIn` in `lib/design/sizes.mts` returns `normal`, `bold`, `bolder` and `lighter` in `font-weight` as sizes. The size check, the `style` check and the board check then fail each one as "off the tokens".
   - `fontPieces` in `lib/design/groups.mts` reads `bold`, `bolder` or `lighter` before the size as the weight. It does not read `normal`.
   - On `main`, the board check (`notTokens`) does not read a weight in a `font` shorthand. Acceptance checks 10 and 13 need it, so `notTokens` splits a `font` pair with `fontPieces`. An element with `data-own` keeps `fontPairs`, which skips the weight, because map label drawing is out of scope.

The docs and the two text edits follow Behaviour 5 and 6. Then the design system steps run (Behaviour 8).

The plan lists no board. Each board reads the shadows, weights and tracking through `var()`. The only typed values on boards are map drawing under `data-own="drawing"` (`Map.dc.html`, `Map-style.dc.html` and six more), which #1188 puts out of scope. The snapshots change through the new design system copy.

## Files that change

| File                                                                                      | New / changed | What                                                                                                                                            |
| ----------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/types.ts`                                                                     | changed       | `ScaleSettings`: `unit` in each mode, optional in `grid`; optional `blur` in `ratio`                                                            |
| `lib/design/scales.mts`                                                                   | changed       | Unitless `grid`: the note and a `fontWeight` token                                                                                              |
| `lib/design/dtcg.mts`                                                                     | changed       | `isTracking` takes `scale.tracking.*`                                                                                                           |
| `lib/design/step-rules.mts`                                                               | new           | `shadowProblems`, `typeStepProblems`, `uppercaseRoles`                                                                                          |
| `lib/design/groups.mts`                                                                   | changed       | `fontPieces` reads a keyword weight (D13)                                                                                                       |
| `lib/design/sizes.mts`                                                                    | changed       | `lengthsIn` fails a keyword weight; `notTokens` splits a `font` shorthand; the comment at `:127`                                                |
| `design/kinscape.tokens.json`                                                             | changed       | Three `scale` groups; 6 shadows; 19 weights and 19 trackings refer to steps                                                                     |
| `app/tokens.css`                                                                          | changed       | `npm run tokens`                                                                                                                                |
| `design/tokens.generated.ts`                                                              | changed       | `npm run tokens`                                                                                                                                |
| `lib/design/cards.mts`                                                                    | changed       | `:224` names `breakpoint.phone-width`                                                                                                           |
| `lib/design/__tests__/step-rules.test.ts`                                                 | new           | Each rule on fixture trees; each message names the token and the layer, or the role                                                             |
| `lib/design/__tests__/design.test.ts`                                                     | changed       | Runs both checks on the token file and `Text.module.css`                                                                                        |
| `lib/design/__tests__/scales.test.ts`                                                     | changed       | A unitless grid; the `blur` setting writes no step                                                                                              |
| `lib/design/__tests__/dtcg.test.ts`                                                       | changed       | A `scale.tracking` step writes `em`                                                                                                             |
| `lib/design/__tests__/sizes.test.ts`                                                      | changed       | The four keywords fail in CSS, a `style` prop, a board and a board shorthand; the wide keywords pass; shorthand cases of D13                    |
| `lib/design/__tests__/system.test.ts`                                                     | changed       | `:301-302` and `:489` expect 700 and −0.02em; `:446` expects `0 1px 4px`                                                                        |
| `e2e/gallery-looks.spec.ts`                                                               | changed       | `:1195` reads the callout shadow from `var(--shadow-floating)`, not a typed blur                                                                |
| `design/topics/tokens.md`                                                                 | changed       | › Scales: three groups, `blur`, the unitless grid, the shadow rule and the tracking rule. › The checks: the `design.test.ts` line. `:112` (D11) |
| `scripts/word-count.mts`                                                                  | changed       | `tokens.md` budget 1020 (D12)                                                                                                                   |
| `scripts/__tests__/word-count.test.ts`                                                    | changed       | The `tokens.md` budget case expects 1020                                                                                                        |
| `design/topics/foundations.md`                                                            | changed       | `:23` "700" (D10); `:34` 700 and −0.02em                                                                                                        |
| `design/topics/components.md`                                                             | changed       | `:49` names no row width                                                                                                                        |
| `docs/architecture.md`                                                                    | changed       | _Tokens are the one source_: `lib/design/step-rules.mts` in _Where_; the step rules in _Enforced by_                                            |
| `design/canvas/project/ds/`, `design/canvas/project/canvas.json`, `design/canvas/VERSION` | changed       | Design system steps 4 and 5 (tech lead)                                                                                                         |
| `design/source/*.html`, `design/*.jpg`, `design/cards/`                                   | changed       | The workflow Design: Render snapshots                                                                                                           |

## Order of work

1. Write the failing tests for the generator, `isTracking`, the step rules and the keyword weights. Then build each part.
2. Edit the token file. Run `npm run tokens`. Then update the three `system.test.ts` lines.
3. Edit the docs, the word budget and the two text edits.
4. Run the checks of AGENTS.md › Commands.

The token file and `foundations.md` and `components.md` are design system inputs. `claude-hand-back.yml` labels the PR `hand-back`. CI builds each row except the design system rows, and leaves the PR a draft. It asks the tech lead in the PR to run these steps of [Changing the design system](../design/CANVAS.md#changing-the-design-system) in a local session:

5. Step 2: `npm run design-system`.
6. Step 3: `/publish-design-system`.
7. Step 4: Updating the install.
8. Step 5: Refreshing the canvas copy.
9. Step 7: the boards show the change. The plan lists no board to edit, so 7.1 to 7.5 edit and publish nothing. The session runs the workflow Design: Render snapshots once.
10. Run `npm run design:check` against the new snapshots.

The tech lead runs steps 3 to 5 and the workflow. The sandbox cannot start Chromium, so the tech lead also runs `! npm run design:export`.

## Risks

- The shadow table holds the After values of D3. The check computes them from the settings, so a typo in the token file fails `npm test`.
- `format.mts` checks that `letterSpacing` is a length. If `isTracking` misses the step, `npm run design-system` fails. The `dtcg.test.ts` case catches it first.
- The diff is about 580 lines (Spec estimate). The cap of `scripts/pr-checks.mts` is 660. The token file and the generated CSS count. `design/canvas/`, `design/source/` and the images do not.
- The board check now reads the weight of a `font` shorthand outside `data-own`. No board on `main` has one, so no board fails.

## Proof

| Acceptance check                                  | Proven by                                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `scale.shadow` steps and `blur` 3                 | `scaleProblems` in `design.test.ts`; `scales.test.ts`                                  |
| Each shadow follows the rule and the After column | `shadowProblems` in `design.test.ts`; `system.test.ts:446`                             |
| A bad shadow layer fails and names it             | `step-rules.test.ts`                                                                   |
| `scale.weight` steps, no unit                     | `scaleProblems` in `design.test.ts`; `scales.test.ts`                                  |
| Each weight refers to a step; `h1` 700            | `typeStepProblems` in `design.test.ts`; `system.test.ts:301`, `:489`                   |
| A typed weight fails and names the role           | `step-rules.test.ts`                                                                   |
| Each tracking follows the rule                    | `typeStepProblems` in `design.test.ts`; `system.test.ts:302`, `:489`                   |
| A bad tracking fails and names the role           | `step-rules.test.ts`                                                                   |
| Keyword weights fail in CSS, `style` and a board  | `sizes.test.ts`                                                                        |
| `bold`, `bolder`, `lighter` in a shorthand fail   | `sizes.test.ts`                                                                        |
| `normal` in a shorthand passes                    | `sizes.test.ts`                                                                        |
| `font-weight: inherit` passes                     | `sizes.test.ts`                                                                        |
| A typed shadow, weight or tracking fails          | `literals.test.ts`, `sizes.test.ts` (existing cases), and the new board shorthand case |
| `tokens.md` text                                  | Review                                                                                 |
| Budget 1020                                       | `npm run words`                                                                        |
| `foundations.md` rows                             | Review                                                                                 |
| No 640px in `cards.mts`                           | Review                                                                                 |
| No row width in `components.md:49`                | Review                                                                                 |
| Each screen passes `design:check`                 | `npm run design:check` on the rendered snapshots                                       |
| Steps 2 to 7 done                                 | The PR commits of steps 4, 5 and the workflow                                          |
| `ds/kinscape/` sha256                             | Step 4.6 report in the PR                                                              |
| AGENTS.md › Commands pass                         | CI                                                                                     |

## Deviations

- `notTokens` keeps the whole `font` pair and adds the weight as a second pair, so the existing `font 13px` board message stays. The board case in `sizes.test.ts` gains a `font-weight 600` line.
- `e2e/gallery-looks.spec.ts:1195` typed the old 30px blur of `shadow.floating`, and the Spec reader list missed it. The test now reads the token.
- The tech lead chose to fix an unlikely case: `uppercaseRoles` reads each selector of a shared rule and the first class of a compound selector.

## Out of scope

- Shadow colours and alpha values, and map drawing values (#1188 Out of scope).
- The SVG `font-weight` and `font-size` attributes of the board map labels (Spec Flagged concerns).
