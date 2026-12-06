# Plan: C1361: Override minimatch and qs under Stryker

- **Chore:** #1361
- **Requirement IDs:** None: dev tooling
- **Status:** approved

## Approach

#1352 added `@stryker-mutator/core` 10.1.1, the latest release. It asks for `minimatch` `~10.2.4` and `typed-rest-client` `~2.3.0`. `typed-rest-client` 2.3.1 pins `qs` 6.15.1. These copies open Dependabot alerts #3, #13 (`minimatch`) and #9, #12 (`qs`). `npm audit` offers no fix for `minimatch`.

- **Nested overrides.** Add `"@stryker-mutator/core": { "minimatch": "11.0.10" }` and `"typed-rest-client": { "qs": "6.17.1" }` to `package.json` › `overrides`. A root `minimatch` override would also move the three `eslint-plugin-*` packages from `minimatch` 3 to 11, which has a different API. Each other `minimatch` in the tree is 11.0.10 already, and the other `qs` is 6.17.1.
- **Exact pins.** The existing overrides use exact pins, and Dependabot does not update an override.
- **Compatibility.** Stryker imports only `minimatch` and `Minimatch` from `minimatch`, and 11.0.10 keeps both. Stryker uses `typed-rest-client` only in `stryker init` and the dashboard reporter. `npm run mutate` runs neither.
- **Docs.** `docs/dependencies.md` has 272 of 275 words. Merge the three `eslint-plugin-*` rows into one row ([D1](#decisions)). Then add one row for each new override.
- **Who builds.** A local session builds the Chore. The CI build cannot run `npm install`, so it cannot change `package-lock.json`.

Use `--cache "$TMPDIR/npm-cache"` on each `npm` command that writes the cache: the `~/.npm` cache has root-owned files.

## Decisions

**D1 · Room in the `docs/dependencies.md` word budget** · Decides: Tech lead

The file has 272 of 275 words. The two new rows add about 16 words.

- **A.** Merge the three `eslint-plugin-*` rows into one row. This saves about 16 words. The change stays inside the Chore's Constraints.
- **B.** Raise the budget to 300 in `scripts/word-count.mts` and `word-count.test.ts`. This breaks the Chore's Constraints.

**Answer: A** (@henetiriki)

## Alternatives considered

- A root `minimatch` override: it moves `minimatch` 3 under the `eslint-plugin-*` packages to 11.
- An override of `typed-rest-client` to 3.1.3: Stryker asks for `~2.3.0`, and a major release can change the API of the dashboard reporter.
- Wait for a Stryker release: none exists, and the alerts have a two-week deadline.

## Files that change

| File                                      | New / changed | What                                                                                          |
| ----------------------------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `package.json`                            | Changed       | `overrides`: `@stryker-mutator/core` › `minimatch` 11.0.10; `typed-rest-client` › `qs` 6.17.1 |
| `package-lock.json`                       | Changed       | The Stryker copy of `minimatch` and the `typed-rest-client` copy of `qs`                      |
| `docs/dependencies.md`                    | Changed       | Overrides table: one `eslint-plugin-*` row; a row for each new override                       |
| `plans/chores/C1361-stryker-overrides.md` | New           | This plan                                                                                     |

## Order of work

1. In `package.json` › `overrides`, add the two nested overrides. Keep the keys in alphabetical order.
2. Run `npm install`. Do not use `npm audit fix --force`.
3. Check `npm audit`, `npm ls minimatch qs --all` and the `package-lock.json` diff. The diff holds only the packages in _Files that change_.
4. Edit the `docs/dependencies.md` › Overrides table:
   - Replace the three `eslint-plugin-*` rows with `` `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react` `` | `eslint` 10 peer conflict | Each accepts `eslint` 10.
   - Add `` `@stryker-mutator/core` › `minimatch` `` | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | `@stryker-mutator/core` accepts `minimatch` ≥ 11.0.8.
   - Add `` `typed-rest-client` › `qs` `` | GHSA-q8mj-m7cp-5q26, GHSA-6pq8-jhm2-2vcw | `@stryker-mutator/core` accepts `typed-rest-client` 3.
5. Run `npm run words`.
6. Run `KINSCAPE_MUTATE='lib/domain/ids/**' npm run mutate`. Check that it writes `reports/mutation/mutation.html`. Then run `git status --short`.
7. Run each check of [Commands](../../AGENTS.md#commands).

## Risks

- **Stryker globs with `minimatch` 11.** `stryker.config.mjs` uses `!` globs and an extglob (`!(*.ts|…)`). Step 6 proves that Stryker still selects the files. If the run fails, stop. Ask the tech lead.
- **`npm install` moves a package outside this plan.** Step 3 checks the lockfile diff. Revert any other entry.
- **Sandbox.** Do not use Stryker's `--inPlace` mode. For a browser that cannot start, see [Checks per run](../../.claude/rules/topics/tests.md#checks-per-run).

## Proof

| Acceptance check                                                       | Proven by                                    |
| ---------------------------------------------------------------------- | -------------------------------------------- |
| `npm audit` reports 0 vulnerabilities                                  | `npm audit` output in the PR                 |
| No `minimatch` 10 and no `qs` 6.15.1                                   | `npm ls minimatch qs --all` output in the PR |
| `KINSCAPE_MUTATE='lib/domain/ids/**' npm run mutate` writes the report | The run output of step 6                     |
| All Commands checks pass                                               | Output in the PR                             |
| Dependabot closes alerts #3, #9, #12 and #13                           | The tech lead, after the merge               |

## Out of scope

- A Stryker upgrade or an upstream issue for Stryker.
- A change to a direct dependency version.

## Deviations

- Big: the session did not run step 6 (`npm run mutate`), at the tech lead's request. No run proves that Stryker selects files with `minimatch` 11.
- `npm install` and `npm update` kept the locked `minimatch` 10.2.6 and `qs` 6.15.1. The session deleted the two lock entries by hand. Then `npm install` used the root copies.
- The session did not finish `npm run e2e`. The CI e2e job is the check.
- The merged `eslint-plugin-*` row ([D1](#decisions)) is a docs edit that the Chore does not name.
