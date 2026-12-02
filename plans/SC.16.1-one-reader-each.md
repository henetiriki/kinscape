# Plan: SC.16.1: The checks share one reader each, and the board check reads closure styles

- **Spec:** #1276
- **Requirement IDs:** none (tooling only)
- **Status:** approved

## Approach

The size check takes the number part of the literals check. A CSS or `style` size that equals a token fails and names each token with that value. Each rule pick returns the token name with its text, so the message can name `var(--…)`. The `@media` conditions keep passing. A leading `-` joins the unitless factor pass form, so `calc(-1 * var(--z-furniture))` passes. Each repeated helper keeps one copy:

- `nearestInitialiser` is the one name reader.
- `isEm` is the one `em` test.
- `fontPieces` is the one `font` splitter.
- `offForm` is the one label form test.

The export recorder stays on while `mountImports` runs a function prop of a board, and stops when the mount ends.

## Decisions

The Spec answers D1 to D6.

**D7 · The size of the diff** · Decides: Tech lead

The diff counts 988 lines, over the cap of 660. A split of the board part leaves about 800.

- **A.** Keep one PR. The tech lead accepts the size with the `size: accepted` label.
- ~~**B.** Move the board closure part to its own Spec.~~
- ~~**C.** Also move the nudge change and the one-reader refactors to other Specs.~~

**Answer: A** (Tech lead)

## Files that change

