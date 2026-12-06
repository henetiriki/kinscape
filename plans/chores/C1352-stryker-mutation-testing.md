# Plan: C1352: Add Stryker mutation testing as npm run mutate

- **Chore:** #1352
- **Requirement IDs:** None: test tooling
- **Status:** approved

## Approach

A local session adds `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` as exact devDependencies ([D2](#decisions)). Both have the `Apache-2.0` licence (`npm view`).

- **Config.** A new `stryker.config.mjs` at the root. Stryker finds a file with this name without a flag, so the script is `stryker run`.
  - It imports the default export of `#ks/vitest.config.mts` and reads `test.coverage.include` and `test.coverage.exclude`. The config types no glob again.
  - It splits `process.env.KINSCAPE_MUTATE` at each `,`, trims each part and drops an empty part. With no part left, the run uses the coverage `include`.
  - `mutate` is that list, then each coverage `exclude` glob with a `!` in front.
  - `testRunner` is `vitest`. The config sets no `thresholds` and no `checkers`. Stryker keeps its default reporters (`clear-text`, `progress`, `html`), so the run writes `reports/mutation/mutation.html`.
  - The header comment says how to narrow a run with `KINSCAPE_MUTATE`. It also says that `--mutate` replaces the whole list, so the exclude globs no longer apply.
- **Env lint.** The lint rule of `eslint.config.mjs` lets only `server/env.mts` read a `KINSCAPE_` variable. Test code can read the Test-only ones. These changes let the config read `KINSCAPE_MUTATE`:
  - The new `docs/infrastructure.md` row marks the variable "Test-only".
  - `TEST_ONLY_VARIABLES` gets `KINSCAPE_MUTATE`. The test of `scripts/__tests__/page-env-rules-config.test.ts` keeps that list and the docs rows in step.
  - The test-code block gets `stryker.config.mjs` in its `files`.
- **Types.** `allowJs` is off. `types/modules.d.ts` declares `*/stryker.config.mjs` as a default export with `mutate: string[]`, as for `eslint.config.mjs`. The declaration names no `@stryker-mutator` type, so knip finds no unlisted package.
- **Ignores.** Stryker writes `reports/mutation/` and, during a run, `.stryker-tmp/`.
  - `.gitignore`, `.prettierignore` and `globalIgnores` of `eslint.config.mjs` get both folders.
  - knip reads `.gitignore` by default, so it needs no entry.
  - `tsconfig.json` `exclude` gets `.stryker-tmp`. The `include` takes `**/*.ts`, and a failed run leaves a copy of the repo in the folder. Then `npm run typecheck` would check the copy.
- **Unit test.** `__tests__/stryker-config.test.ts` stubs `KINSCAPE_MUTATE`, resets the modules and imports the config again. It compares `mutate` with the lists of `vitest.config.mts`:
  - unset: the coverage `include`, then each `exclude` glob with `!`;
  - `''`: the same list;
  - `'lib/domain/**,server/env.mts'`: those two globs, then each `exclude` glob with `!`.

## Decisions

**D2 · Who builds the Chore** · Decides: Tech lead

The CI build cannot add a package (`npm install` is off). The CI rules also deny a `VAR=` prefix, so CI cannot run `KINSCAPE_MUTATE='lib/domain/**' npm run mutate`. Four done checks need that run. Without the packages, the `stryker` binary of the script is missing, and `npm run lint:knip` fails.

- **A.** The tech lead builds the whole Chore in a local session (`build-local`). The session adds the packages, builds each row and runs each done check. Cost: one local session; no CI build.
- **B.** Before the approving review, a local session adds the packages to this branch. The CI build builds each other row, runs `npm test` and adds `hand-back`. Then a local session runs the `KINSCAPE_MUTATE` run and pastes the Evidence. Cost: two local steps and one CI build.
- **C.** Approve first. The CI build builds the rows that need no package and writes a "Big:" line for the packages. Then a local session adds the packages and runs the done checks. Cost: two sessions, and `lint:knip` fails on the branch until the second session.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The word budget of `docs/infrastructure.md`** · Decides: Tech lead

The file had 999 of 1000 words. The shortest `KINSCAPE_MUTATE` row gives 1014.

- **A.** Raise the budget to 1050.
- **B.** Cut about 14 words from other rows of the table.
- **C.** Leave `npm run words` failing for the tech lead.

**Answer: A** (@henetiriki). After #1355 set the budget to 1040, the tech lead chose 1060: 1040 and the 15-word row.

## Alternatives considered

- A `stryker.config.mts`: the plan run had no package to check that Stryker finds a `.mts` config without a flag. The Chore says the script is `stryker run`, with no flag. `.mjs` is the name that `stryker init` writes.
- Named exports of the two coverage lists from `vitest.config.mts`: the default export already holds them, and the Chore keeps `npm test` as it is.
- A `mutateList(env)` export that the test calls: the test then does not prove that the default export reads `KINSCAPE_MUTATE`.

## Files that change

| File                                              | New / changed | What                                                                                                                                               |
| ------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package.json`                                    | Changed       | `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` in `devDependencies`, exact versions; `"mutate": "stryker run"`                       |
| `package-lock.json`                               | Changed       | The two packages and their dependencies                                                                                                            |
| `stryker.config.mjs`                              | New           | The config of the Approach, with the header comment                                                                                                |
| `__tests__/stryker-config.test.ts`                | New           | The three cases of the Approach, the git-ignored list and the `.git` file                                                                          |
| `eslint.config.mjs`                               | Changed       | `globalIgnores`: `.stryker-tmp/**`, `reports/mutation/**`; `KINSCAPE_MUTATE` in `TEST_ONLY_VARIABLES`; `stryker.config.mjs` in the test-code block |
| `scripts/__tests__/page-env-rules-config.test.ts` | Changed       | `stryker.config.mjs` in the `it.each` list of files that can read a Test-only variable                                                             |
| `docs/infrastructure.md`                          | Changed       | The `KINSCAPE_MUTATE` row, after `KINSCAPE_TEST_DATABASE_URL`, marked "Test-only"                                                                  |
| `scripts/word-count.mts`                          | Changed       | The `docs/infrastructure.md` budget: 1060 ([D3](#decisions))                                                                                       |
| `scripts/__tests__/word-count.test.ts`            | Changed       | The same budget                                                                                                                                    |
| `.gitignore`                                      | Changed       | `/.stryker-tmp/` and `/reports/mutation/`                                                                                                          |
| `.prettierignore`                                 | Changed       | `.stryker-tmp` and `reports/mutation`                                                                                                              |
| `tsconfig.json`                                   | Changed       | `.stryker-tmp` in `exclude`                                                                                                                        |
| `plans/chores/C1352-stryker-mutation-testing.md`  | New           | This plan                                                                                                                                          |

## Order of work

If D2 is A, the local session does each step. If D2 is B, the local session does steps 1 and 7, and the CI build does steps 2 to 6.

1. Run `npm install --save-dev --save-exact @stryker-mutator/core @stryker-mutator/vitest-runner`. Check that `license` in the `package.json` of each package under `node_modules/@stryker-mutator/` is `Apache-2.0`.
2. Write `__tests__/stryker-config.test.ts`, and a `stryker.config.mjs` with only `testRunner`. Run the test, and paste the failing line in the Evidence.
3. Write the config and the `"mutate"` script. Run the test.
4. Change `eslint.config.mjs`, `docs/infrastructure.md` and `page-env-rules-config.test.ts`. Run `page-env-rules-config.test.ts`.
5. Change `.gitignore`, `.prettierignore` and `tsconfig.json`.
6. Run each check of [Commands](../../AGENTS.md#commands).
7. Run the done checks:
   - Run `KINSCAPE_MUTATE='lib/domain/**' npm run mutate`. Paste the run time and the mutation score in the Evidence.
   - Search `reports/mutation/mutation.html` for `__tests__` and `.test.`, and paste the two counts of 0.
   - Run `git status --short`, and paste its empty output.
   - Run `KINSCAPE_MUTATE='lib/domain/ids/**' npm run mutate -- --cleanTempDir false`. This keeps `.stryker-tmp/`. Then run `npm run lint`, `npm run format:check`, `npm run lint:knip`, `npm run typecheck` and `git status --short`. Delete `.stryker-tmp/`.

## Risks

- **Vitest projects.** The config has the `react-19`, `database-pglite` and `react-18` projects. If the Vitest runner cannot run one of them, the build stops and asks the tech lead. The Chore gives no option to narrow the projects.
- **Sandbox size.** Stryker copies the repo to `.stryker-tmp/`, with `.next/`, `coverage/` and the map data. If the copy is slow, the build adds those folders to `ignorePatterns` and writes a line under Deviations.
- **knip.** If knip reports `stryker.config.mjs` or `@stryker-mutator/vitest-runner` as unused, the build adds the file to `entry` or the package to `ignoreDependencies` in `knip.ts`. It writes a line under Deviations.
- **A brace glob.** `KINSCAPE_MUTATE='lib/**/*.{ts,tsx}'` splits at the comma inside the braces. `--mutate` splits the same way, as the Chore asks. The header comment says so.
- **Run time.** A full run mutates every covered file, and the Chore adds no CI job, so only a person starts it.

## Proof

| Acceptance check                                                                     | Proven by                                                                   |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `KINSCAPE_MUTATE='lib/domain/**' npm run mutate` completes and writes an HTML report | The run output of step 7, and the path of `reports/mutation/mutation.html`  |
| The report lists no file that the coverage `exclude` matches                         | The two counts of 0 of step 7; `stryker-config.test.ts` shows the `!` globs |
| The PR Evidence gives the run time and the mutation score of that run                | The `clear-text` output of step 7                                           |
| The unit test shows the mutate list for unset or empty, and for two globs            | `__tests__/stryker-config.test.ts`, three cases                             |
| After a run, `git status` shows no new file                                          | The two `git status --short` outputs of step 7                              |
| Each check in `AGENTS.md` › Commands passes                                          | The output of step 6                                                        |

## Out of scope

- A CI job, a break threshold or the TypeScript checker: the Constraints ban them.
- A line in `AGENTS.md` › Commands: a Constraint bans it.
- `stryker.config.mjs` in the invisible list of `scripts/vercel-ignore.mts`.
- A fix of a surviving mutant.

## Deviations

- `stryker-config.test.ts` loads both configs in a Node child, not with `vi.resetModules`. In a jsdom test, Vite rewrites the `new URL('.', import.meta.url)` of `vitest.config.mts`. So `types/modules.d.ts` does not change.
- `ignorePatterns` takes the git-ignored paths (`git ls-files --others --ignored --exclude-standard --directory`). Stryker reads no `.gitignore`, so it copied `.env.local`, `.idea/` and `.claude/worktrees/`, and the sandbox denied the `.idea/` copy. The list uses `-z`, and a backslash makes each glob character of a path literal.
- The `buildCommand` writes a `.git` file (`gitdir: <git dir of the repo>`) into the Stryker copy, and the config sets `GIT_OPTIONAL_LOCKS=0`. The copy has no `.git`, so a test that runs `git ls-files` found no file, and a run that selected `literals.test.ts` failed. `GIT_DIR` is not used: a test that makes its own git repo would then write to the repo.
- `mutate` ends with `!**/!(*.ts|*.tsx|*.js|*.mjs|*.mts)`, from the file types of the coverage `include`. A narrowed glob such as `server/db/**` selected `.sql` files, which Stryker cannot parse.
- The exclude check counts the mutated files of the report's JSON, not each `__tests__` and `.test.` text. The report also names the test files that ran, so a text search finds 180.
