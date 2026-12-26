# Design canvas

How the canvas, the snapshots and the JPGs stay in step. The path for a new or updated component is in [`COMPONENTS.md`](COMPONENTS.md).

A design follows this path:

1. For a user-visible Intent, `/refine intent <n>` slices a design Spec first.
2. The tech lead starts a local Claude Code session. The session builds the design Spec with [Drawing a board](#drawing-a-board), then step 4 of [Changing the design system](#changing-the-design-system).
3. Only a local Claude Code session edits the canvas.

## Making the snapshots and JPGs

The exporter writes each HTML snapshot (`*.html`) in `source/` from its board in `canvas/`. `source/kse-*.svg` and `source/fonts.css` are hand-kept sources. The snapshot is the source of its JPG. It holds written values only (no `var()`, `calc()` or scripts) and works offline.

After a board changes, push the branch. The session then runs the workflow **Design: Render snapshots** on it (`gh workflow run design-agent-shots.yml --ref <branch>`, or the Actions tab). It exports every HTML snapshot, renders every JPG and commits those that changed. The last shard of the `design-shard` job exports again. If a snapshot in `source/` differs, the job fails and names the file.

An `export.json` snapshot can hold a `clip`: the `x`, `y`, `width` and `height` in px of the part to keep. The snapshot and its JPG show only that part, and the JPG keeps its size. The export fails on a clip outside the viewport, and on `position: fixed` content.

The workflow also renders the card image of each component card (in `design/cards/`) in the pinned Playwright image. It commits those that changed. A deletion follows [the rule](#who-deletes-a-generated-file).

`npm run design:gallery` writes the gallery and opens each component card. The CI job `gallery` runs it. Outside the pinned image, the run skips the card images. If a card image differs in the `gallery` job, the session runs the workflow. The workflow commits the new card image.

### Who deletes a generated file

The tech lead, or a local session that the tech lead starts, deletes these generated files. If a board is not on the canvas on the same branch, delete its snapshots and JPGs. If a card is not in `CARDS` on the same branch, delete its card images. Remove these records of a deleted board in the same pull request:

- Its row in the Screens table of `design/DESIGN.md`.
- Its name in `NO_ENTRY`, or its entry in `design/screens.json`.
- Each entry in `snapshots` and `links` of `design/canvas/export.json` that names the board or its snapshots.
- Each snapshot count in `lib/design/__tests__/design.test.ts` and `scripts/__tests__/design-export.test.ts`, lowered by one for each snapshot of the board.

## Changing the design system

- **When.** A change to one of these:
  - `design/kinscape.tokens.json`
  - `design/DESIGN.md`
  - a topic file that `DESIGN_FILES` in `lib/design/system.mts` lists
  - a font
  - an icon
  - `CONTROLS` in `lib/design/bundle.mts`
  - `lib/design/cards.mts`
  - `lib/design/samples.mts`
  - `lib/design/states.mts`
  - a component in `CONTROLS`
  - a change that the compare step of the `gallery` job flags. For example, `data/sources.json` gives its rows to the Credits and SourcesList previews through `lib/design/states.mts`.
- **Where.** Run the steps on the branch of the Spec or Chore that makes the change, before its pull request merges. Never run them from `main`. Step 2 and the render workflow each commit. If the branch merges a `main` that holds another design system change, run step 2 again.
- **Order.**
  1. Change the code.
  2. Run `npm run design-system`, then `npm run design-system:copy`. The second command writes `design/canvas/project/ds/kinscape/` from the build output ([the copy](#the-canvas-copy)). Commit the copy.
  3. If no board shows the change, push the branch. A push by the bot starts the workflow Design: Render snapshots. After a push by a person, run the workflow on the branch. If the `design` or `gallery` job fails on a snapshot or a card image, run the workflow again.
  4. If a board shows the change, step 3 does not run. A local session does these steps in order:
     1. Run [Syncing the canvas](#syncing-the-canvas).
     2. Edit each board that the plan lists in the repo copy, `design/canvas/project/` ([board swap prompt](COMPONENTS.md#board-swap-prompt)).
     3. Run `npm run design:export -- --board <file>` for each board that the plan lists. If it fails, stop. Publish nothing.
     4. Publish each edited board to the canvas.
     5. `list` the canvas. Read back only the boards that the session published. Compare each sha256 with the repo copy. Set line 2 of `canvas/VERSION`.
     6. Discard the exported `source/` changes. Commit `design/canvas/` alone. Push the branch.

     The session then runs the workflow Design: Render snapshots once. That run renders the card images and the boards. The workflow keeps the full export.

     A local `npm run design:export` proves only that the export does not fail: another machine can write different values. To run a design command in the pinned Playwright image on your machine, use `scripts/ci-container.sh <npm script>`. The workflow still runs in the same image. It is the proof of the snapshots, the JPGs and the card images.

- **Issue text.** A Spec or Chore that changes these inputs has two done checks. The first lists steps 2 and 3, or steps 2 to 4 if a board shows the change. The second says: after the steps, every file under `design/canvas/project/ds/kinscape/` has the same sha256 as `.design-system/project/`, except `assets/`, `design-system.json` and `checksums.json`. The Constraints say: "Edit no board in `design/canvas/` except those the plan lists. The design system steps may also edit `design/canvas/project/ds/`, `design/canvas/project/canvas.json` and `design/canvas/VERSION`."
- **Who.** A CI build, fix review, respond run or resolve-conflict run does steps 1 to 3 ([design-system rule](../.claude/rules/topics/scope.md#design-system)). In step 3, a build adds `ready-after-render` as [`build.md`](../.github/agent/build.md) says. A local Claude Code session that the tech lead starts does step 4. It needs a signed-in account. The tech lead authorizes each `Artifact` write of step 4. The session does not ask before one:

  - [Syncing the canvas](#syncing-the-canvas) steps S.4 and S.5, with a `null` for a deleted file;
  - step 4.4.

  This authorization does not cover these actions:

  - delete the design system artifact or an upload;
  - change the canvas in a way that these steps do not list;
  - run the workflow Design: Render snapshots.

### The canvas copy

`design/canvas/project/ds/kinscape/` is a build output. `npm run design-system:copy` copies each file that `.design-system/project/` has and the copy lacks or holds differently. It deletes each file that the build output lacks. It keeps `assets/`, `design-system.json` and `checksums.json`: the sync writes them. A second run changes no file. The `gallery` job of CI compares the copy with the build output and names each stale file.

## Syncing the canvas

A local session runs the sync only before it publishes a board, so the canvas can differ from `main` between board edits. The sync sets the design system artifact, `project/ds/kinscape/` on the canvas and the records of the canvas in the repo. It compares and publishes no board. The design system address is in the `designSystems` entry of `canvas/project/canvas.json`. Keep the canvas private: a write from outside the organization blocks Claude Code's read access.

- **S.1** Run `/publish-design-system` (its steps send the changed files to the artifact and write `design-system.json` and `checksums.json`).
- **S.2** List the files of the design system and the canvas files under `project/ds/kinscape/` with `list` and `scope: "files"` (the canvas link is line 1 of `canvas/VERSION`). List no board.
- **S.3** Read both sides with `read` and `paths`. Compare each pair by sha256. Show the person each changed, new or deleted file.
- **S.4** `read` the canvas in full. Send the changed and new files with one `publish` to the canvas `url` ([publish rules](../.claude/skills/publish-design-system/tools.md#rules-for-publish-with-the-artifact-tool)). Map each `project/ds/kinscape/<path>` to its source file in `files`. Set a deleted file to `null`.
- **S.5** Read `project/canvas.json` right before the edit. Set the `version` and `copiedAt` of the `designSystems` entry, and change nothing else. Send it last.
- **S.6** Read the canvas folder again. Report each file whose sha256 differs from the repo copy. Set line 2 of `canvas/VERSION` to the version that `list` reports.
- **S.7** Commit `design/canvas/` alone, on the branch of the change.

To run the steps, paste this prompt into Claude Code:

```text
Use the Artifact tool to sync the canvas with the repo.
Follow "Syncing the canvas" in design/CANVAS.md, steps S.1 to S.7.
If nothing differs, say so and stop.
Change nothing else on the canvas. Touch no board.
```

## Reading a board

A Spec names the board's file (for example `Map.dc.html`). Read `project/<board>` on the canvas (link: line 1 of `canvas/VERSION`) with `read` and `paths`. If Claude Code can't build from it, build from the board's snapshot in `source/`. Record in the PR which worked.

## Drawing a board

A local session, or a subagent it starts, follows this brief for each board that a Spec lists. The session draws each board in the repo copy, `design/canvas/project/`, and publishes it as step 4 of [Changing the design system](#changing-the-design-system) says. It edits no board that the Spec does not list.

### Rules for the drawing

The exporter checks each rule except the `<sc-for>` rule, which the HTML parser sets.

- Write each size as `var(--token)` with a purpose name, in a `style=""` attribute or a `<style>` block.
- Mark a one-off size with `data-own="<reason>"` from the Exceptions table of `topics/tokens.md`.
- Use no CSS function that the colour check cannot read, such as `inset()`, `rect()` or `clamp()`.
- Add no `<script>` except the board's own `data-dc-script` and the canvas tags. Use no `http(s)` load and no CSS escape.
- Put no `<sc-for>` in a `<table>`, `<tbody>` or `<tr>`. The HTML parser moves it out of the table.
- Link to another board only if that board has a snapshot, or an entry in `links` in `design/canvas/export.json`.
- Give each board that needs the design system an `<x-import>` or a link to its `ds/kinscape/` files.

Also follow these rules:

- Mount `KinScape.MapLayout` in a map board.
- Read the README of a component in `design/canvas/project/ds/kinscape/components/` before you use it.
- Use only design-system components, and synthetic data.
- Follow `design/DESIGN.md`, `design/topics/foundations.md` and `design/topics/feedback.md` for spacing, 44px targets, error placement and sentence case.
- Draw a part with no component on the Drafts page ([`COMPONENTS.md`](COMPONENTS.md#a-component-that-is-not-built)).
- Put each screen board on the canvas page of the other boards of its screen, or on Drafts.

In the PR body, list these:

- the board files and the layout;
- each hand-drawn part, with its states;
- each `data-own` element, with its reason.

### Records of a new board

Each new board needs these:

- An entry in `canvas.json`, and one in `export.json`. A wrapper names its base file and `props`. Publish `canvas.json` last, after the boards, as step 4.5 does.
- A Screens row in `design/DESIGN.md`.
- If the board designs a screen under "Not designed yet" in `design/DESIGN.md`, a change to that line.
- A name in `NO_ENTRY` in `lib/design/__tests__/screens.test.ts`, unless `design/screens.json` has an entry.
- The two snapshot counts, in `lib/design/__tests__/design.test.ts` and `scripts/__tests__/design-export.test.ts`.
- The README check: run `npm run design-system`. Compare the sha256 of `.design-system/project/README.md` and `design/canvas/project/ds/kinscape/README.md`. If they differ, stop: step 2 of Changing the design system applies.
