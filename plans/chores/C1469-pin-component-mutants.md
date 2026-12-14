# Plan: C1469: Pin the surviving mutants of app/components with tests

- **Spec:** #1469
- **Requirement IDs:** None: test tooling
- **Status:** approved

## Approach

Add tests that kill the surviving mutants of `app/components/**`. Change no source file and no existing assertion. A new assertion can go in an existing test file, or in a new `it` of that file.

The work has three phases:

1. **List.** Run `KINSCAPE_MUTATE='app/components/**' npm run mutate -- --reporters json,clear-text --disableBail` on `main`. Record its score and its survivors. This score is the bar of the rerun (D1).
2. **Kill.** For each file with a survivor, add tests in the file's `__tests__/` test. After each file, run Stryker on that file only (`npm run mutate -- --mutate <file> --reporters clear-text --disableBail`). See each survivor killed, or write its reason in the plan.
3. **Rerun.** Run the command of phase 1 again. Its score must be higher than the score of phase 1.

The session that builds is a local session (D2). A plan run on a CI runner measured these times on `main`:

- `app/components/overlays/Sheet.tsx`: 14 mutants, 1 minute.
- `app/components/forms/TextField.tsx` and `app/components/layout/MapLayout.tsx` together: 122 mutants. The run did not end in 15 minutes. Many route tests render `MapLayout`, so each mutant runs them.
- A dry run of all of `app/components/**`: 1,242 mutants in 64 files, 2 minutes.

**The known survivors of `Sheet.tsx`.** The plan run found 9 survivors:

- 7 in `headKind` and its call: the `tabs` branch, the `subtitle` branch, the three strings and the `{ subtitle, tabs }` argument. Each one changes `data-head`, which `Sheet.module.css` reads. Kill them with one assertion of `data-head` for each head: `title`, `subtitle` and `tabs`.
- 1 in `subtitle && <Text>`: `||` renders an empty `Text` when no subtitle exists. Kill it with an assertion that a title-only head holds only the `h2`.

**How a test kills a mutant.** Assert the attribute, text, role or call that the mutant changes. Prefer an assertion on what the user or the CSS reads: an ARIA attribute, a `data-*` attribute, the text or a callback argument. Do not assert a CSS module class name. `vitest.config.mts` sets `classNameStrategy: 'non-scoped'`, so a class name is a stable string, but a class test pins the markup, not the behaviour.

**Equivalent mutants.** Write one line for each kind of equivalent mutant under **Equivalent mutants** below. Give the kind, the files and the count. These kinds are likely:

- The `StringLiteral` mutants of `app/components/auth/signInHeroPaths.ts`. Each string is SVG path data. A changed path draws a different shape, and only a visual test can see it. The Chore lets them stay.
- A default value that equals the value the caller always passes.
- A guard that a later line repeats, so both branches give the same output.

**React 18.** Each new test renders with the React 19 of the app. `lib/design/__tests__/react-18.test.tsx` renders each shared control on React 18. The Chore changes no source file, so that test keeps its input. Run it once after phase 2.

## Decisions

**D1 · The bar of the rerun score** · Decides: Tech lead

The Chore asks for a rerun score "higher than 85.7%", from a run over 1,091 mutants with 156 survivors. A dry run on `main` instruments 1,242 mutants in `app/components/**`, with the same config. A score over 1,242 mutants does not compare with a score over 1,091.

- **A.** The bar is the score of the phase 1 run on `main`. The acceptance check reads "higher than the score of the same command on `main` before the change". The build rewords the Chore. The PR Evidence gives both scores.
- **B.** Keep 85.7% as the bar. A rerun can pass it while new survivors stay, or fail it after the build kills each survivor of 1,091.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Who builds the Chore** · Decides: Tech lead

The Chore needs two runs of all of `app/components/**`, and one Stryker run for each changed file. The Claude Code step of a CI build stops at 45 minutes (`claude-run.yml`). In a CI plan run, 122 mutants of two files did not end in 15 minutes. A full run of 1,242 mutants takes more than 45 minutes.

