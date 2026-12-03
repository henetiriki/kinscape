# Plan: C1293: A Spec estimate counts as the size check counts, tests included

- **Spec:** #1293
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

`scripts/pr-checks.mts` gets one exported function, `counts(files)`. It returns the counted lines and the test lines, and the Size check uses its `counted` value. The new entry file `scripts/spec-size-local.mts` reads the PR files through `ghList` and the `localGh` adapter of `scripts/gh-fetch.mts`, as `review-threads-local.mts` does. Then it prints the `counts` result. Its `run` takes `env`, `git` and `exec` as arguments, so one unit test covers the usage line, the `GH_TOKEN` message and the count. In `.claude/skills/refine/spec.md`, the _Estimate_ section gets the new rules and the Estimate line format. _Draft the boxes_ then points to that section.

## Alternatives considered

- Logic in `scripts/spec-size.mts` and wiring in `spec-size-local.mts`, as in `review-threads.mts`: no CI caller exists, so a second file adds nothing.
- `run` takes a ready `Gh`, as `review-threads.mts` does: then the `GH_TOKEN` check runs first. A bad argument with no token prints no usage line. Acceptance check 4 needs both.
- The Estimate line stays in _Draft the boxes_: then the Estimate rules sit in two sections.

## Files that change

| File                                        | New / changed | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/pr-checks.mts`                     | Changed       | Export `Changed` and `NUMBER`. New export `counts(files)`: it filters `UNCOUNTED` as `size` does, sums additions and deletions as `counted`, and sums the counted files whose `filename` matches `TEST_FILE` as `tests`. `size` uses `counts(files).counted`. The values of `CAP`, `UNCOUNTED` and `TEST_FILE` stay.                                                                                                                                                                                                                     |
| `scripts/spec-size-local.mts`               | New           | `run(args, env, deps)`. If `args[0]` fails `NUMBER`, it prints `Usage: npm run spec:size:local -- <PR number>, with GH_TOKEN set` and returns 1. If `localGh` returns a message, it prints that message (it names `GH_TOKEN`) and returns 1. Else it reads `repos/{owner}/{repo}/pulls/<n>/files` with `ghList`, and it prints one line (format below). A failed read prints the error message and returns 1. An `import.meta.main` block under `v8 ignore` passes `process.env`, `execText` and a `git` that runs `execText('git', …)`. |
| `scripts/__tests__/spec-size-local.test.ts` | New           | A fake `git` and a fake `exec` that answers the `ghList` call: the usage line for no argument and for `12a`; the `GH_TOKEN` message with an empty token; the #1285 file list (23 rows, from `gh api`) prints the line of acceptance check 2; a failed read; the check-3 test (below).                                                                                                                                                                                                                                                    |
| `package.json`                              | Changed       | `"spec:size:local": "NODE_USE_ENV_PROXY=1 node scripts/spec-size-local.mts"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `.claude/skills/refine/spec.md`             | Changed       | _Estimate_ as below. In _Draft the boxes_, "Put the line `Estimate: …` under Flagged concerns." becomes "Put the Estimate line and its table under Flagged concerns."                                                                                                                                                                                                                                                                                                                                                                    |
| `scripts/__tests__/refine-skill.test.ts`    | Changed       | A new test on the text from `## Estimate` to `## Draft the boxes` (acceptance checks 1 and 5).                                                                                                                                                                                                                                                                                                                                                                                                                                           |

**The printed line.** `<counted> counted lines, <tests> test lines, test share <p>%`. The two counts use `toLocaleString('en-US')`. p is `Math.round(100 × tests ÷ counted)`. For #1285 the line is `1,336 counted lines, 692 test lines, test share 52%`.

**The new _Estimate_ section.** About these words:

> Cap each Spec at `CAP` changed lines. Do not count the paths of `UNCOUNTED`. Both are in `scripts/pr-checks.mts`.
>
> Estimate each Spec from a merged Spec of the same kind:
>
> 1. Run `npm run spec:size:local -- <PR number>` on the PR of that Spec. Take its test share p.
> 2. Write `Estimate: about N lines, measured on <Spec> (#n), tests <p>%`.
> 3. Under the Estimate line, write a table with one row for each part: `Part`, `Code lines`, `Test lines`. Test lines = code lines × p ÷ (100 − p), rounded to 10. N is the sum of the table.
> 4. If no merged Spec has the same kind, write `Estimate: about N lines, no comparable Spec`. Keep the table. Estimate the test lines of each part by hand.
> 5. Ask the tech lead to confirm N before you draft.

