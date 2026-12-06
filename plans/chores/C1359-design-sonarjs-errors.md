# Plan: C1359: Fix the sonarjs errors in the design system files and delete eslint-suppressions.json

- **Spec:** #1359
- **Requirement IDs:** None. This Chore changes lint tooling only.
- **Status:** approved

## Approach

`eslint-suppressions.json` on `main` holds 16 errors in the 9 files of the Chore. Each fix keeps the output of the code. A component renders the same markup, and `lib/design/cards.mts` writes the same README and preview text. No test changes.

| File                                            | Errors                                                                               | Fix                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/design/cards.mts`                          | `cognitive-complexity` 1, `no-nested-conditional` 4, `no-nested-template-literals` 2 | `checkPreview`: one small function per rule that returns its problem text or `undefined`. A list of these functions gives the first problem. Move each inner template into a `const`. `npm run lint` names the lines                                                                                             |
| `app/components/actions/TextLink.tsx`           | `no-nested-conditional` 1                                                            | A function body with an early `return` for the disabled span and the button                                                                                                                                                                                                                                      |
| `app/components/overlays/Popup.tsx`             | `no-nested-template-literals` 1                                                      | `chainText`: move `` ` (${detail})` `` into a `const`                                                                                                                                                                                                                                                            |
| `app/components/overlays/Sheet.tsx`             | `no-nested-conditional` 1                                                            | `data-head`: a `const` that an `if` or a small helper sets                                                                                                                                                                                                                                                       |
| `features/map/components/DateField.tsx`         | `no-nested-conditional` 1                                                            | `mark`: a small helper that returns `'error'`, `'warning'` or `undefined`                                                                                                                                                                                                                                        |
| `features/map/components/SourcesDialog.tsx`     | `no-nested-template-literals` 1                                                      | Move `` `. ${source.processing}` `` into a `const`                                                                                                                                                                                                                                                               |
| `features/people/components/FuzzyDateField.tsx` | `no-nested-conditional` 1                                                            | The message slot: a small component with an early `return` for the error and for the reading                                                                                                                                                                                                                     |
| `features/people/components/PersonField.tsx`    | `no-nested-conditional` 1                                                            | `move`: an `if` for the open list. Else, the start row comes from `step`                                                                                                                                                                                                                                         |
| `.claude/skills/refine/scripts/form-link.mjs`   | `no-os-command-from-path` 1, `super-linear-regex` 1                                  | `git` call: an `eslint-disable-next-line` with its reason. Each machine keeps `git` in a different folder. This follows the Constraint and the answer to D2 of `plans/chores/C1353-fix-sonarjs-errors.md`. Regex: remove a `.git` end in its own step, then match `github\.com[:/](.+)$` with no lazy quantifier |

Then delete `eslint-suppressions.json` and line 432 of `eslint.config.mjs`. ESLint reads the file only if it exists, so `npm run lint` needs no flag.

The Suppressions check of `scripts/pr-checks.mts` stays. `readBook` reads a missing base file as an empty book. A PR that adds the file again with an entry then fails `raised`. The `UNCOUNTED` entry stays for the same case.

The 7 components are in `CONTROLS`, so `design/canvas/project/ds/kinscape/components/bundle.js` changes. Steps 2 to 6 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system) apply. No board shows the change, so step 7 does not apply.

## Alternatives considered

- A `no-os-command-from-path` fix through a helper that takes the command name. The rule does not follow a parameter, so the exception becomes invisible.
- An absolute path to `git`. A machine with `git` in another folder fails.

## Files that change

| File                                                                                                                                                                                                                                                                                                 | New / changed | What                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------ |
| `lib/design/cards.mts`                                                                                                                                                                                                                                                                               | changed       | The fixes of the Approach table, with the same text out      |
| `app/components/actions/TextLink.tsx`, `app/components/overlays/Popup.tsx`, `app/components/overlays/Sheet.tsx`, `features/map/components/DateField.tsx`, `features/map/components/SourcesDialog.tsx`, `features/people/components/FuzzyDateField.tsx`, `features/people/components/PersonField.tsx` | changed       | The fixes of the Approach table, with the same markup        |
| `.claude/skills/refine/scripts/form-link.mjs`                                                                                                                                                                                                                                                        | changed       | Hand-back path. The `eslint-disable` line and the regex step |
| `eslint-suppressions.json`                                                                                                                                                                                                                                                                           | deleted       | `git rm -f`                                                  |
| `eslint.config.mjs`                                                                                                                                                                                                                                                                                  | changed       | Delete the comment that names #1359                          |
| `design/canvas/project/ds/kinscape/**`, `design/canvas/project/canvas.json`, `design/canvas/VERSION`                                                                                                                                                                                                 | changed       | Steps 4 and 5 of the design system steps                     |

## Order of work

The CI build does steps 1 to 3. The `form-link.mjs` row is a hand-back path, so the PR gets `hand-back`. A local session that the tech lead starts does steps 4 to 9 ([design-system rule](../../.claude/rules/topics/scope.md#design-system)).

1. CI build: fix one of the 8 design system input files. Run `npm run lint -- --prune-suppressions`. Commit the file and `eslint-suppressions.json` together.
2. CI build: do step 1 for each other file. The suppressions file then holds only the `form-link.mjs` entries.
3. CI build: run the checks of the [tests rule](../../.claude/rules/topics/tests.md#checks-per-run). Push. Leave the PR a draft.
4. Local session: fix `form-link.mjs`. Run `npm run lint -- --prune-suppressions`.
5. Local session: delete `eslint-suppressions.json` and the comment in `eslint.config.mjs`. Run `npm run lint`.
6. Local session: run `npm run design-system` (step 2).
7. Local session: run `/publish-design-system` (step 3), "Updating the install" (step 4) and "Refreshing the canvas copy" (step 5). Step 5.4 prints "No snapshot changed".
8. Local session: push the branch (step 6). If the `design` or `gallery` job fails on a snapshot or a card image, run the workflow Design: Render snapshots.
9. Local session: compare the sha256 of each file under `design/canvas/project/ds/kinscape/` with `.design-system/project/`.

## Deviations

- The `super-linear-regex` error was the `id:` scan of the form file, not the `github` regex. The fix is `/^[ \t]+id:[ \t]*(\S+)/gm`. The `github` regex stays as it was.
- The CI build left the 2 `no-nested-template-literals` errors of `cards.mts` in `eslint-suppressions.json`. The local build moved the inner templates of `STYLE` and `previewHtml` into constants.

- `checkPreview` holds a list of `[boolean, string]` pairs, one for each rule, not a list of functions. The output is the same. Each test runs, and the first broken rule wins.
- Step 5.4 did not print "No snapshot changed". The local run rewrote 60 snapshots. [`CANVAS.md`](../../design/CANVAS.md#making-the-snapshots-and-jpgs) says another machine can write different values. The local session discarded them. The CI `design` job is the proof.

## Risks

- A refactor can change the markup. `npm test` runs each component's test and `lib/design/__tests__/cards.test.ts`. The `gallery` job compares each card image. If a card image changes, stop and write a "Big:" line.
- The regex step of `form-link.mjs` can read a remote URL in a different way. No test covers the file. The local session runs the script once on the repo's `origin` and compares the link with the link from `main`.

## Proof

| Acceptance check                                                                               | Proven by                                                 |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `eslint-suppressions.json` does not exist                                                      | The PR's file list                                        |
| `npm run lint` passes                                                                          | The CI lint job                                           |
| Steps 2 to 6 of Changing the design system ran                                                 | The local session's output in the PR Evidence             |
| Each file under `canvas/project/ds/kinscape/` has the same sha256 as `.design-system/project/` | Step 9 output in the PR Evidence                          |
| `npm run design:export` prints "No snapshot changed"                                           | Step 5.4 output in the PR Evidence; the CI `design` job   |
| No rendered output changes                                                                     | `npm test`; the CI `gallery` job compares each card image |
| The Suppressions check stays                                                                   | `scripts/pr-checks.mts` is not in the diff                |

## Out of scope

- A change to a sonarjs rule setting.
- A change to `scripts/pr-checks.mts` or its tests.
