# Plan: C1588: Fail CI when the share of copied lines passes a limit

- **Spec:** #1588
- **Status:** approved

## Approach

Two jscpd 5.4.4 runs give one check, `npm run lint:copies`. Each run has its own JSON config file in the repo root, so `CODEOWNERS` can guard each limit.

- `lint:copies` is `jscpd --config .jscpd-code.json && jscpd --config .jscpd-tests.json`. It follows the form of `lint:knip`.
- Both configs set:
  - `format`: `typescript`, `tsx`, `javascript`, `jsx` and `css`. `formatsExts` adds `mts` and `cts` to `typescript`, and `mjs` and `cjs` to `javascript`.
  - `minTokens` 50, `minLines` 5 and `mode` `weak`.
  - `ignore`: `design/canvas/**`, `design/tokens.generated.ts` and `app/tokens.css`. No other `design/` glob.
  - `reporters`: `console`, so each run prints its share.
- The code run adds `**/__tests__/**` and `e2e/**` to `ignore`, and sets `threshold` 1.
- The tests run sets `pattern` to the files in `__tests__/` and `e2e/`, and sets `threshold` 4.
- jscpd 5 keeps the `.gitignore` rules by default, so `node_modules/` and `.next/` stay out. The configs name no other skip.

The marker test follows `later-tags.test.ts`. It builds the marker text from parts, so the test file does not match itself. A pure function returns each `path:line` with a `jscpd:ignore-start` that has no reason after `--`. Unit cases give a `.ts` and a `.css` sample. A last case runs the function on each tracked TypeScript, JavaScript and CSS file from `trackedFiles()`, outside `design/canvas/`.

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

Hand-back rows: `ci.yml`, `CODEOWNERS`, `code.md` and `AGENTS.md`. The package rows go to the same local session (D1).

| File                                     | Origin     | New / changed | What                                                                                                                                       |
| ---------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `package.json`                           | planned    | changed       | Local session (D1). jscpd 5.4.4 as a dev dependency; the `lint:copies` script                                                              |
| `package-lock.json`                      | planned    | changed       | Local session (D1). jscpd and its platform packages                                                                                        |
| `.jscpd-code.json`                       | planned    | new           | The code run: the shared options, the test skips, `threshold` 1                                                                            |
| `.jscpd-tests.json`                      | planned    | new           | The tests run: the shared options, the test `pattern`, `threshold` 4                                                                       |
| `scripts/__tests__/copy-markers.test.ts` | planned    | new           | Fails on a marker with no reason; samples and the tracked files                                                                            |
| `.github/workflows/ci.yml`               | planned    | changed       | Hand-back. `quality`: "Find copied code" step after "Find unused code", with `if: ${{ !cancelled() }}`; the job comment counts five checks |
| `.github/CODEOWNERS`                     | planned    | changed       | Hand-back. A tech-lead line for each jscpd config                                                                                          |
| `.claude/rules/topics/code.md`           | planned    | changed       | Hand-back. "One home": the `lint:copies` sentence of the Chore                                                                             |
| `AGENTS.md`                              | planned    | changed       | Hand-back. Commands › Checks: `npm run lint:copies` after `lint:knip`                                                                      |
| `docs/architecture.md`                   | planned    | changed       | Enforcement: a **Copies** line; `copy-markers` in **Fitness tests**                                                                        |
| `scripts/word-count.mts`                 | planned    | changed       | The `docs/architecture.md` budget becomes the new count                                                                                    |
| `scripts/__tests__/word-count.test.ts`   | planned    | changed       | The `docs/architecture.md` row takes the new budget                                                                                        |
| `docs/dependencies.md`                   | planned    | changed       | If D2 is A: the jscpd limit rule                                                                                                           |
| `scripts/__tests__/tracked.ts`           | additional | changed       | `linesWhere` and `readAll`: the scan that `copy-markers` and `later-tags` shared as copies                                                 |
| `scripts/__tests__/later-tags.test.ts`   | additional | changed       | Calls `linesWhere` and `readAll`. Its cases stay the same                                                                                  |

## Order of work

1. CI build: the marker test first. Paste its failing line in the Evidence.
2. CI build: the two configs, the docs and the word budget. Push. Add `hand-back`.
3. Local session: the package rows. Run `npm run lint:copies`. Paste both shares.
4. Local session: Evidence of checks 2 and 3, with temporary copies that the session does not commit.
5. Local session: the four hand-back rows. Then run all of Commands.

## Risks

- The marker check reads the jscpd source on its default branch: `contains("jscpd:ignore-start")`. Release 5.4.4 can differ. The Evidence of step 4 shows that a marker with a reason still skips a copy.
- `formatsExts` can replace the default extensions of a format. The Evidence of step 3 shows the file count of each run, and a `.tsx` file in it.
- An unanchored `ignore` glob can match a deeper path. Check 3 proves that `lib/design/` counts. `e2e/**` matches no other tracked path on `main`.
- `code.md` has a 310-word budget. The local session runs `npm run words` after the edit.

## Proof

| Acceptance check                         | Proven by                                                    |
| ---------------------------------------- | ------------------------------------------------------------ |
| 1. Passes on `main`, prints each share   | `npm run lint:copies` output in the Evidence (local session) |
| 2. Fails over 1% and over 4%             | Two runs with temporary copies, in the Evidence              |
| 3. Counts a new folder and `lib/design/` | Two runs with temporary copies, in the Evidence              |
| 4. Marker test                           | `scripts/__tests__/copy-markers.test.ts`                     |
| 5. The `quality` step                    | The `quality` job log of the PR                              |
| 6. The Commands checks                   | Their output in the Evidence                                 |

## Out of scope

- No merge of an existing copy (Constraints).
- `design/topics/tokens.md` › Direct readers: a JSON config does not import the token file, and `tokens-page.test.ts` reads only code files.

## Deviations

- Big: `later-tags.test.ts` is not in the table. The review found that `copy-markers.test.ts` copied its scan, so the fix moves the scan to `tracked.ts` and changes both tests. The tech lead chose this fix.
- The word budgets of `docs/architecture.md` and `docs/dependencies.md` are 716 and 309, the counts after the review fixes.
- `code.md` also says to end a marker with `jscpd:ignore-end`. A `jscpd:ignore-start` with no end marker skipped no lines in the Evidence run.
