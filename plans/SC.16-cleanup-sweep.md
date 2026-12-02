# Plan: SC.16: Cleanup sweep after the scale work

- **Spec:** #1210
- **Requirement IDs:** none. The Spec changes tooling, tests and docs only.
- **Status:** approved

## Approach

The build removes each item of the Spec's Behaviour, and changes no check rule. The size check keeps one message helper: `offTokenProblems(sizes)` in `lib/design/sizes.mts` names each size that is not a token and not a local value, by file and line. The repo test of `sizes.test.ts` expects it to be empty. `verdictFor` takes no list, so a 200% problem fails. The e2e specs take the phone width from `breakpointPx['phone-width']` (639.98). The desktop spec rounds it up to 640, because a viewport width is a whole pixel. `scripts/sizes.mts` then reads no token file, so it leaves `tokens.md` › Direct readers. The design system steps run last.

## Decisions

The tech lead answered D1 to D12 on the Spec. The plan makes no other choice for the tech lead.

## Alternatives considered

- Put the off-token message in the test only. Rejected: `offTokenProblems` keeps the message in one tested place, as `listProblems` did.
- Keep the `explicit` scale tests as the carrier of the duration and rem cases. Rejected: D9 of #1262 removes the mode. A `grid` group in `ms` carries the duration case.

## Files that change

L is `lib/design/`.

| File                                                           | New / changed       | What                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L`off-token-sizes.json`, L`large-text.json`, `design/types.ts` | Deleted             | `git rm -f` (D3, D8).                                                                                                                                                                                                                                                                                           |
| L`sizes.mts`                                                   | Changed             | `listOf`, `listProblems`, `groups`, `keyFor` and `compare` go. New `offTokenProblems(sizes)`: one line `<file>:<line>: <property>: <value> is off the tokens: use a token (a spacing value takes one) or make it a local value with /* local: <reason> */`.                                                     |
| `scripts/sizes.mts`                                            | Changed             | `LIST`, the token read and the list write go. It prints each local value.                                                                                                                                                                                                                                       |
| L`large-text.mts`                                              | Changed             | `verdictFor(screen, width, problems)`: a problem fails. `has` and `listProblems` go.                                                                                                                                                                                                                            |
| L`local.mts`                                                   | Changed             | `OWN` and the `own:` branch of `commentProblems` go (D4).                                                                                                                                                                                                                                                       |
| L`literals.mts`                                                | Changed             | The `:60` comment loses the `own:` clause.                                                                                                                                                                                                                                                                      |
| L`scales.mts`                                                  | Changed             | The `explicit` case and the `down` check go.                                                                                                                                                                                                                                                                    |
| L`types.ts`                                                    | Changed             | `SizeEntry`, `LargeTextEntry` and the `explicit` member of `ScaleSettings` go. `Tree` comes in.                                                                                                                                                                                                                 |
| L`bundle.mts`, L`style-dictionary.mts`                         | Changed             | Import `Tree` from `#ks/lib/design/types.ts`.                                                                                                                                                                                                                                                                   |
| `e2e/large-text.spec.ts`                                       | Changed             | The list read goes. The `:13` comment loses "except the entries of the list".                                                                                                                                                                                                                                   |
| `e2e/gallery-looks.spec.ts`                                    | Changed             | `UNDER_44`, `UNDER_44_KEYS`, `failed` and the `:365-366` check go. Each miss fails.                                                                                                                                                                                                                             |
| `e2e/map-desktop.spec.ts`                                      | Changed             | The first width of `WIDTHS` is `Math.ceil(breakpointPx['phone-width'])` (D6).                                                                                                                                                                                                                                   |
| `e2e/pins.spec.ts`                                             | Changed             | `:99`: a phone is `width <= breakpointPx['phone-width']` (D6).                                                                                                                                                                                                                                                  |
| `app/components/foundation/usePhone.ts`                        | Changed             | The `:7` comment names `breakpoint.phone-width` and `breakpoint.phone-height`.                                                                                                                                                                                                                                  |
| `app/components/forms/TextField.module.css`                    | Changed             | `:166-169` goes.                                                                                                                                                                                                                                                                                                |
| `features/map/components/Credits.module.css`, `Credits.tsx`    | Changed             | A `.button` rule composes `hitAreaFill`. Both buttons take it. The `::before` block at `:38-49` goes.                                                                                                                                                                                                           |
| `design/topics/tokens.md`                                      | Changed             | Scales: `:24` adds `line-heading`, and `:30` goes. Units: the `*Px` rule, and `:57` says that each failure fails and names `DESKTOP_ONLY` (D7). `:91`, `:117` and `:135` go.                                                                                                                                    |
| `design/DESIGN.md`                                             | Changed             | `:104`: CI fails on each 200% failure.                                                                                                                                                                                                                                                                          |
| `docs/glossary.md`                                             | Changed             | `:65-66` lose "Planned (#1188)."                                                                                                                                                                                                                                                                                |
| `.github/workflows/ci.yml`                                     | Changed (hand-back) | The `:217` comment says that the job also runs the 200% check. The tech lead makes this edit.                                                                                                                                                                                                                   |
| `lib/design/__tests__/sizes.test.ts`                           | Changed             | `:483-487`, `:518-522`, the `listOf` line of `:532`, `describe('the list')`, the list read, "keeps the list sorted" and `:770-789` go. `:535-539` takes `// local: shape`. The repo test "has no off-token size" runs `offTokenProblems`. New cases name the file and line, and pass a token and a local value. |
| `scripts/__tests__/sizes.test.ts`                              | Changed             | The list-write tests `:40-45` and `:73-76` go. The print test calls `run` and drops its `toBe(0)`.                                                                                                                                                                                                              |
| `lib/design/__tests__/large-text.test.ts`                      | Changed             | The list read and the `listProblems` cases go. The `verdictFor` cases take 3 arguments: a problem fails and names the screen and width, and no problem passes.                                                                                                                                                  |
| `lib/design/__tests__/local.test.ts`                           | Changed             | `:62-69` goes.                                                                                                                                                                                                                                                                                                  |
| `lib/design/__tests__/scales.test.ts`                          | Changed             | `:131-135`, `:288-293` and `:401-412` go. `:259-269` uses a `grid` group in `ms`.                                                                                                                                                                                                                               |
| `lib/design/__tests__/heights.test.ts`                         | Changed             | `:35-42` goes (D5).                                                                                                                                                                                                                                                                                             |
| `lib/design/__tests__/design.test.ts`                          | Changed             | The tests at `:102`, `:221` and `:416`, `BEFORE` and its test (`:318-349`), and `literals` with its test (`:710-731`) go (D5).                                                                                                                                                                                  |
| `features/map/components/__tests__/Credits.test.tsx`           | Changed             | The `.button` rule composes `hitAreaFill`.                                                                                                                                                                                                                                                                      |

