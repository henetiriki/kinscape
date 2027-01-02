# Plan: C1883: Stop the rows of data/sources.json from changing the design files

- **Spec:** #1883
- **Requirement IDs:** [NFR-08](../../docs/requirements.md#nfr-08)
- **Status:** approved

## Approach

On `main`, `data/sources.json` reaches the design files by two paths:

- `lib/design/states.mts` gives `sources.sources` to the two `SourcesList` states and the three `Credits` states. `scripts/design-system.mts` imports `CARDS`, so each row is in `components/SourcesList/preview.html` and `components/Credits/preview.html`.
- `design/canvas/project/board-helpers.js` holds a copy of every row in `SOURCES_DIALOG`. `sourcesDialog` (boards `Map` and `Map-phone-states`) and `mapCredits` (boards `Map`, `Map-credits-narrow` and `Map-phone-landscape`) read it.

The Chore cuts both paths to a fixed sample. Only `layer` and `attribution` of the real rows stay, for the credits line.

**`lib/design/samples.mts`** gets two exports:

- `SOURCES_SAMPLE: Source[]` has seven rows (D2). The rows are a copy of `main` at the plan date. `sourceRow` requires `licenceLink`, so no row omits it. The rows are:
  - `natural-earth-land` (Land);
  - `natural-earth-coastline` (Coastline);
  - `natural-earth-rivers` (Rivers);
  - `afrith-provinces-1910` (Polities, the longest `processing` on `main`);
  - `walker-historical-atlas-1922` (Polities, the longest licence on `main`);
  - `maplibre-gl` (Map renderer, no `processing`);
  - `photon` (Address lookup).
- `CREDIT_SOURCES: Source[]`: each row of `data/sources.json` with its real `layer` and `attribution`. The other fields are fixed sample values, and `id` is `credit-<index>`. `Credits` keeps its `Source[]` prop (Constraints), so each row is a whole `Source`.

**`lib/design/states.mts`** drops its import of `data/sources.json`. The `SourcesList` states read `SOURCES_SAMPLE`, and the `Credits` states read `CREDIT_SOURCES`. `lib/design/__tests__/react-18-cases.tsx` reads the same two exports: `react-18-bundle.test.tsx` fails if a case and its state have different props.

**`board-helpers.js`** (hand-back, local session): `SOURCES_DIALOG.sources` becomes the seven rows of `SOURCES_SAMPLE`. A new `SOURCES_CREDITS` holds the `layer` and `attribution` of each real row, and `mapCredits` reads it. The comment above `SOURCES_DIALOG` changes to match.

**`design/__tests__/sources-boards.test.ts`** loads `board-helpers.js` in JSDOM, as `board-helpers.test.ts` does. A new `design/__tests__/board-page.ts` holds that setup, and both tests import it (`lint:copies`). The test calls `mapCredits` and `sourcesDialog` and reads the props of the elements:

- CI build: the words of `DialogPanel` equal `SOURCES_WORDS`. The `layer` and `attribution` of each row of `Credits` equal those of `data/sources.json`. These checks pass with the old and the new `board-helpers.js`.
- Local session, with the `board-helpers.js` edit: the rows of `SourcesList` equal `SOURCES_SAMPLE`.

**A new `lib/design/__tests__/sources-sample.test.ts`** proves the done check:

- The sample has each `layer` of `data/sources.json` (D3) and a row with no `processing`. The test does not compare a length with the file: an edit of `processing` must not fail it.
- It builds the design system twice with `run` of `scripts/design-system.mts`: once as is, and once with one edited `processing` (D4). Each file has the same sha256 in both folders.

**Docs:** `design/CANVAS.md` drops the `data/sources.json` example. `design/topics/map.md` line 72 says what the boards show now (D1).

## Decisions

**D1 · The map topic line about the boards** · Decides: Tech lead

`design/topics/map.md` line 72 says "The boards show the rows of `data/sources.json`. A test keeps them in step." After the Chore, the boards show a fixed sample, and only the credits line keeps the real `layer` and `attribution`. What to change does not name this file. `map.md` is in `DESIGN_FILES` (`lib/design/system.mts`), so an edit changes the README of the design system. This Chore runs the design system steps anyway.

- **A.** Change the line to: "The Sources dialog of the boards shows a fixed sample of rows. Their credits line shows the layer and attribution of each row of `data/sources.json`. `sources-boards.test.ts` checks both." Cost: one line, in the same design system run.
- **B.** Leave the line. Cost: none. The line is then false.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The rows of the sample** · Decides: Tech lead

What to change gives the cases that the sample covers, but not its rows. `data/sources.json` has six layers: Land, Coastline, Rivers, Polities, Map renderer and Address lookup. `sourceRow` requires `licenceLink` and makes `processing` optional.

- **A.** Copy seven rows of `main` as _Approach_ lists them: one per layer, a second Polities row for the longest licence, and the `maplibre-gl` row with no `processing`. Cost: the sample is a frozen copy and grows old as the file changes.
- **B.** Write seven synthetic rows with "Example" titles, authors and texts, with the same cases. Cost: the Sources dialog of the boards no longer shows real text.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · A new layer in data/sources.json** · Decides: Tech lead

What to change says that the sample covers each `layer`. It does not say what happens when `data/sources.json` gets a new layer.

- **A.** `sources-sample.test.ts` fails if `data/sources.json` has a layer that `SOURCES_SAMPLE` lacks. A new layer then needs a sample row and the design system steps. `Credits` reads `layer` already, so a new layer changes the design files in each option. Cost: one assertion.
- **B.** No test. Cost: none. The sample can miss a layer with no error.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · How the test proves that an edit changes no file** · Decides: Tech lead

The done check says that a test edits one `processing` text, and `npm run design-system` then gives the same files. `scripts/design-system.mts` imports `CARDS` statically.

- **A.** `sources-sample.test.ts` runs `run` into two temporary folders. It compares the sha256 of each file. Before the second run, the test does these steps:
  1. Run `vi.resetModules()`.
  2. Run `vi.doMock` of `data/sources.json` with one edited `processing`.
  3. Import `scripts/design-system.mts` again.

  Cost: two builds of the design system in `npm test`, each as long as the `beforeAll` of `react-18-bundle.test.tsx`.

- **B.** Compare `CARDS` from a fresh import with the edited file and `CARDS` of the real file. Cost: no build.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Read `layer` and `attribution` in `board-helpers.js` from `data/sources.json` at render time: a board cannot import a file of the app.
- A `Pick<Source, 'attribution' | 'layer'>[]` prop on `Credits`: the Constraints forbid a change to a prop.

## Files that change

| File                                          | Origin  | New / changed | What                                                                                                                       |
| --------------------------------------------- | ------- | ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/__tests__/sources-sample.test.ts` | planned | new           | The cases of the sample (D3), and the two builds (D4), NFR-08                                                              |
| `lib/design/samples.mts`                      | planned | changed       | `SOURCES_SAMPLE` (D2) and `CREDIT_SOURCES`                                                                                 |
| `lib/design/states.mts`                       | planned | changed       | The `SourcesList` and `Credits` states read the two exports. No import of `data/sources.json`                              |
| `lib/design/__tests__/react-18-cases.tsx`     | planned | changed       | The `SourcesList` and `Credits` cases read the two exports, so the props match the states                                  |
| `design/__tests__/board-page.ts`              | planned | new           | The JSDOM page with React 18 and `board-helpers.js`, moved from `board-helpers.test.ts`                                    |
| `design/__tests__/types.ts`                   | planned | new           | The `Page` type: lint requires a folder's types in its `types.ts`                                                          |
| `design/__tests__/board-helpers.test.ts`      | planned | changed       | Imports the page from `board-page.ts`. Its checks stay                                                                     |
| `design/__tests__/sources-boards.test.ts`     | planned | changed       | CI: the words and the `layer` and `attribution` of each credits row. Local session: the dialog rows equal `SOURCES_SAMPLE` |
| `design/canvas/project/board-helpers.js`      | planned | changed       | Hand-back, local session: `SOURCES_DIALOG.sources` is the sample, `SOURCES_CREDITS` feeds `mapCredits`, and the comment    |
| `design/CANVAS.md`                            | planned | changed       | Drop the `data/sources.json` example from the list of _Changing the design system_                                         |
| `design/topics/map.md`                        | planned | changed       | Line 72 (D1)                                                                                                               |
| `design/canvas/project/ds/kinscape/`          | planned | changed       | Step 2: `npm run design-system:copy` writes the new `SourcesList` and `Credits` previews and the README                    |
| `design/canvas/project/canvas.json`           | planned | changed       | Step 4: the sync sets `version` and `copiedAt` of `designSystems`                                                          |
| `design/canvas/VERSION`                       | planned | changed       | Step 4: line 2                                                                                                             |

The render workflow writes `design/cards/SourcesList-1440.png`, `design/cards/Credits-1440.png` if it changes, and the `map-sources` and `map-sources-phone` snapshots and JPGs. No run edits them by hand.

## Order of work

1. CI build, step 1:
   1. Write `sources-sample.test.ts`. Run it, and see the sample checks fail on the missing export and the build check fail on a changed `preview.html`. Paste the lines in Evidence.
   2. Add the two exports to `samples.mts`. Change `states.mts` and `react-18-cases.tsx`.
   3. Move the JSDOM setup to `board-page.ts`. Change `sources-boards.test.ts` to its CI checks.
   4. Edit `CANVAS.md` and `map.md` (D1).
   5. Run the checks of a CI build.
2. CI build, step 2: run `npm run design-system`, then `npm run design-system:copy`. Commit the copy.
3. CI build: step 3 does not run, because the `Map` and `Map-phone-states` boards show the change. Push. Ask the tech lead in the PR to run step 4. Leave the PR a draft. Add `hand-back`.
4. Local session, step 4 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system), with no other session on the canvas:
   1. Run [Syncing the canvas](../../design/CANVAS.md#syncing-the-canvas).
   2. Edit `board-helpers.js` as _Approach_ says. Add the local check to `sources-boards.test.ts`, and run it.
   3. Run `npm run design:export -- --board <file>` for `Map`, `Map-phone-states`, `Map-credits-narrow` and `Map-phone-landscape`. If an export fails, stop.
   4. Publish `board-helpers.js` to the canvas.
   5. `list` the canvas. Compare the sha256 of `board-helpers.js` with the repo copy. Set line 2 of `canvas/VERSION`.
   6. Discard the exported `source/` changes. Commit `design/canvas/` and `sources-boards.test.ts`. Push.
   7. Run the workflow Design: Render snapshots once.
5. Local session: check that each file under `design/canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/`, except `assets/`, `design-system.json` and `checksums.json`.

## Risks

- `vi.doMock` of a JSON import with `with { type: 'json' }` can miss the `#ks/` alias. Then the second build reads the real file and the test passes with no proof. The test also checks that the mocked `CREDIT_SOURCES` or the mocked module holds the edited text.
- Two builds can differ on a value that changes per run, such as a time. Then the test fails with no source change. The build must then write that value once, or the test skips that file with a reason.
- The map screens compare the credits line of the boards with the app. If `SOURCES_CREDITS` misses a row or changes its order, the `design` job fails. The CI check of `sources-boards.test.ts` stops this first.
- A bot push after step 2 can start the render workflow before step 4. That run commits the card images only, and step 4.7 renders again.

## Proof

| Acceptance check                                                                                    | Proven by                                                                                            |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| The `ds/kinscape/` files match `.design-system/project/` by sha256, except the three                | Order of work, step 5; the `gallery` job                                                             |
| An edit of one `processing` gives the same design system files, and `sources-boards.test.ts` passes | `sources-sample.test.ts` (D4); `sources-boards.test.ts` reads no `processing` of `data/sources.json` |
| The `design` and `gallery` jobs pass, and the map screens match their snapshots                     | The CI jobs on the ready PR, after the render                                                        |
| `npm run words` and `npm test` pass at 100% coverage                                                | The checks of the CI build and the local session                                                     |

## Out of scope

- The app: `SourcesDialog`, `Credits` and their props.
- The `paths:` of `design/topics/map.md`: the topic still loads for an edit of `data/sources.json`.
- A lock of the canvas (Chore #1881).

## Deviations

- `map.md` line 72 uses fewer words than the D1 text and says the same. The topic has a word budget, so the fix of the review also cut four words of other lines of the topic.
- The `Page` type is in `design/__tests__/types.ts`, not `board-page.ts` (lint rule on types).
- The design system copy changed only the two previews. The README had no change.
- `board-page.ts` also exports `board`, so both board tests import it. `read` is not exported.
