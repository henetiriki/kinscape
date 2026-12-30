# Plan: C1806: Bump minimatch to 11.0.31

- **Chore:** #1806
- **Requirement IDs:** None: dev tooling
- **Status:** approved

## Approach

Dependabot alert #14 (GHSA-p9q2-3w37-w9wr) covers `minimatch` ≥ 11.0.0 and < 11.0.25. The lockfile held 11.0.10. The tech lead did the change by hand in PR #1805 before the issue existed. This plan records it.

- **Direct dependency.** `package.json` › `devDependencies` gets `"minimatch": "11.0.31"`. Dependabot then has one version to bump.
- **Override.** `overrides` › `@stryker-mutator/core` › `minimatch` is `"$minimatch"`, so the Stryker copy follows the direct dependency.
- **knip.** No file imports `minimatch`. `knip.ts` › `ignoreDependencies` lists it, as it lists the other packages that no file imports.
- **Docs.** `docs/dependencies.md` › Overrides says that the Stryker override reads the devDependency. Its row names the new advisory and the new "Remove when" version.

## Decisions

**D1 · How the Stryker override gets its version** · Decides: Tech lead

[C1361](C1361-stryker-overrides.md) chose a literal nested override and no direct `minimatch` dependency. The tech lead's hand change reverses that choice. The Chore constraint "Do not change the `minimatch` 3 copies" holds in both options.

- **A.** Keep `$minimatch` and the direct devDependency. It needs a `knip.ts` ignore and a plan row for the new dependency. Dependabot bumps one version.
- **B.** Set the override to the literal `11.0.31` and drop the devDependency. The lockfile moves 3 packages. A later bump is by hand.

Recommended: B, because it keeps the C1361 choice and the lockfile diff small. A needs a knip ignore.

**Answer: A** (@henetiriki)

## Alternatives considered

- Option B of [D1](#decisions): in a scratch copy, `npm update minimatch` then moved only `minimatch`, `brace-expansion` and `@isaacs/nonrecursive-glob-match`, and `npm audit` reported 0 vulnerabilities.

## Files that change

| File                                   | Origin  | New / changed | What                                                                          |
| -------------------------------------- | ------- | ------------- | ----------------------------------------------------------------------------- |
| `package.json`                         | planned | Changed       | `devDependencies`: add `minimatch` 11.0.31. `overrides`: Stryker `$minimatch` |
| `package-lock.json`                    | planned | Changed       | `minimatch` 11.0.31 and the packages that `npm` moved with it                 |
| `knip.ts`                              | planned | Changed       | `ignoreDependencies`: add `minimatch`                                         |
| `docs/dependencies.md`                 | planned | Changed       | Overrides intro and the `@stryker-mutator/core` › `minimatch` row             |
| `plans/chores/C1806-bump-minimatch.md` | planned | New           | This plan                                                                     |

## Order of work

1. Add the devDependency and the `$minimatch` override (done by hand, `c9c53532`).
2. Update the lockfile (done by hand, `a57bac22`).
3. Add `minimatch` to `knip.ts` › `ignoreDependencies`.
4. Edit the `docs/dependencies.md` intro and row.
5. Run `npm run lint:knip`, `npm run words` and `npm run format:check`.

## Risks

- **Lockfile churn.** `a57bac22` moved about 150 packages that the alert does not touch. Examples are `typescript-eslint` 8.79.0, the hoisted Babel 8, `ajv` 8 and a `tslib` downgrade. CI passes the test, e2e and design jobs on it.

## Proof

| Acceptance check                      | Proven by                               |
| ------------------------------------- | --------------------------------------- |
| `npm audit` reports 0 vulnerabilities | CI `quality` job and `npm audit` output |
| No `minimatch` from 11.0.0 to 11.0.24 | `npm ls minimatch --all`                |
| `npm run lint:knip` passes            | CI `quality` job                        |
| All Commands checks pass              | CI                                      |
| Dependabot closes alert #14           | The tech lead, after the merge          |

## Out of scope

- A Stryker upgrade.
- A change to the `minimatch` 3 copies under the `eslint-plugin-*` packages.

## Deviations

- The branch is `chore/bump-minimatch`, not `chore/C1806-bump-minimatch`. The tech lead chose to keep it, because a new name needs a new PR.
- The first two commits (`c9c53532`, `a57bac22`) predate the issue and the plan. Their messages do not follow the git rules.
- Big: the lockfile moves about 150 packages outside the alert. The tech lead accepted it.