## Order of work

1. Test first: write `spec-size-local.test.ts` and the `refine-skill.test.ts` test. See each fail on the behaviour.
   - **Check 3.** One fake list holds 900 lines in `lib/`, 100 in `lib/__tests__/`, and lines in `plans/` and `data/`. `pr-checks.mts` `run` prints `- Size: 1000 changed lines`. `spec-size-local.mts` `run` prints `1,000 counted lines`. The test strips the commas and compares the two numbers.
   - **Checks 1 and 5.** The _Estimate_ text holds `` `CAP` ``, `` `UNCOUNTED` `` and `npm run spec:size:local`. It does not hold `String(CAP)`, `lockfiles`, `package-lock` or `':!`. It holds the new Estimate line, `code lines × p ÷ (100 − p)` and `no comparable Spec` with `by hand`.
2. `counts` in `pr-checks.mts`. `pr-checks.test.ts` passes unchanged.
3. `spec-size-local.mts` and the npm script.
4. `spec.md`.
5. Run `npm run spec:size:local -- 1285`, and run it again with `GH_TOKEN` empty. Paste both outputs in the PR Evidence. If the run has no `GH_TOKEN`, ask the tech lead to run them in a local session.
6. Run `npm run words` and each check in [Verifying your work](../../AGENTS.md#verifying-your-work).

## Risks

- **A PR with 0 counted lines.** p is `NaN`, and the line says `test share NaN%`. Only a PR of plans, data or generated files reaches it, and the Estimate rules measure a Spec with code. A guard costs about 2 lines and one test. The build adds none.
- **A test share of 100%.** The formula divides by 0. No merged Spec has only test lines. The build adds no words to `spec.md` for it.
- **`pr-checks.mts` runs in CI from the base commit.** The change to `size` keeps its output, and `pr-checks.test.ts` pins that output.

## Proof

| Acceptance check                                                                                           | Proven by                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. _Estimate_ names `CAP` and `UNCOUNTED`, with no cap number or path list                                 | The new `refine-skill.test.ts` test                                                                                                                                                  |
| 2. `spec:size:local -- 1285` prints 1,336, 692 and 52%                                                     | The #1285 test in `spec-size-local.test.ts`; Order of work step 5, in the PR Evidence                                                                                                |
| 3. The script's count equals the Size check's count                                                        | The check-3 test in `spec-size-local.test.ts`                                                                                                                                        |
| 4. Empty `GH_TOKEN`: exit 1, names `GH_TOKEN`; bad argument: usage, exit 1                                 | `spec-size-local.test.ts`; step 5 with the token empty                                                                                                                               |
| 5. `spec.md` holds the line format, the table, the formula and the no-comparable rule                      | The new `refine-skill.test.ts` test                                                                                                                                                  |
| 6. `npm run words` passes; no budget rises                                                                 | `npm run words`; `git diff origin/main -- scripts/word-count.mts` is empty                                                                                                           |
| Constraints: `CAP`, `UNCOUNTED`, `TEST_FILE` values; no copied pattern; no CI caller; `BUILD.md` unchanged | `pr-checks.test.ts` (`CAP` is 660, the `UNCOUNTED` paths); `spec-size-local.mts` imports `counts`; `git diff --stat origin/main` names no file in `.github/` and no `plans/BUILD.md` |

## Out of scope

- The too-big rule in `plans/BUILD.md`.
- `slice-intent.md`: it links to `spec.md#estimate`, and that heading stays.
- The Estimate lines of filed Specs.

## Deviations

- `Changed` lives in `scripts/types.ts`, not in `scripts/pr-checks.mts`: the lint rule needs a type export there. `pr-checks.mts` imports it.
- The new Estimate steps are bullets, not a numbered list. `refine-skill.test.ts` finds item 4 of `spec.md` by its number. A numbered list in _Estimate_ matches first.
- `hand-back.mts` and `issue-status.mts` import `Changed` from `scripts/types.ts` and take a `Pick` of it. Each file had its own `Changed` type (review finding).
