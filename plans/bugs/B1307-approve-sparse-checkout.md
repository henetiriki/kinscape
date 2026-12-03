# Plan: B1307: The Approve job cannot load hand-back.mts, because its sparse checkout has no lib/design

- **Spec:** #1307
- **Requirement IDs:** None (CI tooling)
- **Status:** approved

## Approach

The `approve` job of `claude-build.yml` checks out only `scripts` and `.nvmrc` from `main`. Since C.1303 (#1303), `scripts/hand-back.mts` imports `lib/design/system.mts`. The checkout has no such file, so the job stops with `ERR_MODULE_NOT_FOUND`. Add `lib/design` to the sparse list of the job. The five files that `system.mts` reaches (`bundle`, `css`, `dtcg`, `roles`, `contrast`) all sit in `lib/design/`, so no other path is needed. Add one test that follows the imports of each script that a sparse checkout runs. The test fails when a script imports a file that the checkout lacks. It would have failed on the commit that broke the job.

## Decisions

**D1 · Where the fix goes** · Decides: Tech lead

The `approve` job needs two exports of `lib/design/system.mts`, through `hand-back.mts`. Where does the fix go?

- **A.** Add `lib/design` to the sparse list of the `approve` job. The change is one line. The checkout holds the text files of `lib/design/`, about 60.
- ~~**B.** Move `DESIGN_FILES` and `fontFiles` to a new module in `scripts/`. The checkout stays small. `lib/design/system.mts` then imports from `scripts/`, or keeps a copy. A new module and its tests are needed.~~
- **Other:** your own.

Recommended: A, because it is the smallest change, and the test of this plan guards the next import. B costs a new module and a second place for one list. B keeps the checkout smaller.

**Answer: A** (@henetiriki)

**D2 · What the test covers** · Decides: Tech lead

Which sparse checkouts does the new test cover?

- **A.** Each one in `.github/workflows/` and `.github/actions/`. If it finds a second broken job, the build adds that job's path to its list in the same commit.
- ~~**B.** The `approve` job only. A later broken import in another job goes unseen until a run fails.~~
- **Other:** your own.

Recommended: A, because each sparse job has the same comment, "Node's own modules only", and no test holds it. A may add a line to another job.

**Answer: A** (@henetiriki)

## Alternatives considered

- A full checkout of `main` in the `approve` job. It fetches the whole repo for one script. The sparse list names only what the script needs.
- A copy of `DESIGN_FILES` in `hand-back.mts`. It gives two places for one list.

## Files that change

No existing test changes behaviour.

| File                                          | New / changed | What                                                                                                                                                |
| --------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/claude-build.yml`          | changed       | Add `lib/design` to the `sparse-checkout` of `approve`. Change the comment on line 73: the script reads `lib/design` too. This is a hand-back path. |
| `scripts/__tests__/sparse-imports.test.ts`    | new           | Follow the imports of each script that a sparse checkout runs. Fail on a file outside the checkout, or on a non-`node:` package.                    |
| `docs/architecture.md`                        | changed       | Add `sparse-imports` to the list of fitness tests under Enforcement.                                                                                |
| `plans/bugs/B1307-approve-sparse-checkout.md` | new           | This plan.                                                                                                                                          |

How the test works:

- It reads each `.github/workflows/*.yml` and each `.github/actions/*/action.yml`.
- In each job or action, it takes a step with `actions/checkout` and a `sparse-checkout` list. It also takes the `path:` of that step, if any.
- It takes each `node <file>.mts` command of the same job or action. It removes the `path:` prefix.
- It reads the file and each value import (Node erases `import type` at run time, so it does not count). `#ks/` paths resolve from the repo root.
- Each file reached must sit under a sparse path or be a root file. A bare package name fails the test, because these jobs run no `npm ci`.
- A helper takes the file reader as an argument. The helper's own test gives it a small tree with a missing file, so the check can fail.

## Order of work

The tech lead builds this in a local session: `claude-build.yml` is a hand-back path.

1. Write `sparse-imports.test.ts`. Run it on `origin/main`. It fails for the `approve` job, on `lib/design/system.mts`, not on an import error. Keep that line as Evidence.
2. Add `lib/design` to the `approve` list and fix its comment. The test passes.
3. If the test names another job, add that path to its list (D2, option A).
4. Add the line to `docs/architecture.md`.
5. Run `npm test`, `npm run lint`, `npm run lint:knip`, `npm run typecheck`, `npm run format:check` and `npm run words`.
6. After the merge, the tech lead approves plan PR #1306 again. The `Approve` job must pass.

## Risks

- **A job that reads a file at run time.** The test follows imports, not `readFileSync`. `approve` imports `isHandBack`, `LABEL` and `tablePaths` from `hand-back.mts`, and the file read of `app/layout.tsx` runs only in `run()`, which the job does not call. Likelihood: low. Cost if it happens: a failed run, as now, and a new Bug.
- **An import form that the test misses.** The test does not follow a dynamic `import()`. No sparse script uses one. Likelihood: low.
- **The widened checkout.** It reads `main` only, never the PR head. The permission stays `contents: read`. No security change.

## Proof

| Acceptance check                                             | Proven by                                                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 1. Each import of `agent-approve.mts` is under a sparse path | `sparse-imports.test.ts`, case for the `approve` job                                                                          |
| 2. A checkout of the sparse paths loads the script           | Local run: copy the sparse paths to a temp folder, then `node --input-type=module -e "import('./scripts/agent-approve.mts')"` |
| 3. `npm test`, `npm run typecheck` and `npm run lint` pass   | The checks of step 5                                                                                                          |
| 4. Approving #1306 again records the approval                | The `Approve` run of #1306 after the merge                                                                                    |
| Must not break: #1303 labels a design input                  | `scripts/__tests__/hand-back.test.ts`, unchanged                                                                              |
| Must not break: `approve` fetches `main`, never the PR head  | The diff keeps `ref: main` and `contents: read`                                                                               |
| Must not break: pins and permissions                         | The diff changes no `uses:` line and no `permissions:` line                                                                   |

## Out of scope

- Moving code out of `lib/design` (D1, option B).
- A change to `scripts/hand-back.mts`.
- Any other cause of a failed approval.

## Deviations

- `docs/architecture.md` names the test as `sparse-imports` (checkouts), with no longer text, and `later-tags` loses "with": the file was at its 600-word budget.
- Order step 1 did not happen: the session cannot run `npm test`, so it did not see the test fail on the old workflow. The `test` job of CI runs the test.
- Order step 2 ("the test passes") and Proof row 2 (the local load check) did not happen, for the same reason. The test follows the same imports as the load check does.
- The test also reads a `node` command that has flags, such as `node --no-warnings scripts/x.mts`. The tech lead chose this for the unlikely-case finding of the review.
