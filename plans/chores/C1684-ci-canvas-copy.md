# Plan: C1684: A CI build writes the canvas copy of the design system

- **Spec:** #1684
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

**The copy.** A new script, `scripts/canvas-copy.mts` (`npm run design-system:copy`), reads `staleFiles(checksums(build), checksums(copy))` from `scripts/canvas-copy-check.mts`. It copies each `missing` and `differs` file from `.design-system/project/` and deletes each `extra` file. The check and the copy then share one skip list. The script fails if the build output is absent.

**The rules.** `scope.md` › Design system says: a CI build, fix review, respond run or resolve-conflict run that changes a design system input runs `npm run design-system` and `npm run design-system:copy`, then commits the copy. Only a local session runs the sync and the board steps. `resolve-conflict.md` runs both commands after the merge and commits their output over a conflicted file of the copy.

**The canvas doc.** `design/CANVAS.md` merges "Updating the install" and "Refreshing the canvas copy" into one section, "Syncing the canvas". The sync sets the artifact, `project/ds/kinscape/` on the canvas, `design-system.json`, `checksums.json`, the `designSystems` entry and line 2 of `canvas/VERSION`. It touches no board. The Issue text keeps two done checks, so `refine/spec.md` needs no change.

**The label.** `scripts/hand-back.mts` drops `isDesignInput` and the font read. A row adds `hand-back` if its path:

- is a hand-back path;
- is under `design/canvas/project/` but not under `ds/`, or is a bare `*.dc.html` name;
- is a snapshot, JPG or card image in a row that deletes it (D1).

**The render.** `design-agent-shots.yml` gets a `push` trigger: `branches-ignore: [main]`, `paths: ['design/canvas/**']`. The `setup` job runs on a push only if `github.actor` is `vars.KINSCAPE_BOT_LOGIN`. The render commit changes no path under `design/canvas/`, so it starts no second run. A new `finish` job runs after `render` and `commit`, except in a cancelled run. Its bot token has only `pull-requests: write`. It runs `scripts/render-ready.mts` from `main`, with the result and the run link. On a PR that has `ready-after-render`, the script does one of these:

- After a good run, it marks the PR ready and removes the label.
- After a failed run, it posts one comment with the run link.

**The build.** `build.md` runs the ready check before its one push. If the push changes `design/canvas/` and no CI build condition holds (D2), it adds `ready-after-render` before the push and runs no `gh pr ready`.

**The container.** The stamp `node_modules/.ks-lock` holds the sha256 of `package-lock.json` and `node --version`. If it differs, `ci-container-inside.sh` deletes it, runs `npm ci`, then writes it. `design-export.mts` takes `--board <file>` (D3). A local session compares an arm64 export with the amd64 export of one commit. If the bytes match, `ci-container.sh` runs `design:export` on the host platform.

## Decisions

This Chore reverses [C1303](C1303-plan-heading-hand-back.md) (its Approach and D1): a design system input no longer adds `hand-back`, so `isDesignInput` and the font read go. Issue #1684 asks for this.

Drift from the refresh:

**D1 · How a plan marks a deleted generated file** · Decides: Tech lead

`hand-back.mts` must add `hand-back` for a snapshot, JPG or card image that the plan deletes. The Chore does not say how the script knows that a row deletes a file. The third column of the template is "New / changed".

- **A.** The third cell of the row says `deleted`. `plans/TEMPLATE.md` names the word. About 10 lines in the script and its test.
- **B.** Each snapshot, JPG or card image in the table adds the label. About 5 lines. A plan that only names a file that the workflow renders again then gets `hand-back` with no reason.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Which builds add `ready-after-render`** · Decides: Tech lead

The Chore says that a build that changes `design/canvas/` and passes the ready check adds the label. The CI build conditions of `pull-requests.md` also keep a `hand-back` PR a draft. The done checks name only a failed check and a "Big:" line.

- **A.** The label takes the place of `gh pr ready` only. The build adds it if its push changes `design/canvas/` and no CI build condition holds. A `hand-back` PR stays a draft.
- **B.** The build adds it after each passed ready check. The render then marks a `hand-back` PR ready before the local session builds its rows.
- **Other:** your own.

**Answer: A** (@henetiriki)

Plan decisions:

**D3 · How a local export picks the boards of the plan** · Decides: Tech lead

`design-export.mts` takes snapshot names. `Map.dc.html` has more than 40 entries in `design/canvas/export.json`.

