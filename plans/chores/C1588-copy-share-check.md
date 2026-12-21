# Plan: C1588: Fail CI when the share of copied lines passes a limit

- **Spec:** #1588
- **Status:** approved

## Approach

One jscpd 5.4.4 run gives the check, `npm run lint:copies`. Its config is `.jscpd.json` in the repo root, so `CODEOWNERS` can guard the limit.

- `lint:copies` is `jscpd`. It reads `.jscpd.json`.
- The config sets:
  - `format`: `typescript`, `tsx`, `javascript`, `jsx` and `css`. `formatsExts` adds `mts` and `cts` to `typescript`, and `mjs` and `cjs` to `javascript`.
  - `threshold` 0: any copy fails the run.
  - `ignore`: `design/canvas/**`, `design/tokens.generated.ts` and `app/tokens.css`. No other `design/` glob.
  - `reporters`: `console`, so the run prints each copy and the share.
- Code and tests share the run. The config sets no `pattern`, and ignores no `__tests__/` or `e2e/` path.
- jscpd 5 keeps the `.gitignore` rules by default, so `node_modules/` and `.next/` stay out. The config names no other skip.

The build merges each copy that the first run finds, in three groups: CSS, tests, then the rest. Each group is one commit.

- CSS: the project has no Sass. A shared rule gets its own `*.module.css`, which a component takes with `composes` ([`components.md`](../../docs/patterns/components.md)).
- Tests: a shared helper goes in the nearest `__tests__/` folder. A data table or a loop replaces repeated cases.
- Rest: a shared function in the nearest module of the layer.

No `jscpd:ignore` comment is allowed, with a reason or not. Each copy merges.

The marker test follows `later-tags.test.ts`. It builds the marker text from parts, so the test file does not match itself. A pure function returns each `path:line` with a `jscpd:ignore` comment. Unit cases give a `.ts` and a `.css` sample, a comment with a reason, and an end comment. A last case runs the function on each tracked TypeScript, JavaScript and CSS file from `trackedFiles()`, outside `design/canvas/`.

`docs/architecture.md` › Enforcement gets a **Copies** line, and `copy-markers` joins the fitness tests. The plan raises the page budget to the new count. A cut would reword rules that other pages link to.

The CI build has `npm install` off. D1 gives the package rows to the local session.

## Decisions

**D1 · Who adds the jscpd package** · Decides: Tech lead

The Chore lists four hand-back rows. The CI sandbox also denies `npm install`, so a CI build cannot write `package.json` and `package-lock.json` for jscpd. Without jscpd, no CI run can give the Evidence of checks 1 to 3.

- **A.** The local session that builds the hand-back rows also adds jscpd 5.4.4 and `lint:copies`. It runs checks 1 to 3 and pastes the output. It tunes a config option that a run shows is wrong, as a small departure. CI builds the configs, the marker test and the docs. Cost: CI pushes two configs that it cannot run.
- **B.** The tech lead first merges a PR with the package, the script and the configs. #1588 is then blocked by that PR, and CI builds the rest. Cost: one more PR and a wait.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Where the Dependabot limit rule lives** · Decides: Tech lead

The Constraints let the tech lead set a limit in a jscpd Dependabot PR. No file in the What to change list records this rule.

- **A.** Add one line under a new `## jscpd` heading of `docs/dependencies.md`. Cost: about 40 words on a page with a 275-word budget.
- **B.** Keep the rule only in #1588. Cost: none now. The rule leaves the repo when the issue closes.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

Hand-back rows: `ci.yml`, `CODEOWNERS`, `code.md` and `AGENTS.md`. The package rows go to the same local session (D1). Each group row lists the files that `npm run lint:copies` names on `main`. A file in a group row changes only to merge a copy.

| File                                                           | Origin     | New / changed | What                                                                                                                                       |
| -------------------------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `package.json`                                                 | planned    | changed       | Local session (D1). jscpd 5.4.4 as a dev dependency; the `lint:copies` script                                                              |
| `package-lock.json`                                            | planned    | changed       | Local session (D1). jscpd and its platform packages                                                                                        |
| `.jscpd.json`                                                  | planned    | new           | The one run: `format`, `formatsExts`, `ignore`, `threshold` 0                                                                              |
| `scripts/__tests__/copy-markers.test.ts`                       | planned    | new           | Fails on any `jscpd:ignore` comment; samples and the tracked files                                                                         |
| `.github/workflows/ci.yml`                                     | planned    | changed       | Hand-back. `quality`: "Find copied code" step after "Find unused code", with `if: ${{ !cancelled() }}`; the job comment counts five checks |
| `.github/CODEOWNERS`                                           | planned    | changed       | Hand-back. A tech-lead line for `.jscpd.json`                                                                                              |
| `.claude/rules/topics/code.md`                                 | planned    | changed       | Hand-back. "One home": the `lint:copies` sentence of the Chore                                                                             |
| `AGENTS.md`                                                    | planned    | changed       | Hand-back. Commands › Checks: `npm run lint:copies` after `lint:knip`                                                                      |
| `docs/architecture.md`                                         | planned    | changed       | Enforcement: a **Copies** line; `copy-markers` in **Fitness tests**                                                                        |
| `scripts/word-count.mts`                                       | planned    | changed       | The `docs/architecture.md` and `docs/dependencies.md` budgets become the new counts                                                        |
| `scripts/__tests__/word-count.test.ts`                         | planned    | changed       | The two rows take the new budgets                                                                                                          |
| `docs/dependencies.md`                                         | planned    | changed       | If D2 is A: the jscpd rule                                                                                                                 |
| `scripts/__tests__/tracked.ts`                                 | additional | changed       | `linesWhere` and `readAll`: the scan that `copy-markers` and `later-tags` shared as copies. `trackedFiles` moves to `scripts/`             |
| `scripts/__tests__/later-tags.test.ts`                         | additional | changed       | Calls `linesWhere` and `readAll`. Its cases stay the same                                                                                  |
| Each `*.module.css` with a copy                                | additional | changed       | CSS group. A shared `*.module.css` holds the merged rule                                                                                   |
| Each test or helper file with a copy                           | additional | changed       | Tests group. `__tests__/`, `e2e/` and `lib/design/__tests__/`. Same cases and assertions; a helper file holds the merged setup             |
| Each other file with a copy                                    | additional | changed       | Rest group. `scripts/`, `server/`, `features/`, `lib/`, `app/components/overlays/account-sample.mts` and `next.config.ts`                  |
| `server/trees/caps.mts`                                        | additional | new           | The list caps of `TreeStore`. Both stores import them here, not as two copies of one import block                                          |
| `lib/design/__tests__/composes-chain.test.ts`                  | additional | new           | Fails on a class that composes a local class which holds a `from` composes (the CountMarker pill lost its font)                            |
| `features/people/components/__tests__/FuzzyDateField.test.tsx` | additional | changed       | The CSS check reads the `.box .input` rule, where the mono type now sits. The assertions stay the same                                     |
| `design/canvas/VERSION`                                        | additional | changed       | Design system step 5: the canvas version                                                                                                   |
| `design/canvas/project/canvas.json`                            | additional | changed       | Design system step 4.5: the `version` and `copiedAt` of the `designSystems` entry                                                          |

