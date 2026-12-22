# Plan: B1612: The no-place Pin forms differ from their design snapshots

- **Spec:** #1612
- **Requirement IDs:** [PIN-10](../../docs/requirements.md#pin-10)
- **Status:** approved

## Approach

The issue names four differences. Two causes explain the first three. Neither cause is in the app or in the board.

**The Sources and Notes heights come from the exporter.** On the two no-place boards, the panel body has free space. Sources and Notes are `flex: 1 1 auto` (`TextAreaField.module.css`), so each box grows by half of the free space. `inlineStyles` in `scripts/design-export.mts` reads and writes one element at a time. It writes the grown `height` of the Sources box first. That height is then the flex basis of Sources, so Notes gets only half of the space that is left. The snapshots hold these values:

| Snapshot            | Sources box | Notes box | Free space F |
| ------------------- | ----------- | --------- | ------------ |
| `pin-form-no-place` | 80.875px    | 72.4375px | 33.75px      |
| `pin-edit-no-place` | 70.875px    | 67.4375px | 13.75px      |

Each pair is 64 + F/2 and 64 + F/4, for one free space F. The design check renders the snapshot, and the F/4 that is left goes half to each box. So the snapshot draws Sources at 64 + 5F/8. The app draws each box at 64 + F/2, so its Sources box is F/8 shorter: about 4.2px and 1.7px. This matches the issue. The full forms have no free space, so their boxes are 64px and match.

The fix splits `inlineStyles` into two phases:

1. Read each value that the rules declare, for every element, into a plain list. A `getComputedStyle` result is live, so the phase copies each string.
2. Write the list onto the elements.

The snapshot then holds the layout of the board before any write.

**The darker "Address as recorded" border is a hover.** The state `pin-form-no-place` clicks "Place not known". The click removes the Place name field, so the address box rises under the mouse. The box takes its hover border. The checkbox row centre was about 102px below the top of the Place name field. After the click, the address box spans about 84px to 124px from that line.

`pin-edit-no-place` opens with the box ticked and clicks nothing, so it has no such difference. The state ticks the box with the keyboard (`press(' ')`) and then blurs it, so the mouse does not move.

**"Residence" 1px lower** is also on `pin-edit`, at 0.04%. The fault is in the snapshot render, not in the app. Chromium keeps the text position of a `<select>` that it calculated before the font loaded. So the text of a snapshot can sit 1px high. The design check and the JPG render share one step, `settleSnapshot`. It waits for the fonts, then makes Chromium calculate each `<select>` again.

After the build, the workflow Design: Render snapshots exports every snapshot again. Only the tech lead runs it (see Order of work).

## Decisions

**D1 · The 1px offset of "Residence"** · Decides: Tech lead

Both screens draw the Event type text 1px lower than the snapshot. `pin-edit` has the same offset and scores 0.04%. So the offset is not a cause of the two failures.

- **A.** Leave it out of this Bug. If the scores after the fix miss the D2 target, the build writes a "Big:" line with the new scores.
- **B.** Find and fix its cause in this Bug. The cause is not known, so this adds an unknown amount of work to the build.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D2 · The score that "a clear margin" means** · Decides: Tech lead

The issue asks for "a clear margin on each machine" and gives no number. It says that the other Pin form screens score 0.27% or less.

- **A.** Both screens score 0.27% or less in the CI design check, and both pass the build agent's `npm run design:check`.
- **B.** Both screens pass on both machines, with no score target.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- **Skip `height` for an element that grows.** The snapshot then calculates the layout of the boxes again, offline. This drops a written value that the `design-shard` check and `snapshotProblems` expect. It also leaves the order fault for each other property, such as `width`.
- **Give Sources and Notes no grow in the board.** This changes the board and the app, though neither is wrong. The issue says to change a board only if the board is wrong.
- **Move the mouse away with `page.mouse.move`.** Each point of the page shows a control or the map, so a point can take its own hover look. The keyboard moves no mouse.

## Files that change

| File                                      | Origin     | New / changed | What                                                                                                           |
| ----------------------------------------- | ---------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `scripts/design-export.mts`               | planned    | changed       | `inlineStyles` reads every value before it writes one. Its comment names the reason                            |
| `scripts/__tests__/design-export.test.ts` | planned    | changed       | New test: a value that changes after the first write still goes in as the value before it. Existing tests stay |
| `e2e/design-states.ts`                    | planned    | changed       | `pin-form-no-place` ticks "Place not known" with the keyboard                                                  |
| `lib/design/shots.mts`                    | additional | changed       | `settleSnapshot`: wait for the fonts, then calculate each `<select>` again (D1)                                |
| `lib/design/__tests__/shots.test.ts`      | additional | changed       | New test of `settleSnapshot`                                                                                   |
| `e2e/design-check.spec.ts`                | additional | changed       | Calls `settleSnapshot` after a snapshot loads                                                                  |
| `scripts/design-shots.mts`                | additional | changed       | Calls `settleSnapshot`, so the JPGs agree with the check                                                       |
| `e2e/pins.spec.ts`                        | additional | changed       | The phone test of the fan taps the grabber in place of a click                                                 |
| `e2e/map-points.ts`                       | additional | changed       | A map query reads again when MapLibre throws `feature index out of bounds`. It exports `drawnPins`             |
| `e2e/fixture-filters.spec.ts`             | additional | changed       | Imports `drawnPins` in place of its copy                                                                       |
| `e2e/fixture-pin-groups.spec.ts`          | additional | changed       | Imports `drawnPins` in place of its copy                                                                       |
| `e2e/fixture-pins.spec.ts`                | additional | changed       | Imports `drawnPins` in place of its copy                                                                       |
| `e2e/fixture-search.spec.ts`              | additional | changed       | Imports `drawnPins` in place of its copy                                                                       |

The workflow writes `design/source/*.html` and `design/*.jpg`. The build edits none of them.

## Order of work

1. Write the new `inlineStyles` test. Its mock gives a value that grows with each `setProperty`. Run it and see it fail on the second element's value. Paste the line in Evidence.
2. Split `inlineStyles` into its two phases. Run the test file.
3. Change the `pin-form-no-place` state.
4. Run the checks of the CI build row. `npm run design:check` still fails on `pin-form-no-place` and `pin-edit-no-place`, because the snapshots are not exported again yet.
5. Push. In the PR, ask the tech lead to run Design: Render snapshots on the branch. Until that run, the `design-shard` job fails on each snapshot that the export changes. The PR stays a draft.
6. After the workflow commit, the tech lead or a fix-review run reads the scores of the two screens in the `design` job. They compare them with D2.

## Risks

- **Other snapshots change.** Each board with two grown flex items in one column changes in the same way. The workflow lists each changed snapshot in its job summary. The build cannot run the export in the Playwright image, so it cannot list them first. The reviewer checks that each changed snapshot is a board with a grown flex item.
- **The hover is not the cause of the border.** The plan reads it from the layout, not from a run. If the border stays darker after the change, the build reads the computed `border-color` of the address box in both pages. It then writes the cause in the final comment.

## Proof

| Acceptance check                                               | Proven by                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------ |
| The exporter writes the layout of the board before any write   | New test in `scripts/__tests__/design-export.test.ts`              |
| `pin-form-no-place` and `pin-edit-no-place` meet the D2 target | The `design` job after the workflow run, and the build agent's run |
| The other Pin form screens score 0.27% or less                 | The `design` job after the workflow run                            |

## Deviations

- Big: D1 changes the steps of the design check and of the JPG render. A probe with a late font put the text at row 13 after `fonts.ready`, and at row 14 after `settleSnapshot`.
- Big: the branch also fixes a flaky test in `e2e/pins.spec.ts`. A click left a mouse over the count marker, and its hover opened the fan before the tap.
- Big: the branch also fixes a second flaky test, in `e2e/fixture-filters.spec.ts`. A map query after a data change threw, and `expect.poll` stops on a throw.
