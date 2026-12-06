# Plan: C1349: Fail CI when the canvas copy of the design system is stale

- **Spec:** #1349
- **Status:** approved

## Approach

A new script compares the two trees. A new step in the `gallery` job of `ci.yml` runs it.

- `scripts/canvas-copy-check.mts` hashes each file with `checksums` from `scripts/design-system-publish.mts`. That function already skips `design-system.json` and `checksums.json`. The script also skips each path under `assets/`. Then it sorts each path into one of three kinds:
  - `differs`: in both trees, with a different sha256;
  - `missing`: in `.design-system/project/`, not in `design/canvas/project/ds/kinscape/`;
  - `extra`: in the canvas copy, not in `.design-system/project/`.
- For each stale file, the script prints one `::error file=design/canvas/project/ds/kinscape/<path>::<path> <kind>` line. Then it prints "Run steps 3 to 5 of Changing the design system (`design/CANVAS.md`) in a local session." It returns 1. With no stale file, it returns 0.
- The new step comes after "Open the gallery files" and before "Upload the gallery results". It runs `npm run design-system && node scripts/canvas-copy-check.mts`. The step makes its own output, so a failed gallery step leaves it valid.
- The gallery step gets `id: gallery`. The new step gets `if: ${{ success() || steps.gallery.outcome == 'failure' }}`. Thus it also runs after a failed card-image comparison, as the second done check needs. It does not run after a failed `npm ci`.
- `design/CANVAS.md` › **When** gets the new item.

The script keeps its logic in a tested file, as the _A tool, check or CI helper_ row of `docs/architecture.md` says. It is not a hand-back path, so the CI build can build it. The `ci.yml` row stays for the tech lead (issue Constraints).

On `main` (003fa82), `npm run design-system` and the canvas copy match. `diff -rq -x design-system.json -x checksums.json -x assets .design-system/project design/canvas/project/ds/kinscape` prints nothing.

## Alternatives considered

- **An inline `diff -rq` in `ci.yml`.** It needs no script, but no unit test covers its skip list or its message. It also prints the `.design-system/` path, not the canvas path.
- **A new command in `scripts/design-system-publish.mts`.** It puts a CI check in the publish helper. A separate script imports `checksums` and leaves the publish commands and their tests alone.
- **The step before "Open the gallery files".** Then the gallery step needs its own `if:` to run after a stale copy. One `if:` on the new step does the same.

## Files that change

| File                                          | New / changed | What                                                                                     |
| --------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------- |
| `scripts/canvas-copy-check.mts`               | New           | `staleFiles` (pure: two checksum maps in, sorted `{ path, kind }` out), `report`, `run`  |
| `scripts/__tests__/canvas-copy-check.test.ts` | New           | Cases below                                                                              |
| `.github/workflows/ci.yml`                    | Changed       | Hand-back. `id: gallery` on the gallery step; the new step, with its `if:` and a comment |
| `design/CANVAS.md`                            | Changed       | One item in **When**, the issue's wording                                                |
| `scripts/types.ts`                            | Changed       | `CanvasStale`                                                                            |

The test covers these cases:

- Same trees give no stale file and exit 0.
- A changed byte gives `differs`.
- A file only in the build gives `missing`. A file only in the copy gives `extra`.
- `design-system.json`, `checksums.json` and `assets/**` never count.
- `run` on two temp dirs prints one `::error` line for each file, with the canvas path. Then it prints the steps line and returns 1.

`scripts/__tests__/playwright-failures.test.ts` checks that the upload step comes after `npm run design:gallery`. The new step goes between them, so the test stays as it is.

## Order of work

1. CI build: write the test. See it fail on the behaviour. Then write `scripts/canvas-copy-check.mts`.
2. CI build: add the **When** item to `design/CANVAS.md`. Run all of Commands. Push. Add `hand-back`.
3. Tech lead, local session: edit `ci.yml` as _Approach_ says. Push. Check that the `gallery` job passes.
4. Tech lead: push a throwaway branch from the PR branch. On it, change one licence text in `data/sources.json` and nothing else. Open a PR that is not a draft.
5. Copy the failed step's log into the C1349 PR Evidence. Close the throwaway PR and delete its branch.

No step changes a design system input. Steps 3 to 5 of Changing the design system do not run.

## Risks

- Each branch that changes a preview now fails `gallery` until a local session runs steps 3 to 5. That is the purpose of the check. The new **When** item puts such a change under the [design-system rule](../../.claude/rules/topics/scope.md#design-system), so its CI build stays a draft. Drafts skip `gallery`.
- Another machine can write different bytes. `scripts/design-system.mts` says two runs on one commit write the same bytes, and the CI step and the local run use the same script. `.prettierignore` skips `design/canvas/project`, so no format hook alters the copy.

## Proof

| Acceptance check                                                       | Proven by                                                                                 |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `gallery` passes on `main` with the new step                           | The `gallery` job of the C1349 PR, which has no canvas change; the local `diff -rq` above |
| A one-row change to `data/sources.json` fails the step, with its names | Step 4: the throwaway PR's log names both previews and the steps line                     |
| The **When** list has the new item                                     | The `design/CANVAS.md` diff                                                               |
| `npm run words` passes                                                 | The `words` job                                                                           |
| The skip list, the three kinds and the message                         | `scripts/__tests__/canvas-copy-check.test.ts`                                             |

## Out of scope

- `scripts/hand-back.mts` and `isDesignInput` (issue Constraints).
- A new job in `ci.yml` (issue Constraints).

## Deviations

<!-- Add these during the build. One line each: what changed, why, the commit. -->

- `scripts/types.ts` gets the `CanvasStale` type, because lint requires an exported type in that file (`d136e7f`).
- The `::error` message holds the path and the kind, not only the kind. The job log shows the message and drops `file=`, so the second done check needs the path in the message. The throwaway PR #1363 showed this.
