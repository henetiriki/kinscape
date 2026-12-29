# Plan: C1768: Find short, renamed and canvas copies, and merge them

- **Spec:** #1768
- **Requirement IDs:** None: lint tooling
- **Status:** approved

## Approach

Make the copy check stricter, then merge each copy that it finds. The CI build merges the copies outside the canvas. The tech lead merges the board copies in a local session, then sets the new limits in the last commit.

A dry run on `1d8d739` with the values of the issue and draft patterns finds 645 copies:

| Format                         | Copies |
| ------------------------------ | ------ |
| `.dc.html` and `board-helpers` | 129    |
| CSS                            | 96     |
| `.ts`, `.mts`                  | 284    |
| `.tsx`                         | 136    |
| `.js`, `.jsx` outside canvas   | 0      |

jscpd 5.4.4 reads `ignoreIdentifiers: true` as the `consistent` match: `--debug` prints `ignore_identifiers: true` and `blind_identifiers: false`. Two parts match only where each name stands for one name on the other side.

**The ignore patterns.** Each is a regex with no comma:

1. `import\s[^;]*?from\s+'[^']*';`
2. `if \(import\.meta\.main\) \{[\s\S]*?\n\}`
3. `<!doctype html>[\s\S]*?</helmet>`
4. a wrapper body: `<dc-import …></dc-import>`, `</x-dc>` and a `Component` whose `renderVals()` returns `{}`.
5. `<!--[\s\S]*?-->`

**Merges.**

- **CSS:** move each shared rule to one module. Take it with `composes` ([Variants are data attributes](../../docs/patterns/components.md)). Example: the title rule of `Alert`, `Menu` and `Popup` composes `label` from `type-face.module.css`. Type roles follow D1.
- **Tests:** move a repeated arrange step to a helper in the same `__tests__/` folder, or to a shared fake that exists. Keep each `it` and each `expect`. A helper never computes an expected value from the code under test.
- **Rest:** give each repeated block one home. Example: `added` and `updated` in `server/trees/memory-store.mts` share one helper.
- **Boards:** move each repeated board block to `board-helpers.js`. Example: `contestedSvg` and `areaSvg` share one drawing helper. `claimPopup` and `areaPopup` in `Map.dc.html` share one popup builder.

The boards that change: `Fuzzy-date-readings`, `Map`, `Map-add-pin`, `Map-credits-narrow`, `Map-phone`, `Map-phone-landscape`, `Map-phone-states`, `Map-pin-count`, `Map-pin-fan-phone`, `Map-style`, `Map-style-phone`, `People-list`, `People-list-phone`, `People-loading`, `People-loading-phone`, `Person-form-phone`, `Person-new`, `Person-not-found`, `Person-relationships`, `Relationship-messages`, `Sign-in`, `Sign-in-phone`, `Sign-in-phone-default`, `Sign-in-phone-default-proposed`, `Sign-in-phone-proposed`, `Sign-in-phone-unavailable`, `Sign-in-proposed` and `Sign-in-unavailable`.

## Decisions

**D1 · Type roles that the renamed match finds** · Decides: Tech lead

What to change 5 says to merge each copy. With `ignoreIdentifiers`, each type role rule in `Text.module.css` and `type-face.module.css` matches the next role rule. The rules differ only in the role name of their `--type-*` tokens. The dry run finds 17 such copies in and between the two files. `composes` cannot remove them: a list of `composes` rules is again a copy.

