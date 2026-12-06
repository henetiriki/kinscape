# Plan: C1351: Add eslint-plugin-sonarjs with a suppressions file

- **Chore:** #1351
- **Requirement IDs:** None: lint tooling
- **Status:** approved

## Approach

A local session adds `eslint-plugin-sonarjs` as a pinned devDependency ([D1](#decisions)). The CI build then does these steps:

- **Lint.** `eslint.config.mjs` imports `sonarjs` from `eslint-plugin-sonarjs`. A new block spreads `sonarjs.configs.recommended` with `files: ['**/*.{cjs,cts,js,jsx,mjs,mts,ts,tsx}']`. These are the code files that lint checks. `package.json` is the one other file that lint checks, and its JSON parser cannot run sonarjs rules.
- **Suppressions.** `npm run lint -- --suppress-all` writes `eslint-suppressions.json`. ESLint reads the file from the repo root, so `npm run lint` and the pre-commit hook need no new flag.
- **Size.** `UNCOUNTED` in `scripts/pr-checks.mts` gets `/^eslint-suppressions\.json$/`.
- **Suppressions check.** A fifth check, `Suppressions`, runs after `Size`:
  - If the diff does not change `eslint-suppressions.json`, it passes.
  - It reads the file at the merge base and at the head. An `HTTP 404` gives an empty file, so a new file counts from zero and a deleted file passes. Any other failed call is a failure line.
  - A zod schema parses each copy as `{ [file]: { [rule]: { count } } }`. A parse error is a failure line.
  - For each file and rule of the head, it fails when the head count is above the base count. A missing base entry is 0.
  - Each failure line names the file, the rule and both counts. It tells the author to fix the new error, or to give it an `eslint-disable` comment with its reason.
- **One home.** The read of the base and head copies in `New dependencies` moves into a helper. Both checks call it. The base copy comes from the merge base. The base tip also holds what `main` changed after the branch point.
- **One phase.** A pure function compares the two copies of `eslint-suppressions.json`.
- **404.** `notFound` of `scripts/plan-new.mts` moves to `scripts/gh-not-found.mts`. Both scripts import it.

## Decisions

**D1 · When the package lands on the branch** · Decides: Tech lead

The approving review starts the CI build at once ([building](../../docs/building.md#specs-bugs-and-chores)). The CI build cannot add a package (`npm install` is off). Without the package, the build cannot change `eslint.config.mjs` or write `eslint-suppressions.json`. The pre-commit hook lints each staged file, so a config that imports a missing package also stops each commit.

- **A.** Before the approving review, the tech lead's local session adds the package to this branch. It pushes `package.json` and `package-lock.json`. The CI build then builds every other row. Cost: one local step before approval.
- **B.** Approve first. The CI build builds the `scripts/` rows and writes a "Big:" line for the package. Then a local session builds the lint rows. Cost: two build sessions, and the CI build cannot check the lint items of the done list.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The comment of `ci-pr-checks.yml`** · Decides: Tech lead

Lines 3 and 4 of `.github/workflows/ci-pr-checks.yml` list each rule of `scripts/pr-checks.mts`. #1351 does not name the file. It is a hand-back path, so only a local session can change it.

- **A.** The local session of D1 adds the suppression rule to the comment. Cost: one comment line; the plan row gives the PR the `hand-back` label.
- **B.** Leave the comment. Cost: none. The comment then omits one rule of the script.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- `--pass-on-unpruned-suppressions`: a Constraint of #1351 bans it.
- An `eslint-disable` comment on each current error: it edits each file with an error, and #1353 then edits each one again.
- A comparison with the base tip: a file that `main` changed after the branch point then shows as a change of the PR.

## Files that change

| File                                         | New / changed | What                                                                                                                                                       |
| -------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                               | Changed       | Local session: `eslint-plugin-sonarjs` in `devDependencies`, exact version (D1)                                                                            |
| `package-lock.json`                          | Changed       | Local session: the package and its dependencies                                                                                                            |
| `.github/workflows/ci-pr-checks.yml`         | Changed       | Local session, if D2 is A: the suppression rule in the header comment                                                                                      |
| `eslint.config.mjs`                          | Changed       | The `sonarjs.configs.recommended` block                                                                                                                    |
| `eslint-suppressions.json`                   | New           | Each sonarjs error on `main`, from `npm run lint -- --suppress-all`                                                                                        |
| `scripts/pr-checks.mts`                      | Changed       | `UNCOUNTED` entry; the `Suppressions` check; the read helper; the pure `raised` comparison; the header says five rules                                     |
| `scripts/gh-not-found.mts`                   | New           | `notFound`, from `scripts/plan-new.mts`                                                                                                                    |
| `scripts/plan-new.mts`                       | Changed       | Imports `notFound`                                                                                                                                         |
| `scripts/__tests__/pr-checks.test.ts`        | Changed       | The fake `gh` serves `eslint-suppressions.json` and a 404; new `Suppressions` tests; the Size path list; the skip tests name five checks and checks 2 to 5 |
| `plans/chores/C1351-sonarjs-suppressions.md` | New           | This plan                                                                                                                                                  |

## Order of work

1. Local session (tech lead), before the approving review if D1 is A:
   - Run `npm install --save-dev --save-exact eslint-plugin-sonarjs`.
   - Check that `license` in `node_modules/eslint-plugin-sonarjs/package.json` is `LGPL-3.0-only`.
   - If D2 is A, edit the comment of `ci-pr-checks.yml`.
   - Push the changed files to this branch.
2. CI build: write the `Suppressions` and Size tests. Run them, and paste the failing line in the Evidence.
3. CI build: change `scripts/pr-checks.mts`. Run `pr-checks.test.ts` and `spec-size-local.test.ts`.
4. CI build: in one commit, change `eslint.config.mjs` and write `eslint-suppressions.json`. The pre-commit hook lints each staged file, so the two go together.
   - Run `npm run lint -- --suppress-all`.
   - Run `npm run format`.
   - Run `npm run lint`. Paste the error count and file count in the PR.
5. CI build: show the lint failure. Do not stage the temporary line.
   - Add a nested ternary to a file that holds no `sonarjs/no-nested-conditional` entry.
   - Run `npm run lint`, and paste the failure in the Evidence.
   - Remove the line.
6. CI build: run the done-check grep of [Proof](#proof). Then run each check of [Commands](../../AGENTS.md#commands).

## Risks

- **Warnings.** `--suppress-all` records only errors, and `npm run lint` fails on a warning. If the recommended config sets a rule to `warn`, the build sets each recommended sonarjs rule to `error` and writes a line under Deviations.
- **Peer range.** If `npm install` reports an `eslint` 10 peer conflict, the local session adds `"eslint-plugin-sonarjs": { "eslint": "$eslint" }` to `overrides`, as for the three other plugins. It then adds a row to the _Overrides_ table of `docs/dependencies.md`.
- **Type information.** The config gives no TypeScript program to the parser, so the sonarjs rules that need types report nothing. This Chore does not enable typed lint.
- **A rename.** `git mv` of a file with suppressed errors adds a new key, so the `Suppressions` check fails. The author fixes the errors or gives each one an `eslint-disable` comment with its reason. #1351 asks for this result.
- **A PR that merges first.** It can add a sonarjs error before this PR merges. Before the merge, update the branch and run `npm run lint`. If it fails, run step 4 again.
- **Lint time.** sonarjs adds time to `npm run lint`. The build pastes the time before and after step 4.
- **Size.** The PR checks run from the base commit, so this PR's Size check counts `eslint-suppressions.json`. The tech lead adds `size: accepted` ([Constraints](https://github.com/henetiriki/kinscape/issues/1351)).

## Proof

| Acceptance check                                                           | Proven by                                                                           |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run lint` passes on the PR branch                                     | The `npm run lint` output of step 4 and the CI lint job                             |
| A new sonarjs error in a changed file makes `npm run lint` fail            | The lint output of step 5, in the Evidence                                          |
| `eslint-suppressions.json` holds only `sonarjs/*` rules                    | `git grep -P -n '^    "(?!sonarjs/)' -- eslint-suppressions.json` finds none        |
| The new check fails when a PR adds a file, a rule or a higher count        | `pr-checks.test.ts` › `Suppressions`, one test for each case                        |
| The new check passes when a PR keeps or lowers each count                  | `pr-checks.test.ts` › `Suppressions`: an equal count, a lower count, a deleted file |
| The Size check does not count `eslint-suppressions.json`                   | `pr-checks.test.ts` › `Size` › the path list                                        |
| No file under `app/`, `features/`, `lib/` or `server/` imports the package | `git grep -n "eslint-plugin-sonarjs" -- app features lib server` finds none         |
| Each check in `AGENTS.md` › Commands passes                                | The output of step 6                                                                |

## Out of scope

- A fix of a suppressed error: #1353.
- Typed lint for the sonarjs rules that need types.
- Each other lint rule.

## Deviations

- The `sonarjs` block takes only the `plugins` and `rules` of `sonarjs.configs.recommended`. The config also sets the React version to `999.999.999`, and that value would replace the version that `eslint-config-next` detects for the react rules.
- The read helper reads both copies, not only the merge base. `raised` compares them. `notFound` moves to `scripts/gh-not-found.mts`. The One home and One phase rules of `code.md` need the three changes.