## Order of work

1. CI build: the marker test first. Paste its failing line in the Evidence.
2. CI build: the config, the docs and the word budget. Push. Add `hand-back`.
3. Local session: the package rows. Run `npm run lint:copies`. Paste the clone count.
4. Local session: merge the copies. One commit each for the CSS group, the tests group and the rest group. After each group, run the group's tests and `npm run lint:copies`.
5. Local session: Evidence of checks 2 and 3, with temporary copies that the session does not commit.
6. Local session: the four hand-back rows. Then run all of Commands.

## Risks

- The ban leaves no escape for a copy that resists a merge, such as a `vi.mock` block. The session names each such copy to the tech lead.
- `formatsExts` can replace the default extensions of a format. The Evidence of step 3 shows the file count of the run, and a `.tsx` file in it.
- An unanchored `ignore` glob can match a deeper path. Check 3 proves that `lib/design/` counts.
- `code.md` has a 310-word budget. The local session runs `npm run words` after the edit.
- A merged test can lose a case or an assertion. Each test file keeps its case count, and `npm test` keeps 100% coverage.
- A merged e2e spec runs only in the CI image. If `scripts/ci-container.sh` cannot run it, the CI `e2e` jobs prove it.
- A CSS merge in a component of `CONTROLS` is a design system input ([CANVAS.md](../../design/CANVAS.md#changing-the-design-system)). The tech lead runs those steps.
- `threshold` 0 fails on each future copy of 5 lines and 50 tokens. A jscpd update can find a copy that the old version missed.

## Proof

| Acceptance check                         | Proven by                                                    |
| ---------------------------------------- | ------------------------------------------------------------ |
| 1. Passes on `main`, prints the share    | `npm run lint:copies` output in the Evidence (local session) |
| 2. Fails on a copy (`threshold` 0)       | One run with a temporary copy, in the Evidence               |
| 3. Counts a new folder and `lib/design/` | Two runs with temporary copies, in the Evidence              |
| 4. Marker test                           | `scripts/__tests__/copy-markers.test.ts`                     |
| 5. The `quality` step                    | The `quality` job log of the PR                              |
| 6. The Commands checks                   | Their output in the Evidence                                 |

## Out of scope

- `design/topics/tokens.md` › Direct readers: a JSON config does not import the token file, and `tokens-page.test.ts` reads only code files.

## Deviations

- Big: one config, `.jscpd.json`, with `threshold` 0 replaces the two configs with `threshold` 1 and 4. The check fails on any copy. Done check 2 changes: it names one limit, not 1% and 4%.
- Big: this PR merges each existing copy. The Constraints said "No merge of an existing copy". The tech lead chose this.
- Big: the `docs/dependencies.md` rule no longer sets a limit above the new share. Its text now tells the session to merge a new copy and keep `threshold` 0.
- Big: `later-tags.test.ts` is not in the table. The review found that `copy-markers.test.ts` copied its scan, so the fix moves the scan to `tracked.ts` and changes both tests. The tech lead chose this fix.
- Big: `server/trees/caps.mts` only re-exports the list caps, so that both stores share one import. The tech lead kept it.
- `CountMarker.module.css` names the label font in `.disc` and `.pill`, not in `.shape`. The app build drops a `composes ... from` that a local composed class holds. `composes-chain.test.ts` fails on that shape. The tech lead chose to add it.
- Big: `FuzzyDateField.test.tsx` is not in the table. The mono type of the date input moved to the `.box .input` rule, because the design system bundle puts `bare-input.module.css` after `FuzzyDateField.module.css`. The test reads that rule now and keeps its assertions.
- The word budgets of `docs/architecture.md` and `docs/dependencies.md` are the counts after the review fixes.
- Big: the marker test fails on any `jscpd:ignore` comment, not only on one with no reason. Done check 4 changes. The tech lead chose this.
