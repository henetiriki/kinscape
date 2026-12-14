# Plan: B1500: A MapShell search test fails when run alone or shuffled

- **Spec:** #1500
- **Requirement IDs:** [EXP-04](../../docs/requirements.md#exp-04)
- **Status:** approved

## Approach

The test "selects the name on the next focus only, not on each focus" waits too little after its first focus.

- `waitFor` checks only `selectionEnd == 13`. The new value already puts the caret at 13, so the wait ends at once.
- The `requestAnimationFrame(() => input.select())` of the first focus (`useSelectOnFocus`, `MapShell.tsx`) then runs inside the test's later `await requestAnimationFrame`. It sets `selectionStart` to 0.
- Whether the test passes depends on how many frames pass before the wait ends. That changes with test order and load.

Fix: make the first wait also check `selectionStart == 0`. The wait then ends only after the `select()` ran. The test "closes the keyboard after a pick, keeps the name, and selects it on the next focus (D3)" already waits this way.

The component is correct, so it does not change.

## Files that change

| File                                                  | New / changed | What                                                                                                                     |
| ----------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `features/map/components/__tests__/MapShell.test.tsx` | changed       | Test "selects the name on the next focus only, not on each focus": the first `waitFor` also checks `selectionStart` is 0 |
| `plans/bugs/B1500-mapshell-select-wait.md`            | new           | This plan                                                                                                                |
| `scripts/github/ruleset-main.json`                    | changed       | Add the required context `test-shuffle` (GitHub Actions app)                                                             |
| `.github/workflows/ci.yml`                            | changed       | The comment above `test-shuffle` says it is a required check                                                             |

Only a step of one test changes. The assertions after the second focus stay as they are. The last two rows follow the tech lead's instruction in the session (see Deviations).

## Order of work

1. Run the test alone and paste the failing line (`expected +0 to be 3`). It is the test-first evidence.
2. Add `expect(input.selectionStart).toBe(0)` to the first `waitFor`.
3. Run the test alone, then with seed `49272085442` on its file, then the whole file in default order.
4. Prove the test still catches its fault: in a scratch change, make `onFocus` select on each focus. The test must fail. Revert the scratch change.
5. Run the checks of [Commands](../../AGENTS.md#commands) that a test-only change needs: `npm test` (100% coverage), `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run words`.
6. Run the full suite shuffled with seed `49272085442` and two more seeds.

## Risks

- The first `waitFor` could pass too early again if `select()` stops running. Then `waitFor` times out and the test fails. That is the right failure.
- Other shuffle failures can hide behind this one. Step 6 runs three seeds to find them. A new failure gets its own Bug (#1464 is the same class).

## Proof

| Acceptance check                                                             | Proven by                                                            |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The first wait also checks `selectionStart` is 0                             | The changed test                                                     |
| The test passes alone                                                        | Step 3: `npm test -- … -t "selects the name on the next focus only"` |
| The test passes with seed `49272085442` on its file                          | Step 3                                                               |
| The full suite passes shuffled with seed `49272085442`, and in default order | Step 6 and the `test` job                                            |
| `npm test` stays at 100% coverage                                            | Step 5                                                               |
| The test still fails if `onFocus` selects on each focus                      | Step 4                                                               |
| `test-shuffle` is a required check                                           | `ruleset-main.json`; `scripts/check-github.sh` after the apply       |

## Out of scope

- `MapShell.tsx`: the component is correct.
- Other `await requestAnimationFrame` waits in the file. The test "keeps the text that the user types after the next focus" arms no select, so it has no race.
- A change of the seed. It stays the run id ([C1466](../chores/C1466-shuffled-test-job.md) D1).

## Deviations

- Big: the PR also makes `test-shuffle` a required check. The tech lead asked for it in the session, after the plan said "out of scope". It reverses D3 of [C1466](../chores/C1466-shuffled-test-job.md), which chose "not required". A new seed can now expose an older order dependence on a PR that did not add it, and that PR cannot merge until a fix lands. The tech lead runs `scripts/setup-github.sh` (admin token) after the merge, so the PR stays a draft until then.
