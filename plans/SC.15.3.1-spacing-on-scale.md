# Plan: SC.15.3.1: The other gaps follow the space scale, and a spacing value off the scale fails

- **Spec:** #1269
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05), [NFR-06](../docs/requirements.md#nfr-06)
- **Status:** approved

## Approach

The values move first: the tokens of Spec item 1, the name merge of item 5, then the CSS of items 2 to 4. `npm run tokens` writes the CSS of each token. The checks come next, so a dry run on the branch proves that no value is left.

- **The token rule (D2).** A new `lib/design/spacing.mts` gives `spacingTokenProblems(tree)`. It applies the name rule of Spec item 6 and passes a reference, a sum or a 1px "A nudge:" token. `design.test.ts` runs it on the real file.
- **The local-value rule (D10).** `localProblems` (`lib/design/local.mts`) also fails a px or rem local value that only spacing properties of its file read. A 1px `nudge` passes. A spacing property is one that the `space` rule of `RULES` (`lib/design/groups.mts:55,72`) matches, plus `outline-offset`, because Spec item 2 moves `--ring-offset`. A new `isSpacing` in `groups.mts` holds that set. The size check and the literals check both call `localProblems`, so both fail.
- **Hidden literals (D12).** `withoutVars` blanks only `var()`. A new `withoutPassForms` in `groups.mts` blanks the pass forms of item 6: a `1<unit>` beside a `*`, a unitless factor or divisor, and the last argument of `round()`. `lengthsIn` keeps its `N * 1px` rule first. `literals.mts` reads the same helper, so `border: calc(var(--w) * 1px)` does not fail against `border.hairline`.

## Alternatives considered

- Put the token rule in `npm run tokens`. The Spec asks for `npm test`, and `dtcgProblems` checks the format, not the names.
- Let the size list (`off-token-sizes.json`) hold a spacing local value. Then `npm run sizes` hides it. `localProblems` has no list.
- Blank `calc()` in the literals check only. The checks then differ on one value, and Spec item 6 names `literals.test.ts:179`.

## Files that change

| File                                                                                                                                                                                                                                                                                  | New / changed | What                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `design/kinscape.tokens.json`                                                                                                                                                                                                                                                         | changed       | Item 1 (D3). `date-callout-lift` becomes a sum. `space.inset.xl`, `space.inset.4xl` and `space.gap.xl` go. `layout.sign-in.pane-y` refers to `{space.inset.3xl}`. Each `$description` stays true. |
| `app/tokens.css`, `design/tokens.generated.ts`                                                                                                                                                                                                                                        | changed       | Written by `npm run tokens`.                                                                                                                                                                      |
| `lib/design/spacing.mts`                                                                                                                                                                                                                                                              | new           | `spacingTokenProblems` (D2).                                                                                                                                                                      |
| `lib/design/__tests__/spacing.test.ts`                                                                                                                                                                                                                                                | new           | Each name ending, each group, a reference, a sum, a nudge, a 2px nudge and a token of another group.                                                                                              |
| `lib/design/groups.mts:133-160`                                                                                                                                                                                                                                                       | changed       | `withoutVars`, `withoutPassForms`, `isSpacing`.                                                                                                                                                   |
| `lib/design/sizes.mts:118-171,790`                                                                                                                                                                                                                                                    | changed       | `lengthsIn` reads the hidden literals. The message says that a spacing value takes a token.                                                                                                       |
| `lib/design/literals.mts`                                                                                                                                                                                                                                                             | changed       | Reads `withoutPassForms`.                                                                                                                                                                         |
| `lib/design/local.mts`                                                                                                                                                                                                                                                                | changed       | The D10 rule in `localProblems`. A local value that no property reads stays out of the rule.                                                                                                      |
| `lib/design/__tests__/sizes.test.ts:411-413,493-506`                                                                                                                                                                                                                                  | changed       | A hidden literal fails. Each pass form passes. The local cases get a non-spacing reader.                                                                                                          |
| `lib/design/__tests__/literals.test.ts:179`                                                                                                                                                                                                                                           | changed       | The case moves to the failing cases. New cases: `* 1px` in a border, `-1 *` in a `z-index`.                                                                                                       |
| `lib/design/__tests__/local.test.ts`                                                                                                                                                                                                                                                  | changed       | A spacing local value fails with its line. A 1px `nudge`, an em length and a value with a size reader pass.                                                                                       |
| `scripts/__tests__/design-export.test.ts`                                                                                                                                                                                                                                             | changed       | A board literal inside a `calc()` with a `var()` fails (D12).                                                                                                                                     |
| `lib/design/__tests__/design.test.ts:142-164`                                                                                                                                                                                                                                         | changed       | `BEFORE` loses the 3 names. A new case runs `spacingTokenProblems` on the source and checks each token of item 1.                                                                                 |
| `lib/design/__tests__/system.test.ts:224-243`                                                                                                                                                                                                                                         | changed       | `dialog-gap` and `sheet-gap` leave `layoutPx`.                                                                                                                                                    |
| `e2e/gallery-looks.spec.ts:1086-1092`                                                                                                                                                                                                                                                 | changed       | The Sheet maximum height is 752px, because `sheet-gap` is 92px.                                                                                                                                   |
| `app/components/actions/ActionBar.module.css`, `app/components/foundation/PageHeader.module.css`                                                                                                                                                                                      | changed       | The readers take `size.gutter` and `size.gutter-phone` (D4). The px comments go. Each 200% fix that CI names.                                                                                     |
| `app/components/actions/__tests__/ActionBar.test.tsx:47,49`                                                                                                                                                                                                                           | changed       | The `max-width` case reads `var(--size-gutter)`.                                                                                                                                                  |
| `features/map/components/DateSlider.module.css`, `app/components/forms/TextAreaField.module.css`, `app/components/actions/KeyHint.module.css`, `app/components/actions/DateText.module.css`                                                                                           | changed       | Item 2 (D5).                                                                                                                                                                                      |
| `app/components/actions/TextLink.module.css`, `app/components/actions/__tests__/TextLink.test.tsx:47-66`                                                                                                                                                                              | changed       | `--pad-step` goes (D6).                                                                                                                                                                           |
| `features/map/components/DateField.module.css:40`, `features/map/components/CountMarker.module.css:101,106,120`                                                                                                                                                                       | changed       | Item 3 (D7).                                                                                                                                                                                      |
| `features/map/components/DateDock.module.css:46`                                                                                                                                                                                                                                      | changed       | The comment gives the sum: the grabber's 44px hit area plus 8px.                                                                                                                                  |
| `app/screens/map-pin-count/MapPinCountScreen.tsx:40,43`, `lib/design/off-token-sizes.json`                                                                                                                                                                                            | changed       | Item 4 (D8). The 2 entries go.                                                                                                                                                                    |
| The readers of item 5: `SignInForm`, `SignInHero`, `TextField`, `ColumnLayout`, `SignInLayout`, `Dialog`, `PeoplePage`, `PersonForm`, `PersonRelationships` and `RelationshipDetails` `.module.css`, and `ColumnLayout.test.tsx:27-58`                                                | changed       | `inset.l`, `inset.3xl`, `gap.l` (D9).                                                                                                                                                             |
| `design/canvas/project/{Map-pin-count,Fuzzy-date-readings,Map-style,Map-style-phone,Map,People-list,People-loading,Person-new,Person-relationships,Relationship-messages,Sign-in,Sign-in-proposed,Sign-in-unavailable,Sign-in-phone-proposed,Sign-in-phone-default-proposed}.dc.html` | changed       | Step 7: `Map-pin-count.dc.html:86` (item 4) and the 31 reader lines of item 5.                                                                                                                    |
| `design/topics/tokens.md:71,118-141`                                                                                                                                                                                                                                                  | changed       | The spacing rules, the nudge and the new pass forms. The file stays within 860 words. Deviations names each cut line.                                                                             |

## Order of work

1. Write the failing tests of `spacing.test.ts`, `local.test.ts`, `sizes.test.ts`, `literals.test.ts` and `design-export.test.ts`. Paste the lines in the Evidence.
2. Move the tokens of items 1 and 5, run `npm run tokens`, and move their readers.
3. Edit the CSS of items 2 to 4 and the tests that pin it.
4. Build the checks. Each one passes on the branch with no list entry.
5. Edit `tokens.md`. Run step 2 of [Changing the design system](../design/CANVAS.md#changing-the-design-system), and push.
6. The CI e2e job names each 200% failure of D4. Fix each one in CSS, for example the bar buttons wrap. List each one under Deviations.
7. A local Claude Code session that the tech lead starts runs steps 3 to 5, and step 7 for the boards in _Files that change_. The session needs a signed-in account. Step 6 does not run, because boards show the change.
8. Run the checks in AGENTS.md › Commands. The PR lists each board from the Render snapshots run.

The CI build stops after step 6 and keeps the PR a draft.

## Risks

- **The 200% fixes (D4).** The sandbox cannot run e2e, so the cost is unknown until CI runs. If a fix needs a new look beyond 200% text, the build stops and asks.
- **A pass form that hides a size.** `withoutPassForms` blanks only the three forms. Each form has a case that a typed literal next to it still fails.
- **The literals check reads more.** On `main` it blanks a whole `calc()` with a `var()`. Step 4 runs both checks on the whole branch.
- **`tokens.md` budget.** It has 1 word left. The build cuts as many words as it adds.

## Proof

| Acceptance check                                                     | Proven by                                                      |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| Each item 1 token refers or holds its sum; only `press-offset` is px | `design.test.ts`, the new case                                 |
| Each item 2 local value is gone or kept                              | `sizes.test.ts` › the repo; `local.test.ts`                    |
| Each item 3 literal has its form                                     | `sizes.test.ts` › the repo; `literals.test.ts` › the repo      |
| The looks card takes `dock-left` and `furniture-top`                 | `sizes.test.ts` › the repo (list entries gone); the board diff |
| No `inset.xl`, `inset.4xl` or `gap.xl`, and no reader                | `design.test.ts` (`BEFORE`); `git grep` in the Evidence        |
| A typed px spacing token fails, except a nudge                       | `spacing.test.ts`                                              |
| A px or rem spacing local value fails, except a nudge                | `local.test.ts`; `sizes.test.ts`                               |
| A px literal in a `calc()` with a `var()` fails                      | `sizes.test.ts`; `design-export.test.ts`                       |
| Each screen passes at 200% text, and `large-text.json` is `[]`       | `e2e/large-text.spec.ts` in CI                                 |
| Each screen passes `design:check`                                    | `npm run design:check` in CI                                   |
| Steps 2 to 7 are done, and the workflow rendered the snapshots       | The PR's Render snapshots run link                             |
| The sha256 of each `canvas/project/ds/kinscape/` file matches        | Step 4.6 report in the PR                                      |
| The AGENTS.md › Commands checks pass                                 | The PR's Evidence                                              |

## Out of scope

- Each item that the Spec carries forward to SC.15.4 (#1264), SC.15.5 (#1265), SC.15.6 (#1266) and SC.16 (#1210).
- The build updates these related issues:
  - #1210: `left 400` and `top 130` leave its `MapPinCountScreen.tsx` candidate.
  - #1264: `popup-point-y` is 92px, so `click-popup-min` can be smaller.
  - #1265 and #1266: `tokens.md:71` has the spacing rule, and the 3 nudges keep (D1).

## Deviations

- `lib/design/system.mts`: `focus` now uses `valued`, because `focus.offset` is a reference and the format rules allow an alias only in `color`. `system.test.ts` counts 229 tokens.
- `lib/design/__tests__/design.test.ts` holds the new spacing case. It also keeps the `BEFORE` change.
- `motion.press-offset`: the `$description` starts "A nudge:", so the rule of D2 passes it.
- `sizes.mts`: `fontParts` also reads `withoutPassForms`, so `font: calc(var(--x) * 1px) …` is no size.
- `tokens.md`: cut the lines on step-name bases, the step formula, the `tokens.generated.ts` exports, the rem-group input and the board size sentence. The file has 860 words.
- A local session built steps 3 to 5 and 7: the install, the canvas copy and the 15 boards. The Render snapshots workflow renders the snapshots.
- D4: 8 screens failed at 200% text and 390px (`person-new`, `person-form-phone`, `person-edit`, `person-not-found`, `person-relationships`, `relationship-edit-spouse`, `person-relationships-empty`, `person-relationships-load-failed`): the PageHeader back label was cut off by 21px. On a phone, the header and the back link take `min-height`, and the label wraps. `large-text.json` stays `[]`.
- `npm run e2e` runs in the sandbox. `design-check` fails on the screens that the boards and snapshots of step 7 change.
- Big: `e2e/gallery-looks.spec.ts:1086-1092` pinned 760px, and the plan did not list it. `sheet-gap` is 92px (Spec item 1, D3), so the test expects 752px. The tech lead approved the change in the session.