- **A.** Add a `--board <file>` argument. It exports each entry whose `file` is that board. `CANVAS.md` names it. About 30 lines with the test.
- **B.** `CANVAS.md` tells the session to copy the names from `export.json`. No code. A session can miss a name.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · Size** · Decides: Tech lead

The counted diff will pass the cap of 660 lines in `scripts/pr-checks.mts`. The estimate is 900 lines.

- **A.** Accept the size with `size: accepted`.
- **B.** Split: one Chore for the copy, the label and the render, and one for the local container.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

The CI build builds the rows under `scripts/`, `design/`, `plans/`, `docs/` and `package.json`. A local session builds the rest. It also builds `agent-settings.test.ts`, `app-token.test.ts` and `design-agent-shots.test.ts`, because each reads a hand-back file.

| File                                            | Origin     | New / changed | What                                                                           |
| ----------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------ |
| `scripts/canvas-copy.mts`                       | planned    | New           | Writes the copy                                                                |
| `scripts/__tests__/canvas-copy.test.ts`         | planned    | New           | Copy, delete, skip list, second run changes nothing                            |
| `package.json`                                  | planned    | Changed       | `design-system:copy`                                                           |
| `scripts/canvas-copy-check.mts`                 | planned    | Changed       | Exports the two paths; the message names the commands                          |
| `scripts/__tests__/canvas-copy-check.test.ts`   | planned    | Changed       | The new message                                                                |
| `scripts/hand-back.mts`                         | planned    | Changed       | The new row rules                                                              |
| `scripts/__tests__/hand-back.test.ts`           | planned    | Changed       | Drops `isDesignInput` and the fonts; the new cases                             |
| `scripts/render-ready.mts`                      | planned    | New           | Marks the PR ready, or comments                                                |
| `scripts/__tests__/render-ready.test.ts`        | planned    | New           | Each label and result case                                                     |
| `scripts/types.ts`                              | planned    | Changed       | The deps type of `render-ready.mts`                                            |
| `scripts/ci-container-inside.sh`                | planned    | Changed       | The `npm ci` stamp                                                             |
| `scripts/__tests__/ci-container-inside.test.ts` | planned    | Changed       | Skip, stopped `npm ci`, changed lock                                           |
| `scripts/design-export.mts`                     | planned    | Changed       | `--board` (D3)                                                                 |
| `scripts/__tests__/design-export.test.ts`       | planned    | Changed       | Two boards                                                                     |
| `scripts/ci-container.sh`                       | planned    | Changed       | Host platform for `design:export`, if the bytes match                          |
| `scripts/__tests__/ci-container.test.ts`        | planned    | Changed       | The same, if the bytes match                                                   |
| `scripts/github/labels.sh`                      | planned    | Changed       | `ready-after-render`                                                           |
| `design/CANVAS.md`                              | planned    | Changed       | The order, the sync, the local export, the Issue text                          |
| `design/COMPONENTS.md`                          | planned    | Changed       | The new steps                                                                  |
| `plans/TEMPLATE.md`                             | planned    | Changed       | The order comment; `deleted` (D1)                                              |
| `docs/infrastructure.md`                        | planned    | Changed       | `design:check` for one screen on Apple Silicon                                 |
| `.claude/rules/topics/scope.md`                 | planned    | Changed       | Design system and hand-back rules                                              |
| `.claude/rules/topics/pull-requests.md`         | planned    | Changed       | Draft-state row and CI build conditions                                        |
| `.claude/rules/topics/tests.md`                 | planned    | Changed       | Targeted runs agree with `infrastructure.md`                                   |
| `.github/agent/build.md`                        | planned    | Changed       | Ready check before the push; the label                                         |
| `.github/agent/fix-review.md`                   | planned    | Changed       | Link to the rule                                                               |
| `.github/agent/respond.md`                      | planned    | Changed       | Link to the rule                                                               |
| `.github/agent/resolve-conflict.md`             | planned    | Changed       | Write the copy after the merge                                                 |
| `.github/agent/settings.json`                   | planned    | Changed       | The deny message names the commands                                            |
| `scripts/__tests__/agent-settings.test.ts`      | planned    | Changed       | The new deny message                                                           |
| `scripts/__tests__/load-agent-files.test.ts`    | additional | Changed       | The CI build row regex, and the step number of the final comment in `build.md` |
| `.claude/skills/publish-design-system/SKILL.md` | planned    | Changed       | Link to the sync                                                               |
| `.claude/skills/refine/chore.md`                | planned    | Changed       | The new done check                                                             |
| `.claude/skills/match-design/SKILL.md`          | planned    | Changed       | Agrees with `infrastructure.md`                                                |
| `.github/workflows/design-agent-shots.yml`      | planned    | Changed       | Push trigger, `finish` job, comments                                           |
| `scripts/__tests__/design-agent-shots.test.ts`  | planned    | New           | Trigger, actor gate, no loop, token permissions                                |
| `scripts/__tests__/app-token.test.ts`           | planned    | Changed       | `design-agent-shots.yml:finish`                                                |
| `.github/workflows/claude-hand-back.yml`        | planned    | Changed       | The comment                                                                    |
| `.github/workflows/README.md`                   | planned    | Changed       | The trigger and the job                                                        |