- **A.** `npm run tokens` writes `type-face.module.css` from the `type.*` tokens: one face class and one full role class for each role. `.jscpd.json` ignores the file, as it ignores `app/tokens.css`. `Text.tsx` takes its role classes from that file. Cost: a format in `lib/design/style-dictionary.mts`, a stale check in `design.test.ts`, a line in `design/topics/tokens.md` and a fifth ignore. Each module that composes a face keeps its path.
- **B.** Add a fifth `ignorePattern` for a rule whose declarations all read `var(--type-<role>-*)`. Cost: one regex. The hand-typed role rules stay.
- **C.** `Text.tsx` sets the role values in a `style` prop from the role name. Cost: an inline style beats the class of a caller, so a screen can change its look (done check 7).
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                                                                                                                                                                                       | Origin     | New / changed | What                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------- | ------------------------------------------------------------------------------- |
| `.jscpd.json`                                                                                                                                                                                                                              | planned    | changed       | The new limits, `markup`, the ignores and the patterns. Last commit             |
| `scripts/__tests__/copy-markers.test.ts`                                                                                                                                                                                                   | planned    | changed       | Reads the boards and `board-helpers.js`, not `ds/`. Adds an `.html` marker case |
| `app/components/**/*.module.css`, `features/*/components/*.module.css`                                                                                                                                                                     | planned    | changed       | CSS merges                                                                      |
| `app/components/foundation/type-face.module.css`, `Text.module.css`, `Text.tsx`                                                                                                                                                            | planned    | changed       | D1: `npm run tokens` writes the type roles                                      |
| `lib/design/style-dictionary.mts`, `lib/design/__tests__/design.test.ts`, `design/topics/tokens.md`                                                                                                                                        | planned    | changed       | D1: the new output and its stale check                                          |
| `app/**/__tests__/*`, `features/**/__tests__/*`, `lib/**/__tests__/*`, `server/**/__tests__/*`, `scripts/__tests__/*`, `design/__tests__/*`, `e2e/*.ts`                                                                                    | planned    | changed       | Test merges                                                                     |
| Helper files in those folders                                                                                                                                                                                                              | planned    | new           | The shared arrange steps                                                        |
| `server/trees/*.mts`, `server/trees/types.ts`, `app/@map/actions.ts`, `app/people/actions.ts`, `app/data/**/route.ts`                                                                                                                      | planned    | changed       | Merges of the rest                                                              |
| `app/@map/MapWithPins.tsx`, `app/components/**/*.tsx`, `features/*/components/*.tsx`, `app/screens/place-names/PlaceNamesScreen.tsx`                                                                                                       | planned    | changed       | Merges of the rest                                                              |
| `design/canvas/project/*.dc.html` (the 28 boards of Approach), `design/canvas/project/board-helpers.js`                                                                                                                                    | planned    | changed       | Board merges, in a local session                                                |
| `design/canvas/export.json` and the 14 wrapper boards of Deviations                                                                                                                                                                        | additional | changed       | The base boards of four sign-in snapshots, and the helper script                |
| `scripts/*.mts`, `scripts/types.ts`, `server/env.mts`, `lib/design/*.mts`, `lib/domain/**`, `features/people/**`, `app/data/pins/pin-by-text.ts`                                                                                           | additional | changed       | Merges of the rest. The dry run found copies here too                           |
| `scripts/{direct-db,snapshot-names}.mts`, `lib/design/ts-source.mts`, `lib/domain/map/index-by.mts`                                                                                                                                        | additional | new           | The shared helpers of those merges                                              |
| `__tests__/boundary-data.ts`, `e2e/dev-pages.spec.mts`, `e2e/gate.spec.mts`, `app/components/foundation/types.ts`                                                                                                                          | additional | changed       | Merges of the tests and the rest                                                |
| `__tests__/{cited-sources.mts,escape-calls.ts,icon-names.ts}`, `e2e/forged-session.mts`                                                                                                                                                    | additional | new           | The shared arrange steps                                                        |
| `app/components/actions/RowName.{tsx,module.css}`, `app/components/forms/FieldLabel.tsx`, `app/components/foundation/Pointer.tsx`, `app/components/overlays/EventOverline.tsx`, `features/people/components/{NoMatch.tsx,useSaveState.ts}` | additional | new           | One home for a repeated part of a component                                     |
| `app/components/foundation/roles.mts`                                                                                                                                                                                                      | additional | new           | The type roles that are no heading, once                                        |
| `app/components/foundation/{flex,outline,row-states}.module.css`, `features/map/components/pin-disc.module.css`                                                                                                                            | additional | new           | One home for a repeated CSS rule                                                |
| `.prettierignore`                                                                                                                                                                                                                          | additional | changed       | Skips the generated `type-face.module.css`                                      |
| `design/canvas/project/ds/kinscape/**`                                                                                                                                                                                                     | planned    | changed       | Step 2 copy                                                                     |
| `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                                                                                                                                               | planned    | changed       | Step 4, in a local session                                                      |

## Order of work

The CI build does steps 1 to 5. It adds `hand-back` and leaves the PR a draft. The tech lead does steps 6 to 10 in a local session.

1. **CSS commit.** Merge the CSS copies. Build D1.
2. **Tests commit.** Merge the test copies. Change `copy-markers.test.ts`.
3. **Rest commit.** Merge the other copies outside the canvas.
4. Run the dry run with the new values and the four patterns, with `design/canvas/**` ignored. It must print `0 clones`. If a merge shows a new copy, merge it too. Paste the run in Evidence.
5. Run steps 2 and 3 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system). Commit the copy. Push.
6. **Boards commit.** Merge the canvas copies in the 28 boards and `board-helpers.js`. Run `npm run design:export -- --board <file>` for each.
7. Run step 4 of Changing the design system.
8. **Last commit.** Set the new values in `.jscpd.json`. `npm run lint:copies` prints `0 clones`.
9. Run done checks 2 and 3 with temporary copies. Revert each copy. Paste each run in Evidence.
10. Push. Run Design: Render snapshots once. Compare the sha256 of done check 9.

## Risks

- **Look changes.** A `composes` merge can change the order of rules, and so the cascade. The `design` and `gallery` jobs and the render workflow catch a change. No JPG and no card image may change.
- **Comments in boards.** The dry run did not prove that `weak` mode skips an HTML comment. Done check 3 proves it. If a comment counts, the build asks in the PR.
- **Test meaning.** A merged test can lose an assertion. Count the Vitest cases and the e2e tests (`--list`) on `main` and on the branch.
- **`react-18-cases.tsx` copies `MapShell.tsx`.** Reshape the case. Do not import the expected markup from `MapShell.tsx`.
- **A jscpd update.** A later version can match more. `docs/dependencies.md` › jscpd covers it.

## Proof

| Acceptance check                    | Proven by                                                  |
| ----------------------------------- | ---------------------------------------------------------- |
| 1. 0 clones with the new values     | `npm run lint:copies` in CI                                |
| 2. Fails on three temporary copies  | Step 9 runs in Evidence                                    |
| 3. Passes on four temporary copies  | Step 9 runs in Evidence                                    |
| 4. Evidence shows each run          | PR body                                                    |
| 5. Marker in a board fails          | `copy-markers.test.ts` cases                               |
| 6. Coverage, case and test counts   | `npm test`; the counts of Risks                            |
| 7. No look change                   | `design` and `gallery` jobs; render commits no JPG or card |
| 8. Design system steps 2 to 4       | Steps 5 and 7                                              |
| 9. Same sha256 as `.design-system/` | Step 10                                                    |

## Out of scope

- `--similarity`, `--semantic` and `ignoreLiterals`.
- Formats other than the six in `.jscpd.json`.

## Deviations

- A local session built steps 1 to 5 as well: the CI run built only `copy-markers.test.ts`.
- `.jscpd.json` also ignores `**/*.svg`. The `markup` format reads the three generated `docs/media/workflow-*.svg` files.
- The build edits 14 wrapper boards that Approach does not list. A wrapper board runs the script of its base board, so it must load `board-helpers.js`. Each gets that one line. No drawing changes. The tech lead accepted this.
- `.jscpd.json` has a fifth ignore pattern, `<!--[\s\S]*?-->`. `weak` mode counts an HTML comment in a board. The tech lead chose the pattern.
- Four sign-in boards are now wrappers with a `variant`. `design/canvas/export.json` points their snapshots at the base boards.
- The tests that read a board text (`sources-boards`, `LoadingNotice`, `type-roles`) read it from `board-helpers.js`.
- Big: a pressed Menu item keeps its pressed look while the pointer is on it. Before, the hover rule won. The shared rule in `row-states.module.css` gives this look to each row. It is the one exception to done check 7. The tech lead accepted it.
- Two Vitest cases have a new name, because D1 and a CSS merge change what they check: `Alert` (the colours of a tone) and `tokens` (the third file).
