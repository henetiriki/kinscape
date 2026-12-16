# Plan: C1525: Trim the components text to the look

- **Chore:** #1525
- **Status:** approved

## Approach

`design/topics/components.md` holds 66 component bullets. The generated design system README copies each bullet. The card READMEs under `design/canvas/project/ds/kinscape/components/` copy most of them. Many bullets repeat UI strings that the code holds and behaviour that a test asserts. [`COMPONENTS.md`](../../design/COMPONENTS.md) already says that a note that the code holds needs no second copy in the Components text.

Trim each bullet to its look and to the facts that no code or test holds. Rules:

- Keep each bold name. `lib/design/states.mts` passes most of them to `designBullets`, which throws on a missing name.
- Keep sizes, tokens, type styles, fills, borders, state looks and positions.
- Keep a fact that no code or test holds, such as "Cancel restores it" or "No remove control, no phone form".
- Keep an unbuilt bullet whole. These are 15 bullets: the 5 older unbuilt ones (Google sign-in, Person panel, Person panel states, Pin popup Person link, People list Pins link) and the 10 that GEO.2 added.
- Cut an exact UI string that the code holds. Name the file that holds the copy.
- Cut a behaviour sentence that a Vitest test asserts.
- Cut a use-case aside that the folder table or a screen already gives.
- Write each changed line in STE.

The file falls from 3,750 to about 3,140 words by `wc`. The 56 older bullets lose about 20%. The 15 unbuilt bullets stay whole, which is why the cut is smaller than 35%.

Then run steps 2 to 6 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system) on this branch. No board shows the changed text, so step 7 does not run.

## Decisions

**D1 · UI strings in the design system README** · Decides: Tech lead

Claude Design reads the README when it draws a board. A cut string means a new board can draw other copy. Should the Components text keep exact UI strings that the code holds?

- **A.** Cut them. Name the file that holds the copy. The board swap uses the real component, so the copy stays right.
- **B.** Keep the strings. Cut only the tested behaviour. This saves about 450 words less.
- **Other:** your own.

Recommended: A, because `COMPONENTS.md` allows it and the code stays the one home of each string.

Answer: A, by approval of the recommended option.

## Files that change

| File                                                                    | New / changed | What                                             |
| ----------------------------------------------------------------------- | ------------- | ------------------------------------------------ |
| `design/topics/components.md`                                           | changed       | The trim                                         |
| `plans/chores/C1525-trim-components-text.md`                            | new           | This plan                                        |
| `design/canvas/project/ds/kinscape/README.md`, `components/*/README.md` | changed       | Copies of the trimmed bullets, from steps 3 to 5 |
| `design/canvas/project/canvas.json`, `design/canvas/VERSION`            | changed       | Install refresh of steps 4 and 5                 |

`design/topics/components.md` is a `DESIGN_FILES` file, so it is a hand-back path. The tech lead builds this Chore in a local session. No test changes: tests name the file by path, and `cards.test.ts` reads its bullets (see Deviations).

## Order of work

1. Edit `design/topics/components.md` with the rules above. Commit it as `chore(C1525): trim components text to the look`.
2. Run `npm run design-system`. Check that `designBullets` finds each name.
3. Run `/publish-design-system` (steps 3.1 to 3.11 of the skill). The tech lead authorizes each `Artifact` write of the steps.
4. Run "Updating the install" (4.1 to 4.6).
5. Run "Refreshing the canvas copy" (5.1 to 5.5).
6. Push the branch. If the `design` or `gallery` job fails on a snapshot or a card image, run the workflow Design: Render snapshots on it.
7. Open the pull request from the template with the title `C.1525: Trim the components text to the look`.

## Risks

- A cut fact has no test after all. The build cut a behaviour sentence only where a test names it.
- A bold name changes and `designBullets` throws. Step 2 shows this before the push.
- Main changes a bullet before the merge. If the branch merges a `main` that holds another design system change, run steps 3 to 5 again.

## Proof

| Acceptance check                                                                          | Proven by                                                              |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Steps 2 to 6 of Changing the design system ran                                            | Step outputs in the PR comment, and a green `design` and `gallery` job |
| Each file under `canvas/project/ds/kinscape/` has the sha256 of `.design-system/project/` | The README check of `design/CANVAS.md` (step 5)                        |
| `npm run words` passes, and the word count of the file is lower                           | `npm run words`, and `wc -w design/topics/components.md`               |
| `npm run design-system` finds each bullet name that `states.mts` uses                     | `npm run design-system`, and `lib/design/__tests__/cards.test.ts`      |

## Out of scope

- Lower the word budget of `design/topics/components.md` in `scripts/word-count.mts`.
- Move untested behaviour into new tests.
- Trim the unbuilt bullets. A later build of each feature does that.

## Deviations

- The cut is about 610 words, not about 1,000. GEO.2 added 10 unbuilt bullets after the plan draft. They stay whole.
- The **Segmented control** bullet keeps its "(date precision, play speed)" aside. `lib/design/__tests__/cards.test.ts` matches that text.
