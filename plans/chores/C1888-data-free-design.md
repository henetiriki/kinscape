# Plan: C1888: Stop every file of data/ from changing the design files

- **Spec:** #1888
- **Requirement IDs:** [NFR-08](../../docs/requirements.md#nfr-08)
- **Status:** draft

## Approach

On `main`, one path takes a file under `data/` to the design files. `lib/design/samples.mts` imports `data/sources.json` for `CREDIT_SOURCES`. `lib/design/states.mts` gives `CREDIT_SOURCES` to the three `Credits` states, and `scripts/design-system.mts` imports `CARDS`. `board-helpers.js` holds the same `layer` and `attribution` pairs in `SOURCES_CREDITS`. No other module of `lib/design/`, `scripts/design-system.mts` or a control in `CONTROLS` imports a file under `data/`.

The Chore gives the credits line the seven rows of `SOURCES_SAMPLE`, as the Sources dialog has. The collapsed line shows "Credits · Attributions" with any rows, so no screen snapshot changes. The open card and the full-text state show four texts: `sourcesOnScreen` drops the `photon` row, and `Credits` joins the three equal Natural Earth texts.

**`lib/design/samples.mts`:** remove `CREDIT_SOURCES` and the import of `data/sources.json`. The comment of `SOURCES_SAMPLE` says that the Sources dialog and the credits line read it. It drops "one for each layer", because a new `layer` needs no new row (Constraints).

**`lib/design/states.mts` and `lib/design/__tests__/react-18-cases.tsx`:** the three `Credits` states take `SOURCES_SAMPLE`. `react-18-bundle.test.tsx` fails if a case and its state differ.

**The two dev pages:** `app/screens/map-areas/page.tsx` and `app/screens/map-phone-landscape/page.tsx` pass `SOURCES_SAMPLE` and drop the import of `server/boundaries/app-data`. `loadAppData` keeps its reader `appData` in the same file, and `knip.ts` sets `ignoreExportsUsedInFile`. Each page test opens the credits card and reads the four texts.

**`board-helpers.js`** (hand-back, local session): remove `SOURCES_CREDITS` and its comment. `mapCredits` gives `SOURCES_DIALOG.sources`. The comment above `SOURCES_DIALOG` says that the dialog and the credits line read it.

**`design/__tests__/sources-boards.test.ts`** (local session, with `board-helpers.js`): the rows of `mapCredits` equal `SOURCES_SAMPLE`. The test drops the import of `data/sources.json`, and the `Board` type uses `Source[]`. In the CI build this test stays as on `main`: its check passes with the old `board-helpers.js`, and the new check fails until the local edit.

**`lib/design/__tests__/sources-sample.test.ts`:** remove the three tests that What to change names, and their imports. Keep the test of a row with no `processing`. Add the import test:

- The entries are `lib/design/states.mts`, the `path` of each entry of `CONTROLS` and `scripts/design-system.mts` (D1).
- A walk parses each file with `ts.createSourceFile`. It follows each value import: an `import` or `export … from` that is not `import type` or `export type`, an import of only `type` names excluded, and each `import()` call.
- It resolves a `#ks/` or `@ks/` specifier to the repo path, with the extensions that lint allows. It skips a bare package name. It parses only `.ts`, `.tsx`, `.mts`, `.mjs` and `.js` files.
- It expects that the walk reaches `lib/design/samples.mts` and `features/map/components/Credits.tsx`. This proves that the walk follows the aliases.
- It expects no reached file under `data/`. The failure lists each hit as `<data file> ← <file that imports it>`. On `main` it gives `data/sources.json ← lib/design/samples.mts`.
- A second test renders the `Credits · open` state of `CARDS` and expects the four texts of the card.

**`design/topics/map.md`** line 72 becomes: "The Sources dialog and the credits line of the boards show the fixed source sample. `sources-boards.test.ts` checks both." It has fewer words than the line on `main` (budget 580, `scripts/word-count.mts`).

**Design system steps:** `samples.mts`, `states.mts` and `map.md` are inputs. The open board `Map-credits-narrow` shows the change, so the steps are 2 to 4 ([Changing the design system](../../design/CANVAS.md#changing-the-design-system)).

## Decisions

**D1 · The entries of the import test** · Decides: Tech lead

What to change names two entries: `lib/design/states.mts` and each control in `CONTROLS`. `scripts/design-system.mts` also imports `lib/design/bundle.mts`, `cards.mts` and `system.mts`, and these write the design files. A later import of a `data/` file in one of them changes the design files, and the test with the two entries misses it. Related issue #1872 expects that its six new rows change no file under `design/` or `lib/design/`.

- **A.** The entries are `states.mts`, each control and `scripts/design-system.mts`. Cost: one more entry. The done check for `states.mts` and each control still holds.
- **B.** The entries are only `states.mts` and each control, as What to change says. Cost: none. A `data/` import in `cards.mts`, `system.mts` or `bundle.mts` passes the test.
- **Other:** your own.

Recommended: A, because the walk then covers each module that builds the design files.

## Alternatives considered

- Resolve the imports with `ts.resolveModuleName`: it does not resolve a `.module.css` import, and lint already forces the `#ks/` and `@ks/` aliases.
- Read the reached files from the Vite bundle of `scripts/design-system.mts`: that covers the controls only, and it needs a build of the design system in `npm test`, as the removed test did.

## Files that change

| File                                                      | Origin  | New / changed | What                                                                                                              |
| --------------------------------------------------------- | ------- | ------------- | ----------------------------------------------------------------------------------------------------------------- |
| `lib/design/__tests__/sources-sample.test.ts`             | planned | changed       | The import test (D1) and the open-card test. Remove the build test, the layer test and the `Credits` test, NFR-08 |
| `lib/design/samples.mts`                                  | planned | changed       | Remove `CREDIT_SOURCES` and the `data/sources.json` import. The comment of `SOURCES_SAMPLE`                       |
| `lib/design/states.mts`                                   | planned | changed       | The three `Credits` states take `SOURCES_SAMPLE`                                                                  |
| `lib/design/__tests__/react-18-cases.tsx`                 | planned | changed       | The three `Credits` cases take `SOURCES_SAMPLE`                                                                   |
| `app/screens/map-areas/page.tsx`                          | planned | changed       | Pass `SOURCES_SAMPLE`                                                                                             |
| `app/screens/map-phone-landscape/page.tsx`                | planned | changed       | Pass `SOURCES_SAMPLE`                                                                                             |
| `app/screens/map-areas/__tests__/page.test.tsx`           | planned | changed       | Open the credits card on a desktop and read the four texts, NFR-08                                                |
| `app/screens/map-phone-landscape/__tests__/page.test.tsx` | planned | changed       | Open the credits card and read the four texts, NFR-08                                                             |
| `design/topics/map.md`                                    | planned | changed       | Line 72                                                                                                           |
| `design/__tests__/sources-boards.test.ts`                 | planned | changed       | Local session: the rows of `mapCredits` equal `SOURCES_SAMPLE`. No `data/sources.json` import                     |
| `design/canvas/project/board-helpers.js`                  | planned | changed       | Hand-back, local session: remove `SOURCES_CREDITS`. `mapCredits` reads `SOURCES_DIALOG.sources`                   |
| `design/canvas/project/ds/kinscape/`                      | planned | changed       | Step 2: `npm run design-system:copy` writes the `Credits` preview and the README                                  |
| `design/canvas/project/canvas.json`                       | planned | changed       | Step 4: the sync sets `version` and `copiedAt` of `designSystems`                                                 |
| `design/canvas/VERSION`                                   | planned | changed       | Step 4: line 2                                                                                                    |

The render workflow writes `design/cards/Credits-1440.png` and the `map-credits-narrow-open` snapshot and JPG. No run edits them by hand.

## Order of work

1. CI build, step 1:
   1. Write the import test. Run it, and see it fail with `data/sources.json ← lib/design/samples.mts`. Paste the line in Evidence.
   2. Change `samples.mts`, `states.mts`, `react-18-cases.tsx` and the two pages. Remove the three old tests. Add the open-card test and the two page-test checks.
   3. Edit `map.md` line 72.
   4. Run the checks of a CI build.
2. CI build, step 2: run `npm run design-system`, then `npm run design-system:copy`. Commit the copy.
3. CI build, the hand check: add a row to `data/sources.json`, and give another row a new `attribution` and `layer`. Run `npm run design-system` again. Compare the sha256 of each file of `.design-system/project/` with the step 2 run. Restore `data/sources.json`. Paste the result in Evidence. Only `design-system.json` may differ.
4. CI build: step 3 does not run, because the board `Map-credits-narrow` shows the change. Push. Ask the tech lead in the PR to run step 4. Leave the PR a draft.
5. Local session, step 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system), after [Locking the canvas](../../design/CANVAS.md#locking-the-canvas):
   1. Run [Syncing the canvas](../../design/CANVAS.md#syncing-the-canvas).
   2. Edit `board-helpers.js` as _Approach_ says. Change `sources-boards.test.ts`, and run it.
   3. Run `npm run design:export -- --board <file>` for `Map`, `Map-credits-narrow` and `Map-phone-landscape`. If an export fails, stop.
   4. Publish `board-helpers.js` to the canvas.
   5. `list` the canvas. Compare the sha256 of `board-helpers.js` with the repo copy. Set line 2 of `canvas/VERSION`.
   6. Discard the exported `source/` changes. Commit `design/canvas/` and `sources-boards.test.ts`. Push.
   7. Run the workflow Design: Render snapshots once.
6. Local session: check that each file under `design/canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`, except `assets/`, `design-system.json` and `checksums.json`.

## Risks

- The walk follows imports only. A later `readFileSync` of a `data/` file in a design module passes the test. `lib/design/` reads no `data/` file on `main`.
- The walk can miss a specifier form that it does not parse. Then it reaches fewer files and passes with no proof. The check that it reaches `samples.mts` and `Credits.tsx` reduces this risk.
- The `Map` board and the `map-areas` and `map-phone-landscape` screens show the collapsed line. If a board or screen opens the card, the `design` job fails on it. Only `Map-credits-narrow-open` opens it, and `design/screens.json` does not list it.

## Proof

| Acceptance check                                                                                           | Proven by                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| The import test passes for `states.mts` and each control. It fails on `main` and names the two files       | `sources-sample.test.ts`; the failing line in Evidence (Order of work 1.1)                   |
| An added, removed or changed row gives the same design system files, except `design-system.json`           | The hand check in Evidence (Order of work 3); the import test                                |
| `sources-boards.test.ts` and `sources-sample.test.ts` pass                                                 | `npm test` in the CI build and the local session                                             |
| The `Credits` states, `mapCredits` and the two screens take the seven rows. The open card shows four texts | `react-18-bundle.test.tsx`, the open-card test, `sources-boards.test.ts`, the two page tests |
| Steps 2 to 4 are done                                                                                      | Order of work 2 and 5                                                                        |
| The `ds/kinscape/` files match `.design-system/project/` by sha256, except the three                       | Order of work 6; the `gallery` job                                                           |
| The `design` and `gallery` jobs pass. No screen snapshot changes                                           | The CI jobs on the ready PR, after the render                                                |
| `npm run words` and `npm test` pass at 100% coverage                                                       | The checks of the CI build and the local session                                             |

## Out of scope

- The app: `Credits`, `SourcesDialog`, their props and the e2e tests of the credits card.
- The `paths:` of `design/topics/map.md`.
- The values that a card imports from code, such as `EVENT_TYPES` and `CONTESTED_TEXT`, and the `map.polity` tokens.
