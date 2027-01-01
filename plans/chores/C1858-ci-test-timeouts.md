# Plan: C1858: stop three tests that time out on slow CI runners

- **Spec:** #1858
- **Requirement IDs:** None. The Chore changes only tests, and each test keeps its tag.
- **Status:** approved

## Approach

Give each of the three tests a cost that fits its limit. Change no test logic, assertion, route or map code.

- `app/__tests__/polities-route.test.ts` builds the boundary file twice, not eight times:
  - `const RESPONSE = GET();` at the top of the file.
  - `BODY` reads `RESPONSE.json()`. Its type has `names`, `parents`, `sources`, `types` and `features`.
  - "is built once, with no session" reads `status` and `headers` from `RESPONSE`.
  - "holds the names, parents and types…", "lists the 44 cited sources…" and "dates every feature…" read `BODY`.
  - "holds the features of boundaryFile" compares `BODY.features` with one fresh `boundaryFile(appData(), appCoast())`. That is the second build.
  - The `vi.setConfig({ testTimeout: 30_000 })` line stays.
- `e2e/fixture-ocean-group.spec.ts` and `e2e/fixture-ocean-list.spec.ts` call `test.slow()` in the top `describe`, after `test.use`. A bare `test.slow()` in a `describe` body marks each test of the group slow (`node_modules/playwright/lib/common/index.js`, `_modifier`). One comment line says why: CI draws WebGL in software with three workers.
- `scripts/__tests__/scoping.test.ts` › "reaches Tree data only through server/trees/" takes `30_000` as its timeout, as `scripts/__tests__/layers.test.ts` does. One comment line says why: it reads each repo source file, and a cold runner disk is slow.

The Chore adds no logic, so the test-first rule needs no failing line. The before and after times of D1 are the Evidence.

## Decisions

**D1 · How the CI build proves the checks that name a laptop or the local container** · Decides: Tech lead

"How we'll know it's done" sets two limits on a laptop. It also names `scripts/ci-container.sh e2e` for the two ocean specs. The CI build runs on a GitHub runner with no Docker, and the tests rules tell it to run `npm run e2e:seeded -- <file>`. On the runner, one build of the boundary file takes about 14 s. On a laptop, it takes about 3.4 s.

- **A.** The build runs `polities-route.test.ts` on its runner before and after the change. It gives both file times and the slowest test. The first check passes if the new time is less than half of the old time. The `e2e:seeded` run and the CI e2e shards stand in for `ci-container.sh`. The tech lead checks the 10 s limit on a laptop before approval. Cost: one more run of the file, about two minutes.
- **B.** The build gives only its runner times and the CI job times. The tech lead proves the three checks in a local session. Cost: a local session.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Build the body in a `beforeAll`: the hook has the 10 s default hook timeout, so it fails on CI.
- Keep the built body in the route: the Constraints forbid a change to the route.
- Raise the timeout of `polities-route.test.ts`: it loosens a limit, and each new Boundary version makes the file slower again.

## Files that change

| File                                     | Origin  | New / changed | What                                                                                                              |
| ---------------------------------------- | ------- | ------------- | ----------------------------------------------------------------------------------------------------------------- |
| `app/__tests__/polities-route.test.ts`   | planned | changed       | One `RESPONSE`. `BODY` from `RESPONSE.json()`, with the five fields. The six `GET()` calls in tests read the two. |
| `e2e/fixture-ocean-group.spec.ts`        | planned | changed       | `test.slow()` and one comment line in the top `describe`                                                          |
| `e2e/fixture-ocean-list.spec.ts`         | planned | changed       | `test.slow()` and one comment line in the top `describe`                                                          |
| `scripts/__tests__/scoping.test.ts`      | planned | changed       | `30_000` as the timeout of "reaches Tree data only through server/trees/", and one comment line                   |
| `plans/chores/C1858-ci-test-timeouts.md` | planned | new           | This plan                                                                                                         |

## Order of work

1. Run `npx vitest run app/__tests__/polities-route.test.ts` on `main`'s test. Record the file time and the slowest test (D1 A).
2. Change `polities-route.test.ts`. Run the file again, and record the same times.
3. Change the two ocean specs. Run `npm run e2e:seeded -- e2e/fixture-ocean-group.spec.ts e2e/fixture-ocean-list.spec.ts`.
4. Change `scoping.test.ts`. Run `npx vitest run scripts/__tests__/scoping.test.ts`.
5. Run the checks of the CI build row in `.claude/rules/topics/tests.md`.
6. Put the new CI times of the three tests in the PR text. Read them from the Vitest and e2e job logs of the ready PR.

## Risks

- The one `GET()` runs when Vitest loads the file. If it throws, the whole file fails, not one test. Today's `BODY` line has the same risk.
- The file keeps one copy of the body in memory while it runs. Today each `GET()` makes a new copy, so the memory use goes down.
- `test.slow()` gives each ocean test 90 s. A real hang takes 60 s more to fail.

## Proof

| Acceptance check                                                          | Proven by                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `npm test` passes. The `polities-route.test.ts` file takes half the time. | The full `npm test` run, and the before and after file times (D1)   |
| No test of `polities-route.test.ts` takes more than 10 s on a laptop      | The slowest test on the runner, and the tech lead's laptop run (D1) |
| The two ocean specs pass                                                  | `npm run e2e:seeded` of the two specs, and the CI e2e shards (D1)   |
| The PR text says the new CI run times of the three tests                  | The PR Evidence, from the CI job logs                               |

## Out of scope

The other single failures: `smoke.spec.ts:106`, `sign-out.spec.ts:8`, `date-dock.spec.ts:193` and `fixture-pin-groups.spec.ts:250`.

## Deviations

- `BODY` reads `RESPONSE.json()` with no clone. The first test reads only `status` and `headers`, and a `Response` keeps both after a body read. The file holds no second copy of the body.
- Big: the file time on the runner is 103 s before and 65.5 s after (`npm test -- app/__tests__/polities-route.test.ts`). That is 64% of the old time, so the "less than half" check of D1 A fails. The tech lead decides if the check stands. The slowest test fell from 13.5 s to 5.5 s.
