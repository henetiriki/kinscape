# Plan: B1558: AddressLookup test of Esc or a press outside fails at random in CI

- **Spec:** #1558
- **Requirement IDs:** [PIN-01](../../docs/requirements.md#pin-01)
- **Status:** draft

## Approach

`useDismiss` (`app/components/overlays/useDismiss.ts`) adds its `pointerdown` listener in a `useEffect`. In `AddressLookup.test.tsx`, `press()` returns when the label of Look up changes. The answer of the lookup renders outside `act`, so React can run the passive effect after that change. A `fireEvent.pointerDown` in that gap finds no listener, and the list stays open.

The fix is in the test only (D3). After its `waitFor`, `press()` runs `await act(async () => {})`. The `act` gives React one more task, and the pending effect runs in it. Each test that calls `press()` then presses with the listener in place. The app does not change: a user cannot press inside that gap.

The plan run did not reproduce the failure. These runs on `main` passed:

- the test alone, with `--repeats=100`;
- the 20 files of `features/people/components/__tests__/`, with `--repeats=100` (466 tests, 212 s).

The evidence is the failure of job `test-shard (2)` of run 50493630280, and the code path above. No test before the fix can fail on demand, so the build pastes the failure line of that CI job as its failing line.

## Decisions

**D1 · Which PR carries the fix** · Decides: Tech lead

PR #1556 (Chore #1554, open) adds `await act(async () => {})` to the one test "closes the list with Esc or a press outside, with no pick", at the same lines. The Bug body says to close the Bug after the merge of #1556, or after many passes of the shard. It does not say whether this Bug builds code.

- **A.** This Bug builds the flush in `press()` on its own branch from `main`. If #1556 merges first, the build deletes the per-test `act` of #1556, because `press()` then flushes. If this Bug merges first, the conflict run of #1556 keeps the `press()` flush. Cost: one small conflict.
- **B.** Set #1554 as the blocker of this Bug. After #1556 merges, the build moves the flush into `press()`. Cost: the Bug waits for an unrelated Chore.
- **C.** Build nothing. Close the Bug after #1556 merges and the shard passes many times. Cost: the third acceptance check holds for one test only, not for each test that calls `press()`.
- **Other:** your own.

Recommended: A, because the fix then covers each test of the file, and it does not wait for a process Chore. B loses only time.

**D2 · How the build proves 100 runs under load** · Decides: Tech lead

The second acceptance check asks for 100 passes in a row of the shard under load. The body does not say how to run them.

- **A.** Run `npm test -- --coverage.enabled=false --repeats=100 features/people/components/__tests__/` once after the fix. Each of the 20 files runs 100 times in parallel workers, so the AddressLookup worker shares the CPU. Paste the output. Cost: about 4 minutes.
- **B.** Run the whole shard 2 with `--repeats=100`. Cost: about 100 s for each run, so about 2.8 hours. One Bash call stops at 25 minutes, so a CI build cannot run it.
- **C.** Add a CI job that repeats the shard. Cost: a workflow change, out of scope for a test Bug.
- **Other:** your own.

Recommended: A, because it is the largest load that one build run can finish. The plan run showed that A passes on `main` too, so A proves no regression, not the fix. The fix rests on the code path in _Approach_.

**D3 · Where the flush goes** · Decides: Tech lead

- **A.** In `press()` of `AddressLookup.test.tsx`, after its `waitFor`. Each test that opens the list with `press()` gets the flush. Cost: one line and one lint comment.
- **B.** Only before the `pointerDown` of the one failing test, as #1556 does. Cost: the same. A later test that presses outside after `press()` has the same gap.
- **C.** `useDismiss` adds its listeners in `useLayoutEffect`, so they exist at commit. Cost: a change to a shared hook with seven callers (`useAddPin`, `Menu`, `Credits`, `DateField`, `SearchBar`, `AddressLookup`, `PlaceField`), and a run of their tests. The third acceptance check asks the test to flush, so C departs from its words.
- **Other:** your own.

Recommended: A, because one helper then holds the flush for the whole file, and the app code stays as it is.

## Files that change

| File                                                          | New / changed | What                                                                                    |
| ------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------- |
| `features/people/components/__tests__/AddressLookup.test.tsx` | changed       | `press()` flushes the effect of `useDismiss` with `await act(async () => {})` (D1, D3). |

## Order of work

1. Change `press()`. Add a comment that names the constraint: `useDismiss` adds its listener in an effect. If ESLint flags the empty `act` (`testing-library/no-unnecessary-act`), add a disable line with that reason.
2. If #1556 has merged, delete its per-test `act` (D1).
3. Run the file once. Then run the D2 command once.
4. Run the checks of the CI build row in `.claude/rules/topics/tests.md`.

## Risks

- **The cause is not proven.** The plan run did not reproduce the failure. If the cause is another gap, the flush does not close it. Reduce: the CI test jobs run the file on each push. A new failure reopens the Bug with its log.
- **The empty `act` flushes only the effects that React has scheduled.** An answer that arrives after `press()` returns is out of reach. `press()` waits for the label, so the answer has arrived.

## Proof

| Acceptance check                                                                 | Proven by                                                                                        |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Press outside before the effect runs: the list closes, or the test waits         | `press()` flushes the effect before it returns (code path, _Approach_)                           |
| 100 runs in a row under load                                                     | The D2 command after the fix, output in the PR Evidence                                          |
| Each test that opens a `useDismiss` UI after an async wait flushes first         | Only `AddressLookup.test.tsx` opens after an async wait. Its one press outside follows `press()` |
| Must not break: PIN-01, the lookup lists rows and the user picks one             | The existing tests of `AddressLookup.test.tsx` that list and pick rows                           |
| Must not break: the other tests of `AddressLookup.test.tsx` that share `press()` | The whole file passes                                                                            |

## Out of scope

- A change to `useDismiss` or `AddressLookup.tsx` (D3).
- The tests of `Menu`, `Credits`, `PlaceMarker`, `SearchBar` and `PlaceField`. They open the UI with a synchronous `fireEvent`, so the effect has run.