## Order of work

1. CI build: the copy script and its test, then the check message.
2. CI build: `hand-back.mts`, `render-ready.mts`, the stamp, `--board`, the label list.
3. CI build: `CANVAS.md`, `COMPONENTS.md`, `TEMPLATE.md`, `infrastructure.md`.
4. Local session: the rule, agent, skill and workflow rows, with their three tests.
5. Local session on Apple Silicon: the arm64 comparison. Record it under Deviations. Change `ci-container.sh` only on a match.
6. The tech lead runs `scripts/setup-github.sh` before the merge.

This Chore changes no design system input.

## Risks

- **A stuck draft.** A rejected render push leaves the label. The comment links the run, and a run by hand marks the PR ready.
- **The `finish` job reads `main`.** A branch cannot change the script that marks it ready. Until the merge, no branch has the trigger.
- **Unlikely case: two bot pushes.** The concurrency group cancels the older pending run, and a cancelled run posts no comment. The likelihood is low: a build pushes once. A fix costs a retry loop.

## Proof

| Acceptance check                                        | Proven by                                |
| ------------------------------------------------------- | ---------------------------------------- |
| A CI run's push holds the copy; the compare step passes | `canvas-copy.test.ts`; `scope.md` review |
| A second run changes no file                            | `canvas-copy.test.ts`                    |
| An extra file goes; assets and records stay             | `canvas-copy.test.ts`                    |
| A conflict in `bundle.js` takes the written copy        | `resolve-conflict.md` review             |
| The sync runs before a board publish                    | `CANVAS.md` review                       |
| The sync leaves equal sha256 values                     | The sync's own read-back step            |
| The three `hand-back` cases                             | `hand-back.test.ts`                      |
| A bot push starts the render; its commit starts none    | `design-agent-shots.test.ts`             |
| Ready, no snapshot, failure, next good run              | `render-ready.test.ts`                   |
| A failed check or "Big:" line gives no label            | `build.md` review (D2)                   |
| A build with no canvas change marks the PR ready        | `build.md` review                        |
| The two `npm ci` cases                                  | `ci-container-inside.test.ts`            |
| Two boards export only their snapshots                  | `design-export.test.ts`                  |
| The arm64 result                                        | Deviations                               |
| The three texts name one `design:check` command         | Review                                   |

## Out of scope

- The arm64 platform for `design:gallery`, `design:shots` and `design:check`.

## Deviations

- `scripts/__tests__/canvas-trees.ts` is a new helper for the two copy tests. `lint:copies` found the same setup in both.
- `canvas-copy-check.mts` also exports `BUILD` and `COPY`. `canvas-copy.mts` imports them.
- `design/CANVAS.md` has four steps, not seven. The board work is step 4. Its sync steps are `S.1` to `S.7`. The link `design-system rule` is plain text, because a link made a link cycle.
- `build.md` has six steps. The ready check moved into step 3, so the label `ready-after-render` goes on before the one push.
- `scope.md` and `build.md` hold less text than the first draft, to stay inside their word budgets. `scope.md` no longer links the plan C689, because the sync replaces it. The sentence on a partial build stays in `pull-requests.md` only.
- The arm64 result: `design:export` on arm64 (Apple Silicon, same image) changed no committed snapshot, so its bytes equal the amd64 output of CI. `ci-container.sh` runs `design:export` on the host platform.
- `build.md` has no link to the design-system rule: its word budget has no room, and each run loads the rule.
- The merge of `main` kept the `hand-back:check` step in `fix-review.md`. Its design system paragraph now points at the design-system rule, because "steps 2 to 5" and "step 7" use the old `CANVAS.md` order. The test of that paragraph in `load-agent-files.test.ts` pins `scope.md#design-system` in place of the two step numbers.
- `load-agent-files.test.ts` pinned the old step number of the final comment and the old text of the CI build row. Big: its two regexes changed. It needs the label `tests: accepted`.
