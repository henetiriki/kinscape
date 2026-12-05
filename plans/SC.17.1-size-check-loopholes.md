# Plan: SC.17.1: The size checks close their last loopholes, and one command lists every exception

- **Spec:** #1300
- **Requirement IDs:** [NFR-05](../docs/requirements.md#nfr-05)
- **Status:** approved

## Approach

Each loophole gets a fix in the module that owns its check, and a unit test that fails first. `npm run sizes` gets one new module, `lib/design/exceptions.mts`, that turns each kind of exception into a line.

**1.1 Timer delay.** `timerSizes` drops the `/\bmotionMs\b/` text test. `delayLiterals` changes in two places:

- A `*` expression with a `motionMs` read on one side and a number literal on the other gives no literal. A `motionMs` read is `motionMs.<name>` or `motionMs['<name>']`. A divisor is not a factor, so `motionMs.read / 2` fails.
- A member read `config.delay` whose object has an object-literal initialiser reads only the initialiser of its `delay` member. A shorthand member follows its name. An object literal with no `delay` member and no spread, getter or method gives no literal. The check reads each other initialiser in full, and an object literal with a spread, getter or method too. A quoted key such as `'delay'` matches its name.

A `motionMs` read alone gives no literal: `motionMs` has no local initialiser.

**1.2 em lengths.** `reasons.mts` gets `isOneEm(value)`. `passes` and the em branch of `reasonProblems` take `isOneEm` in place of `isEm`. `isEm` goes if no other reader is left.

**1.3 Sum cycle.** `pxOf` and `sumPx` carry the trail of token paths. A path that is already on the trail throws `Token sum cycle: <trail> → <path>`. `withSums` throws it, so `npm run tokens` fails. `sumProblems` prefixes the token name, as for other sum errors.

**1.4 Opacity.** `UNITLESS` adds `stroke-opacity` and `fill-opacity`.

**1.5 Other-file reads.** `local.mts` gets `foreignLocalReads(files)`. It takes each CSS size file as `{ file, css }`, and maps each local value name to the files that set it. Take each `var(--x)` in a declaration of a file. It fails if another file sets `--x` as a local value and this file sets no `--x`. The message: `<file>:<line>: var(--x) reads a local value of <other>: set --x here or use a token`. The repo test of `sizes.test.ts` runs it on each CSS size file.

**1.6 `.ts` timers.** `isSizeFile` passes a `.ts` file outside tests, with the test rules of `.tsx`. `sizesIn` reads a `.ts` file with `ScriptKind.TS`, for timer delays only.

**1.7 Ratio.** `scaleProblems` adds `scale.<name>: the ratio <r> is 1 or less` for a `ratio`, `hybrid` or `derived` group whose `ratio` is 1 or less. The equal-steps message stays.

**2. Nesting test.** A new test reads each tracked `.module.css` file. It splits the uncommented text into rules (selector and body).

- For each `calc(var(--radius-<r>) - var(--space-<s>))`, a rule of the file pads with `var(--space-<s>)`. "Pads" means a `padding` or `padding-*` declaration that reads it.
- A rule sits under another rule if the outer selector is a whole compound of the inner selector, before its last compound. `.panel .head [role='tab']` sits under `.panel` and `.panel .head`. An outer rule with a `border-radius` that reads `var(--radius-*)` and a padding makes each rule under it fail a plain `var(--radius-*)`.

The test fails with the file and the selector. `onSurface.test.tsx` drops its listed `it.each`.

**3. The exception list.** `lib/design/exceptions.mts` holds three functions:

- `localLines(file, css)`: `<file>:<line>: <name> <value> (<reason>)`, from `localValues`.
- `typedLines(tree)`: each token leaf whose `$description` starts with a `typedLabels()` label or holds "no step fits". The line is `<path>: <css text of $value> (<$description>)`, with `cssText` of `dtcg.mts`. The `$value` prints as CSS text, so `size.touch` prints `44px`.
- `boardLines(file, text)`: each `data-own="…"` and `'data-own': '…'` mark, with its line. For the HTML form, the tag is the text from the `<` before the mark to the next `>`; the style is its `style="…"` value. For the `h()` form, the props object is the `{ … }` around the mark, found with a brace count. The style is the `style: { … }` text inside it, found with a brace count. So `${P.x}` does not end it. Runs of white space become one space. The style is cut to 60 characters. A mark with no style prints an empty style.

`scripts/sizes.mts` prints the CSS lines, then the token lines, then the board lines. It reads `design/kinscape.tokens.json` and each tracked `design/canvas/project/*.dc.html` file at the top level of that folder.

`boardOwns` goes. `exportSnapshots` stops the mark lines. `DesignExportDeps.log` then has no caller, so it goes from the type, the script and the export tests.

**4. Docs.** `design/topics/tokens.md` changes as section 4 of the Spec says. These lines also change, because the change makes them wrong:

- › The size check: timer delays of a `.ts` file outside tests.
- › Direct readers: `scripts/sizes.mts`, because `tokens-page.test.ts` fails a reader that the page does not name.

`scripts/word-count.mts` sets the `tokens.md` budget to 920.

**5. Dialog test.** `e2e/dialog.spec.ts` imports `layoutPx` and reads `layoutPx['dialog-width']` in the assertion and the test title.

## Files that change

| File                                          | New / changed | What                                                                                                           |
| --------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `lib/design/sizes.mts`                        | changed       | 1.1 `delayLiterals` and `timerSizes`; 1.4 `UNITLESS`; 1.6 `isSizeFile` and `sizesIn`; `boardOwns` goes         |
| `lib/design/reasons.mts`                      | changed       | 1.2 `isOneEm`, `passes`                                                                                        |
| `lib/design/local.mts`                        | changed       | 1.2 em branch; 1.5 `foreignLocalReads`                                                                         |
| `lib/design/sums.mts`                         | changed       | 1.3 trail and cycle message                                                                                    |
| `lib/design/scales.mts`                       | changed       | 1.7 ratio message                                                                                              |
| `lib/design/exceptions.mts`                   | new           | `localLines`, `typedLines`, `boardLines`                                                                       |
| `scripts/sizes.mts`                           | changed       | prints the three kinds                                                                                         |
| `scripts/design-export.mts`                   | changed       | drops the mark lines and `log`                                                                                 |
| `scripts/types.ts`                            | changed       | `DesignExportDeps.log` goes                                                                                    |
| `lib/design/__tests__/sizes.test.ts`          | changed       | 1.1, 1.4, 1.6 cases; `features/a/a.ts` becomes `true` (failing-tests rule); repo test runs `foreignLocalReads` |
| `lib/design/__tests__/reasons.test.ts`        | changed       | 1.2 cases                                                                                                      |
| `lib/design/__tests__/local.test.ts`          | changed       | 1.2, 1.5 cases                                                                                                 |
| `lib/design/__tests__/sums.test.ts`           | changed       | 1.3 cases                                                                                                      |
| `lib/design/__tests__/scales.test.ts`         | changed       | 1.7 cases                                                                                                      |
| `lib/design/__tests__/exceptions.test.ts`     | new           | each line form, the 60-character cut, the brace count                                                          |
| `lib/design/__tests__/nesting.test.ts`        | new           | section 2                                                                                                      |
| `app/components/__tests__/onSurface.test.tsx` | changed       | the listed nesting `it.each` goes (failing-tests rule)                                                         |
| `scripts/__tests__/sizes.test.ts`             | changed       | the three kinds; the local line holds its value (failing-tests rule)                                           |
| `scripts/__tests__/design-export.test.ts`     | changed       | "logs each data-own element once" becomes "logs no data-own line"; each `log` dep goes (failing-tests rule)    |
| `e2e/dialog.spec.ts`                          | changed       | reads `layoutPx['dialog-width']`                                                                               |
| `design/topics/tokens.md`                     | changed       | section 4, and the two lines of Approach 4                                                                     |
| `scripts/word-count.mts`                      | changed       | `tokens.md` budget 920                                                                                         |
| `scripts/__tests__/word-count.test.ts`        | changed       | the `tokens.md` budget row reads 920 (failing-tests rule)                                                      |

## Order of work

1. One commit for each item 1.1 to 1.7, test first.
2. The nesting test, then the `onSurface.test.tsx` cut.
3. `exceptions.mts` and `scripts/sizes.mts`, then the export cut.
4. The dialog test, then the docs and the budget.

## Risks

- **The `tokens.md` budget.** The new text adds about 60 words to 860. The build words each line tightly, so the file stays in 920.
- **The board text parse.** A mark in a form that the parse does not know prints no line (Spec, Flagged concerns). `exceptions.test.ts` holds one case of each form that the 25 boards use, and the build checks that the count is 83.
- **The diff size.** The `log` cut adds about 20 lines to the 520 of the Spec estimate. The total stays under the cap of 660.

## Proof

| Acceptance check                                                        | Proven by                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `motionMs.read + 500` fails with file and line                          | `sizes.test.ts`                                                           |
| `motionMs.read * 2` passes                                              | `sizes.test.ts:409`                                                       |
| `a + b` with no literal passes                                          | `sizes.test.ts:416`                                                       |
| `config.delay` names 300, not 7                                         | `sizes.test.ts`                                                           |
| `0.5em` local value under `shape` read by `padding` fails               | `local.test.ts`                                                           |
| Board `data-own="shape"` with `padding: 0.5em` fails                    | `sizes.test.ts` › `boardSizeProblems`                                     |
| `1em` under `shape` read by `padding-block` passes                      | `local.test.ts`                                                           |
| A sum cycle fails with `Token sum cycle:` and its path                  | `sums.test.ts` (`withSums` throws, as `npm run tokens` calls it)          |
| Typed `stroke-opacity` or `fill-opacity` fails                          | `sizes.test.ts`                                                           |
| A read of another file's local value fails                              | `local.test.ts`                                                           |
| `.ts` timer of 300 fails; `.mts` timer of 50 passes                     | `sizes.test.ts` › `isSizeFile` and `sizesIn`                              |
| Ratio 1 or 0.8 fails in each mode, naming the scale                     | `scales.test.ts`                                                          |
| Nested `calc()` with no matching padding fails                          | `nesting.test.ts`, on a sample file text                                  |
| Plain radius under a padded, rounded rule fails                         | `nesting.test.ts`, on a sample file text                                  |
| `onSurface.test.tsx` holds no list of nested parts                      | Review of the diff                                                        |
| `npm run sizes` prints each kind                                        | `scripts/__tests__/sizes.test.ts`; the build pastes the 10 + 4 + 83 lines |
| Each board line holds 60 characters of its style                        | `exceptions.test.ts`                                                      |
| Export prints no mark; `boardOwns` gone                                 | `design-export.test.ts`; `git grep boardOwns`                             |
| `tokens.md` states the rule, names `map-sizes`, says `size` or `layout` | Review of the diff; `npm run words`                                       |
| No test types 724                                                       | `git grep 724 -- e2e/dialog.spec.ts`                                      |
| The checks pass                                                         | AGENTS.md › Commands output in the PR                                     |

## Deviations

- `tokens.md` omits the "Spacing is never exempt" sentence and the nesting test line, to stay in 920 words.
- The build added the 1.4 opacity change before its test. The test passes on the new code only through the added rows.

## Out of scope

- The 640 comment and the Picker row line: SC.17.2 (#1301).
- A `style` prop that reads another file's local value (Spec, Flagged concerns).