- **A.** The tech lead builds the whole Chore in a local session (`build-local`), with no time limit. The CI build does not run. The tech lead stops it or does not start it.
- **B.** Split the Chore into one Chore for each role folder of `app/components/` (7 Chores). Each CI build runs Stryker on its folder only. The `layout` and `overlays` folders can still pass 45 minutes, because route tests render them. Seven plans and seven PRs.
- **C.** The CI build kills the survivors of the six files that the Chore names, with a Stryker run for each file. The tech lead runs phases 1 and 3 and the other files in a local session. The `MapLayout.tsx` run alone can pass 45 minutes.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The size of the PR** · Decides: Tech lead

The Chore names 156 survivors. Three test lines for each survivor give about 470 lines, and the plan adds more. The diff can pass the 660-line cap of `scripts/pr-checks.mts`.

- **A.** Accept the size. The PR gets the `size: accepted` label.
- **B.** Split the Chore, as D2 B does.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                                                                                                                                                                                                                                                                                                                                                                                                                                | New / changed | What                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------- |
| `app/components/overlays/__tests__/Sheet.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                  | Changed       | Assert `data-head` for each head, and the title-only head                             |
| `app/components/actions/__tests__/Button.test.tsx`, `app/components/actions/__tests__/Parts.test.tsx`, `app/components/actions/__tests__/Tabs.test.tsx`, `app/components/actions/__tests__/TextLink.test.tsx`, `app/components/actions/__tests__/Toggles.test.tsx`                                                                                                                                                                                  | Changed       | Tests                                                                                 |
| `app/components/auth/__tests__/SignInForm.test.tsx`, `app/components/auth/__tests__/SignInHero.test.tsx`                                                                                                                                                                                                                                                                                                                                            | Changed       | Tests                                                                                 |
| `app/components/feedback/__tests__/Alert.test.tsx`, `app/components/feedback/__tests__/NoticeCard.test.tsx`, `app/components/feedback/__tests__/ProgressBar.test.tsx`, `app/components/feedback/__tests__/Toast.test.tsx`                                                                                                                                                                                                                           | Changed       | Tests                                                                                 |
| `app/components/forms/__tests__/CheckboxField.test.tsx`, `app/components/forms/__tests__/TextField.test.tsx`, `app/components/forms/__tests__/TokenField.test.tsx`                                                                                                                                                                                                                                                                                  | Changed       | Tests                                                                                 |
| `app/components/foundation/__tests__/Icon.test.tsx`, `app/components/layout/__tests__/MapLayout.test.tsx`                                                                                                                                                                                                                                                                                                                                           | Changed       | Tests                                                                                 |
| `app/components/overlays/__tests__/ChainRows.test.tsx`, `app/components/overlays/__tests__/Dialog.test.tsx`, `app/components/overlays/__tests__/Menu.test.tsx`, `app/components/overlays/__tests__/Modal.test.tsx`, `app/components/overlays/__tests__/PinPopup.test.tsx`, `app/components/overlays/__tests__/Popup.test.tsx`, `app/components/overlays/__tests__/SearchResults.test.tsx`, `app/components/overlays/__tests__/useListKeys.test.tsx` | Changed       | Tests                                                                                 |
| `app/components/foundation/__tests__/usePhone.test.tsx`, `__tests__/mock-media.ts`                                                                                                                                                                                                                                                                                                                                                                  | New           | A test of `usePhone`, and the `matchMedia` fake that it shares with `Dialog.test.tsx` |
| `__tests__/dom-stand-ins.ts`                                                                                                                                                                                                                                                                                                                                                                                                                        | Changed       | `stubMedia`, shared with the fake                                                     |
| `plans/chores/C1469-pin-component-mutants.md`                                                                                                                                                                                                                                                                                                                                                                                                       | Changed       | Status, the equivalent mutants, the two scores and deviations                         |

## Order of work

1. Run the phase 1 command on `main`. Paste the score table in the PR Evidence. Keep `reports/mutation/mutation.json` out of the commit: `.gitignore` ignores `/reports/mutation/`.
2. For each file with a survivor, start with the six files that the Chore names:
   1. Add the tests. Run the test file, and see it pass.
   2. Run Stryker on the file. Paste its survivor count in the PR Evidence.
   3. Write each survivor that stays under **Equivalent mutants**, with its reason.
3. Run `npm test`, and see 100% coverage.
4. Run the phase 1 command again. Paste the score table in the PR Evidence.
5. Run the checks of the `build-local` row of `.claude/rules/topics/tests.md`.

## Equivalent mutants

The score of `KINSCAPE_MUTATE='app/components/**' npm run mutate` over 1,242 mutants:

| Run                       | Score  | Killed | Timeout | Survived | Errors |
| ------------------------- | ------ | ------ | ------- | -------- | ------ |
| Phase 1, before the tests | 85.82% | 949    | 7       | 158      | 9      |
| Phase 3, after the tests  | 98.83% | 1,063  | 37      | 13       | 10     |

13 survivors stay after the tests. Each kind below has its count, its files and its reason.

- **A start value that a later write or a reader makes the same** (2):
  - `SignInForm.tsx:23`: `{}` for `{ email: false, password: false }`. Each reader tests truthiness.
  - `Tabs.tsx:28`: a `useRef` array. The ref callbacks overwrite it on mount.
- **A default that the output does not show** (3):
  - `Button.tsx:65`: `variant = ''` takes the secondary branch, as `'secondary'` does.
  - `NoticeCard.tsx:19`: `''` for `'secondary'`, for the same reason.
  - `TextLink.tsx:18`: `'type'` leaves the anchor-only list. The `type='button'` after the spread overrides it.
- **A branch that the other branch repeats** (4):
  - `NoticeCard.tsx:21`: `href === undefined` as `false` still renders a `<button>`.
  - `TextField.tsx:24`: the `!shortcut` guard. The handler also returns on `event.key`.
  - `TextField.tsx:38`: `input.current?.focus()`. The input always renders.
  - `Popup.tsx:128`: `onCopied?.(true)`. The code catches the thrown `TypeError`, and nothing shows.
- **A value that the platform makes the same** (1):
  - `SignInForm.tsx:27`: `.trim()`. A `type='email'` input strips edge spaces from its value.
- **A counter or guard whose change gives the same output** (3):
  - `Modal.tsx:48`: `count - 1`. The counter only has to change to run the effect again.
  - `useListKeys.ts:34`: `true` and `count >= 0`. With no rows, `active` is `-1` for `NaN` too.

`SignInHero.test.tsx` kills the 16 survivors of `signInHeroPaths.ts`.

## Risks

- A Stryker run in a sandbox can fail on a path. In #1465, a local session set `BROWSERSLIST="node 24"`, and ran the `server/**` dry run outside the sandbox. Do the same here, and write a deviation line.
- A new test can depend on the test order. CI runs the unit tests in shuffled order (#1466). Give each new test its own render.
- An assertion on a class name pins the markup. The approach asks for an assertion on what a user or the CSS reads.

## Proof

| Acceptance check                                              | Proven by                                                         |
| ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Each listed survivor is killed, or the plan gives a reason    | The Stryker run of each file (step 2), and **Equivalent mutants** |
| The rerun score of `app/components/**` is higher than the bar | The score tables of steps 1 and 4, in the PR Evidence (D1)        |
| `npm test` stays at 100% coverage                             | `npm test` (step 3)                                               |
| No source file changes                                        | The PR diff holds only test files and this plan                   |
| `react-18.test.tsx` passes                                    | `npm test` (step 3)                                               |

## Out of scope

- The survivors of `server/**` (#1470).
- The nightly mutation run (#1472).
- The `ArrowFunction` mutants: `stryker.config.mjs` excludes them in every scope (#1465).

## Deviations

- Stryker ran in a worktree with `BROWSERSLIST="node 24"`, as the Risks say.
- Stryker ran once over the 29 files, not once for each file. A PR comment gives the counts of each file.
- The table lists two new files: `usePhone.test.tsx` and `mock-media.ts`.
- A test asserts a class name of a style module where only that can kill the mutant. The mutants empty a `className` template. The class names are stable (`classNameStrategy: 'non-scoped'`). These files have such a test:
  - `TextLink.test.tsx`
  - `Alert.test.tsx`
  - `Toast.test.tsx`
  - `NoticeCard.test.tsx`
  - `TextField.test.tsx`
  - `TokenField.test.tsx`
  - `Menu.test.tsx`
- `Icon.test.tsx` holds a copy of the `MARKS` path strings. A value that it derives from `MARKS` passes with a mutated `MARKS`.
- The diff passes the 660-line cap of `scripts/pr-checks.mts`. D3 accepts the size.
