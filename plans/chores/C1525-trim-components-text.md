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

The file falls from 3,750 to about 3,240 words by `wc`. The 56 older bullets lose about 17%. The 15 unbuilt bullets stay whole, which is why the cut is smaller than 35%.

Then run steps 2 to 6 of [Changing the design system](../../design/CANVAS.md#changing-the-design-system) on this branch. No board shows the changed text, so step 7 does not run.

### Added scope: stop the duplication coming back

Nothing enforces the rule in `COMPONENTS.md`, and its step 2 asks for "each accessible name". The tech lead added two changes to this Chore:

- **Guard test.** `lib/design/components-text.mts` holds `repeatedStrings`. It parses each source file under `app/`, `features/` and `lib/` (not tests, not `lib/design/`) with `ts.createSourceFile`. It collects string literals, template literals with no substitution and JSX text. A comment never counts. It reports each quoted string of a Components bullet that has 3 or more words and equals one of them. `lib/design/__tests__/components-text.test.ts` covers each branch with fixtures and runs the real bullets and files once.
- **Wording.** Step 2 of `design/COMPONENTS.md` drops "accessible name" and names the guard test. A new paragraph says that a Spec that builds a component with an existing bullet lists the bullet in _Files that change_ and trims it.

The test flagged 3 strings that the first trim left: "Add a name", "Address as recorded" and "Add a pin here". Each is cut from its bullet. Two are GEO.2 bullets.

Known gap: the test does not flag a string that the code builds with a substitution (such as "{name} has no pins yet."), or text that sits only in a comment. Review catches these.

## Decisions

**D1 · UI strings in the design system README** · Decides: Tech lead

Claude Design reads the README when it draws a board. A cut string means a new board can draw other copy. Should the Components text keep exact UI strings that the code holds?

- **A.** Cut them. Name the file that holds the copy. The board swap uses the real component, so the copy stays right.
- **B.** Keep the strings. Cut only the tested behaviour. This saves about 450 words less.
- **Other:** your own.

Recommended: A, because `COMPONENTS.md` allows it and the code stays the one home of each string.

Answer: A, by approval of the recommended option.

**D2 · What the guard test flags** · Decides: Tech lead

Answer: a quoted string of 3 or more words that a source file holds as a whole string. No allowlist. Control labels of 1 or 2 words stay in the text.

**D3 · The 10 GEO.2 bullets** · Decides: Tech lead

Answer: trim each in the plan of the Spec that builds its component. The new paragraph of `COMPONENTS.md` records it.

## Files that change

| File                                                                     | New / changed | What                                             |
| ------------------------------------------------------------------------ | ------------- | ------------------------------------------------ |
| `design/topics/components.md`                                            | changed       | The trim                                         |
| `plans/chores/C1525-trim-components-text.md`                             | new           | This plan                                        |
| `lib/design/components-text.mts`                                         | new           | `repeatedStrings`                                |
| `lib/design/__tests__/components-text.test.ts`                           | new           | Fixture cases and the case of the real files     |
| `design/COMPONENTS.md`                                                   | changed       | Step 2, and the paragraph for a built component  |
| `design/canvas/project/ds/kinscape/README.md`, `components/*/README.md`  | changed       | Copies of the trimmed bullets, from steps 3 to 5 |
| `design/canvas/project/ds/kinscape/checksums.json`, `design-system.json` | changed       | Hashes and stamp of steps 3 to 5                 |
| `design/canvas/project/canvas.json`, `design/canvas/VERSION`             | changed       | Install refresh of steps 4 and 5                 |

`design/topics/components.md` is a `DESIGN_FILES` file, so it is a hand-back path. The tech lead builds this Chore in a local session. No existing test changes: tests name the file by path, and `cards.test.ts` reads its bullets (see Deviations). `COMPONENTS.md` and the new test are not design system inputs.

## Order of work

1. Edit `design/topics/components.md` with the rules above. Commit it as `chore(C1525): trim components text to the look`.
2. Run `npm run design-system`. Check that `designBullets` finds each name.
3. Run `/publish-design-system` (steps 3.1 to 3.11 of the skill). The tech lead authorizes each `Artifact` write of the steps.
4. Run "Updating the install" (4.1 to 4.6).
5. Run "Refreshing the canvas copy" (5.1 to 5.5).
6. Push the branch. If the `design` or `gallery` job fails on a snapshot or a card image, run the workflow Design: Render snapshots on it.
7. Open the pull request from the template with the title `C.1525: Trim the components text to the look`.
8. Added scope: write the guard test first. Run it, and see it fail on the 3 strings. Cut the 3 strings. Edit `COMPONENTS.md`. Run steps 2 to 5 again, because `components.md` changed. Push.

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
| A Components bullet that quotes a string that the code holds fails a test                 | `lib/design/__tests__/components-text.test.ts`                         |

## Out of scope

- Lower the word budget of `design/topics/components.md` in `scripts/word-count.mts`.
- Move untested behaviour into new tests.
- Trim the unbuilt bullets. A later build of each feature does that.

## Deviations

- Big: the tech lead added the guard test and the `COMPONENTS.md` wording to this Chore after the trim. This changes the scope. The plan above holds the revised scope.
- The cut is about 510 words, not about 1,000. GEO.2 added 10 unbuilt bullets after the plan draft. They stay whole. The review added 12 file pointers, about 100 words.
- The **Segmented control** bullet keeps its "(date precision, play speed)" aside. `lib/design/__tests__/cards.test.ts` matches that text.