## Order of work

1. Test first ([test-first rule](BUILD.md#test-first)). First, make `offTokenProblems` call `listProblems` with the full list. Its new cases then fail on their assertion. Do the same for the 3-argument `verdictFor` cases.
2. Change `lib/design/`, `scripts/sizes.mts` and the types. Move `Tree`, then run `git rm -f design/types.ts`.
3. Change the e2e specs, `usePhone.ts`, `TextField` and `Credits`.
4. Change the docs. Run `npm run words` once.
5. Run the checks of AGENTS.md › Commands. Run `npm run e2e -- e2e/gallery-looks.spec.ts e2e/map-desktop.spec.ts`. Run `npm run design:check` for the 200% run.
6. Do the design system steps of [Changing the design system](../design/CANVAS.md#changing-the-design-system). `DESIGN.md`, `TextField` and `Credits` are inputs. No board shows the change.
   1. Step 2: the CI build runs `npm run design-system` and commits the result.
   2. Steps 3 to 5: the tech lead runs them in a local Claude Code session with a signed-in account (D12). The CI agent asks in the PR and keeps the PR a draft.
   3. Step 6: push the branch. If the `design` or `gallery` job fails on a snapshot or a card image, run the workflow Design: Render snapshots on it.
   4. Step 7 does not run.
7. The tech lead makes the `ci.yml` row in a local session ([hand-back rule](README.md#hand-back)).

## Risks

- **The phone width.** The token is 639.98, and a viewport width is a whole pixel. `Math.ceil` keeps 640 as the first desktop width. The `<=` in `pins.spec.ts` keeps the split of today.
- **The Credits hit area.** `hitAreaFill` gives the same box as the local copy: no padding, so `border-box` changes nothing. The hit-area test of `map-desktop.spec.ts` and `gallery-looks.spec.ts` prove it.
- **The TextField rule.** Only `SignInForm` takes `size='l'`, for email and password. No date field takes it, so `.date .input` never loses to the removed rule.
- **Coverage.** The `explicit` tests held the only `ms` case of `withSteps`. The `grid` test in `ms` keeps 100%.
- **A failure that the lists hid.** Both lists are `[]` on `main`, and `UNDER_44` is `{}`. So no check starts to fail on the code of `main`.

## Proof

| Acceptance check                                        | Proven by                                                                               |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| An off-scale `.module.css` size fails `sizes.test.ts`   | The new `offTokenProblems` cases; the repo test runs it                                 |
| A 200% cut-off fails and names the screen and width     | `large-text.test.ts` `verdictFor` cases; `large-text.spec.ts` passes no list            |
| A control under 44px with no hit area fails             | `gallery-looks.spec.ts` with no list; the passing run in the Evidence                   |
| `git grep` finds none of the removed names              | `git grep` output in the Evidence                                                       |
| `design/types.ts` is gone; no `OWN` or `own:` check     | `git ls-files design/types.ts` and `git grep -n OWN lib/design/` output in the Evidence |
| `git grep -n 640` hits only the dialog and the drawing  | `git grep` output in the Evidence                                                       |
| The design system steps 2 to 6 are done                 | The step-2 commit; the tech lead's comment for steps 3 to 5; the CI run of step 6       |
| `ds/kinscape/` matches `.design-system/project/`        | The sha256 compare in step 5                                                            |
| `tokens.md` lists `line-heading`, `*Px`, `DESKTOP_ONLY` | Review of the diff                                                                      |
| Each check passes                                       | The output of AGENTS.md › Commands in the Evidence                                      |

## Out of scope

- SC.16.1 (#1276): the 4 check refactors and the board closure check.
- The items under "Checked and kept" and "Already removed" in the Spec.

## Deviations

<!-- Add these during the build. One line each: what changed, why, the commit. -->

- `scripts/sizes.mts`: `run` returns `void`, because it no longer returns an exit code. Its print test drops `toBe(0)`.
- The Files table names each test by its full path, so `scripts/pr-checks.mts` finds it.