| File                                      | New / changed | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/types.ts`                     | changed       | `Rule.pick` returns `{ name, text }[]`. `Size` gets `names: string[]`, the `var(--…)` names of the tokens that it equals.                                                                                                                                                                                                                                                                                                                                                                |
| `lib/design/groups.mts`                   | changed       | `texts` returns `{ name: cssName(path), text }`. `UNITLESS_BEFORE` takes an optional `-`. New `fontPieces(value)`: the weight, size and line of a `font` shorthand, each with its offset. It reads `var()` as a piece, and the size is the piece before a top-level `/`.                                                                                                                                                                                                                 |
| `lib/design/css.mts`                      | changed       | New `isMapShared(path)`: a `map` token that `app/tokens.css` writes.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `lib/design/style-dictionary.mts`         | changed       | `inCss` uses `isMapShared`.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `lib/design/sizes.mts`                    | changed       | `tokenKeys` becomes `tokenNames(property, tokens): Map<key, name[]>`. `cssSizes` and `styleSizes` set `names` and `token: false` (D1, D5). `@media` sets `token: true`. `offTokenProblems` fails a size with names, local or not: `<file>:<line>: <property>: <value> equals a token: use var(--a) or var(--b)` (D6). `valueLiterals` reads through `nearestInitialiser`, with `mappedConst` kept, and `propSizes` drops `consts`. `fontParts` and `fontPairs` give way to `fontPieces`. |
| `lib/design/literals.mts`                 | changed       | The number and duration branch goes, with `numbers` and `withoutPassForms`. Colour, shadow and `localProblems` stay.                                                                                                                                                                                                                                                                                                                                                                     |
| `lib/design/local.mts`                    | changed       | `readerOf` reads `fontPieces`. `EM` goes, and the file uses `isEm`.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `lib/design/reasons.mts`                  | changed       | It exports `isEm`, which `passes` uses.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `lib/design/typed.mts`                    | changed       | It reads the typed px tokens of `size`, `layout`, `focus` and `motion` (D4). A label is required in `size` and `layout` only. A labelled token fails if `offForm(reason, '<n>px')` is not empty. This replaces the `% 4` shape test.                                                                                                                                                                                                                                                     |
| `lib/design/spacing.mts`                  | changed       | It passes each "A nudge:" token whatever its value, because the typed check reads the form.                                                                                                                                                                                                                                                                                                                                                                                              |
| `scripts/design-export.mts`               | changed       | `recordBoardStyles` keeps a `closure` depth on `kinscapeRecorded`. `boardStyles` stops recording, except inside a closure, and does not restore. `defineClosure` wraps each function in the props, at any depth of plain objects and arrays, so that a call raises the depth. A new `closureStyles` restores `createElement` and returns the records made since `boardStyles`. `renderSnapshot` calls it after `mountImports` and adds the records to `styles`.                          |
| `app/globals.css`                         | changed       | `:35`: `border-width: 0 var(--border-hairline) var(--border-hairline)` (D2).                                                                                                                                                                                                                                                                                                                                                                                                             |
| `design/topics/tokens.md`                 | changed       | The checks: `literals.test.ts` owns colours, shadows and local values, and `sizes.test.ts` owns sizes and token-equal sizes. The size check: a CSS or `style` size that equals a token fails. Media conditions pass.                                                                                                                                                                                                                                                                     |
| `docs/architecture.md`                    | changed       | The "Tokens are the one source" row: the same split in its text and its _Enforced by_ cell.                                                                                                                                                                                                                                                                                                                                                                                              |
| `lib/design/__tests__/sizes.test.ts`      | changed       | The token-equal rows of "passes %s" (414–428), "passes a 16px padding size that equals a 1rem space token" (460) and "flags a number that equals a token as a token" (578) now expect a failure that names `var(--…)`. New: two tokens of one value, `style` literal, `z-index: calc(-1 * var(--z-furniture))`, `@media` breakpoint, `fontPieces` of `600 var(--s)/22px`, the same name in a size prop and a timer delay. The repo test (671) passes after the `globals.css` fix.        |
| `lib/design/__tests__/literals.test.ts`   | changed       | The number rows of the `it.each` at 65, the tests at 142, 154, 168 and 175, and the pass-form table at 181–218 go. `sizes.test.ts` holds those cases.                                                                                                                                                                                                                                                                                                                                    |
| `lib/design/__tests__/typed.test.ts`      | changed       | "fails a "A shape:" token off the 4px grid" (77) keeps its case with the `offForm` message. New: a 2px "A nudge:" `size` and `motion` token fail. An unlabelled `focus` or `motion` px token passes.                                                                                                                                                                                                                                                                                     |
| `lib/design/__tests__/spacing.test.ts`    | changed       | "fails a 2px nudge" (72) goes, because the typed check owns it. "passes a 1px nudge" (64) and "fails a 1px token with no nudge note" (80) stay.                                                                                                                                                                                                                                                                                                                                          |
| `lib/design/__tests__/dtcg-fixtures.ts`   | changed       | The `ms` fixture goes: no test uses it after the change.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `lib/design/__tests__/local.test.ts`      | changed       | One case for `readerOf` on `600 var(--s)/22px`.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `scripts/__tests__/design-export.test.ts` | changed       | "puts createElement back…" (1202) moves to `closureStyles`. New: a function prop that `defineClosure` wraps records the element it makes. A component's own `createElement` outside the closure records nothing.                                                                                                                                                                                                                                                                         |

## Order of work

1. Write the failing tests first: the D1, D2, D5 and D6 cases in `sizes.test.ts`, the D4 cases in `typed.test.ts`, the `fontPieces` case and the closure cases.
2. Change `types.ts` and `groups.mts` (`pick` names, `UNITLESS_BEFORE`, `fontPieces`).
3. Change `sizes.mts` (names, message, `@media`, one name reader, one splitter), then `local.mts` and `reasons.mts` (`isEm`).
4. Remove the number part of `literals.mts` and its tests.
5. Change `typed.mts` and `spacing.mts`.
6. Fix `app/globals.css:35`. Run the repo test of `sizes.test.ts`, and fix any other line that it names.
7. Change `design-export.mts` and its tests.
8. Change `tokens.md` and `architecture.md`. Run `npm run words`.
9. Run each check in AGENTS.md › Commands. The tech lead runs `npm run design:export` and `npm run e2e`, because the sandbox blocks Chromium.

## Risks

- **A wrapped prop changes identity.** A component that compares a function prop by identity can render differently. Wrap each prop once in `defineClosure`, before the mount, so that the identity is stable across renders.
- **The export finds a closure size on a board on `main`.** If a closure draws an off-token size today, the export fails. The build reports each board, and the tech lead decides the fix.
- **A token name list is long.** A value that many tokens hold gives a long message. That is accepted: D6 says to name each one.
- **The diff is over the line cap.** The Spec keeps one slice (D3). D7 records the size.

## Proof

| Acceptance check                                                               | Proven by                                           |
| ------------------------------------------------------------------------------ | --------------------------------------------------- |
| 1 `.module.css` size equal to a token fails with file, line and `var(--token)` | `sizes.test.ts` "passes %s" token rows, now failing |
| 2 two tokens of one value are both named                                       | `sizes.test.ts` new case                            |
| 3 `.tsx` `style` literal equal to a token fails                                | `sizes.test.ts` (578), changed                      |
| 4 a breakpoint `@media` passes                                                 | `sizes.test.ts` (474), and the repo test            |
| 5 `z-index: calc(-1 * var(--z-furniture))` passes                              | `sizes.test.ts` new case                            |
| 6 a colour or shadow literal still fails                                       | `literals.test.ts` colour and shadow rows           |
| 7 a size prop and a timer delay resolve a name the same way                    | `sizes.test.ts` new case                            |
| 8 a 2px nudge `size` or `motion` token fails in typed, not in spacing          | `typed.test.ts` and `spacing.test.ts`               |
| 9 an unlabelled `motion` or `focus` px token passes typed                      | `typed.test.ts` new case                            |
| 10 `font: 600 var(--s)/22px` reads size `var(--s)` and line `22px`             | `sizes.test.ts` and `local.test.ts` new cases       |
| 11 a render prop's off-token size fails the board                              | `design-export.test.ts` new case                    |
| 12 a component's inline size does not fail the board                           | `design-export.test.ts` new case                    |
| 13 one `em` test and one `font` splitter                                       | `grep` in the PR body: `isEm` and `fontPieces` only |
| 14 the checks pass                                                             | AGENTS.md › Commands output in the PR               |

## Out of scope

- New scales, names or reasons.
- `moduleConsts` stays, because `map-sizes.mts:51` reads it.

## Deviations

- A new `defineClosure` wraps each function prop, not `defineBuilder`'s `build`: `build` passed the 60-line lint limit. `mountImports` calls `kinscapeClose`, which `defineClosure` sets.
- `defineClosure` keeps a component type (a class, or a function with a capital name), and clones a React element with its props wrapped. The review named both cases as unlikely, and the tech lead chose to build them.
- A new `collectStyles` runs the page steps that record the styles of a board. A test runs it in jsdom, so that acceptance check 11 has a test from the mount to the board check.
- `fontPieces` reads a word with `closeOf`, so a nested function is one word. A `var()` is the size only when no other length or function fits.
- `isMapShared` names the `map` tokens that `app/tokens.css` writes. `opacity` and `stroke-width` name only those. A size that equals an unwritten `map` token is off the tokens.
- `spacing.mts` passes a nudge only in px. A nudge in another unit fails there, because the typed check reads only px.
- `spacing.test.ts` "fails a 2px nudge" changes to "passes a 2px nudge", which proves acceptance check 8.
- `moduleConsts` takes `keep` as a required argument, and the `ms` fixture goes: no caller used them after the change.
- `tokens.md` › The size check drops "of every property" and other words to stay in its 860-word budget.
- Big: the diff counts 1,336 lines, over the cap of 660 in `scripts/pr-checks.mts`. The tests take 692 of them. D7 accepted 988 lines. The review fixes add 348, and the tech lead chose each one.
