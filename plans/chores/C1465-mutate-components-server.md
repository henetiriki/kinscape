# Plan: C1465: Make npm run mutate work for app/components and server

- **Spec:** #1465
- **Requirement IDs:** None: test tooling
- **Status:** approved

## Approach

Change `stryker.config.mjs` in two places. Each change removes one cause of a failed dry run.

- **`ArrowFunction`.** Add `mutator: { excludedMutations: ['ArrowFunction'] }` to the config (D1). The instrumented `SheetPanel` becomes a union with `() => undefined`. TypeScript then gives the `children` prop of `Sheet` no declarations, and `describeControl` in `scripts/design-system.mts` throws on `prop.declarations!`.
- **`SERVER_ONLY`.** Import `SERVER_ONLY` from `#ks/scripts/safety.mts`. Add a `!<path>` negation for each `SERVER_ONLY` path to `mutate`, after the coverage `exclude` negations and before the file-type glob. Stryker puts its prelude before `import 'server-only'`, and `boundaryBreaks` then names each of the 4 entry points.

Node already loads `scripts/safety.mts` from `eslint.config.mjs`, so the import works in the config.

Rewrite the comment at the top of the config:

- A full run mutates each file that `npm test` covers, except the `SERVER_ONLY` entry points.
- Give the two reasons of the Chore's _Why_.

**The cost.** The `ArrowFunction` mutator replaces the body of an arrow function that has an expression body with `undefined`. It skips a block body. After this Chore, no run makes that mutant, in any scope. The other mutators still mutate the expression in the body. The 4 `SERVER_ONLY` files get no mutant at all. #1470 measured `server/**` without them.

**A narrower exclusion.** A `// Stryker disable next-line ArrowFunction: <reason>` comment above `export const SheetPanel` is possible (D1 B). It covers only the break that the Chore names. Another control that reads `ComponentProps<typeof X>` can break a later run in the same way.

The readers of `mutate` and `mutator` are these:

- Stryker;
- `__tests__/stryker-config.test.ts`;
- the `KINSCAPE_MUTATE` row of `docs/infrastructure.md`. Its text "mutates only the matching files" stays true.

## Decisions

**D1 · How far the ArrowFunction exclusion reaches** · Decides: Tech lead

The Chore excludes `ArrowFunction` in every scope, and asks if a narrower exclusion is possible. #1469 and #1470 give their scores (85.7% and 90.8%) from runs that skipped `ArrowFunction`. B and C add `ArrowFunction` mutants to their reruns, so those scores no longer compare.

- **A.** Exclude `ArrowFunction` in the config, for every scope. One config line. No run tests that mutant.
- **B.** Put a `// Stryker disable next-line ArrowFunction: <reason>` comment above `export const SheetPanel` in `app/components/overlays/Sheet.tsx`. One source line. Each later control that derives its props from another arrow component can break a dry run again. Each break needs its own comment.
- **C.** In `Sheet.tsx`, write `Pick<SheetPanelArgs, 'children'>` in place of `Pick<ComponentProps<typeof SheetPanel>, 'children'>`. The same cost as B, with no Stryker comment.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                             | New / changed | What                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stryker.config.mjs`                             | Changed       | `mutator.excludedMutations`, the `SERVER_ONLY` negations and the top comment                                                                                                                                                                                                                        |
| `__tests__/stryker-config.test.ts`               | Changed       | The two `mutate` tests expect the `SERVER_ONLY` negations, from an import of `SERVER_ONLY`. The plan changes the behaviour that they check. A new test expects `mutator.excludedMutations` to equal `['ArrowFunction']` with `KINSCAPE_MUTATE` unset and set. `load` returns `mutator` in its type. |
| `plans/chores/C1465-mutate-components-server.md` | Changed       | Status and deviations                                                                                                                                                                                                                                                                               |

## Order of work

1. Change the test. Run it, and see it fail on the missing negations and the missing `mutator`.
2. Change `stryker.config.mjs`. Run the test, and see it pass.
3. Run `KINSCAPE_MUTATE='app/components/**' npm run mutate -- --dryRunOnly`.
4. Run `KINSCAPE_MUTATE='server/**' npm run mutate -- --dryRunOnly`.
5. Run the checks of the CI build row.

## Risks

- A dry run can fail for a third cause that the Chore does not name. The build runs both dry runs. If one fails for a new cause, the build writes a "Big:" line, and the PR stays a draft.
- The config now loads `scripts/safety.mts`, and with it `typescript`. Each Stryker start, and each config test, takes longer by the load time of `typescript`.

## Proof

| Acceptance check                                                            | Proven by                                                |
| --------------------------------------------------------------------------- | -------------------------------------------------------- |
| `KINSCAPE_MUTATE='app/components/**' npm run mutate -- --dryRunOnly` passes | Order of work step 3; the output goes in the PR Evidence |
| `KINSCAPE_MUTATE='server/**' npm run mutate -- --dryRunOnly` passes         | Order of work step 4; the output goes in the PR Evidence |
| `npm test` stays at 100% coverage                                           | `npm test`                                               |
| No run tests `ArrowFunction` mutants, in any scope                          | The new test in `__tests__/stryker-config.test.ts`       |

## Out of scope

- The surviving mutants of `app/components/**` and `server/**` (#1469, #1470).
- The nightly mutation run (#1472).

## Deviations

- The test imports `SERVER_ONLY` from `@ks/scripts/safety.mts`. Lint forbids `#ks/` in a `.ts` file.
- A local session ran the two dry runs (steps 3 and 4) with `BROWSERSLIST="node 24"`. The sandbox denies the `package.json` lookup of `browserslist` in a worktree.
- The `app/components/**` dry run passes: 2429 tests.
- Big: the `server/**` dry run fails one test in the sandbox of the local session. `scripts/__tests__/layers-config.test.ts` gets `EPERM` on `.claude/worktrees`. The test passes outside Stryker. A config that skips it makes the dry run pass: 1248 tests. Run `KINSCAPE_MUTATE='server/**' npm run mutate -- --dryRunOnly` in a normal checkout.
