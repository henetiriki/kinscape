# Plan: C1701: The conflict role regenerates the boundary file

- **Spec:** #1701
- **Requirement IDs:** [BND-06](../../docs/requirements.md#bnd-06)
- **Status:** draft

## Approach

Add one bullet to _The merge_ of `.github/agent/resolve-conflict.md`. Put it after the design system bullet, and before the `git merge --abort` bullet. The text, with the recommended option of D1:

```md
- Never merge `data/boundaries/1652.geojson` by hand: `npm run map:shapes` writes it from `data/shapes/` and the basemap. If it has a conflict, or `data/shapes/` changed on both sides, do these steps after you resolve the other conflicts:
  1. Run `npm run map:shapes`.
  2. Run `npm run validate:boundaries`.
  3. Run `git add -- data/boundaries/1652.geojson`.
```

If D1 is B, the condition says only the two cases of the Chore: "After you resolve the conflicts in `data/shapes/`, do these steps. Do them also if `data/shapes/` changed on both sides with no conflict:".

`OUTPUT` and `SHAPES_DIR` in `scripts/map-shapes.mts` are the source of the two paths. The new test imports them, so a rename of either path fails the test.

A resolve run already has the packages: `setup-workspace` runs `npm ci`, and `mapshaper` is a dependency (`package.json`). `.github/agent/settings.json` allows `Bash(npm run:*)`.

## Decisions

**D1 · Which merges regenerate the file** · Decides: Tech lead

"What to change" runs the steps after a conflict in `data/shapes/`, or after a change of `data/shapes/` on both sides. `map:shapes` also reads `public/map/land.geojson` and `public/map/rivers.geojson` (`scripts/map-shapes.mts:228` to `:230`). Suppose that `main` changes the basemap and the PR adds a shape. Then `data/boundaries/1652.geojson` has a conflict, but `data/shapes/` changed on one side only. The rule then says "never by hand" and gives no steps. No related issue holds a value for this.

- **A.** Also run the steps when git shows a conflict in `data/boundaries/1652.geojson`. The bullet says both cases in one condition. The build rewords "What to change" of #1701. The bullet is about 50 words.
- **B.** Run the steps only in the two cases of the Chore. The agent stops on the basemap case, or merges the one-line file by hand. The bullet is about 52 words.
- **Other:** your own.

Recommended: A, because each conflict in the file then has the same safe steps.

**D2 · How to prove the two-branch check** · Decides: Tech lead

"How we'll know it's done" item 3 merges two branches that each add a shape. The Chore does not say how to prove it.

- **A.** Do a dry run in the local session. Make two branches from `main` that each add one synthetic shape. Merge the first into a copy of `main`, then merge that into the second by the new steps. Paste the shape ids of the result and the `validate:boundaries` output under Evidence. Delete the branches. No file changes.
- **B.** Add a Vitest test that makes the two branches in a temp repo and runs `run()` of `scripts/map-shapes.mts` with `mapshaper`. It tests git and `map:shapes`, not the agent. It adds about 80 lines and a slow test.
- **Other:** your own.

Recommended: A, because the check proves a run of the steps once, and the text test of check 2 keeps the rule.

## Files that change

| File                                         | Origin  | New / changed | What                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | ------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/agent/resolve-conflict.md`          | planned | changed       | The bullet of Approach. Hand-back path                                                                                                                                                                                                                                                                                                 |
| `scripts/__tests__/load-agent-files.test.ts` | planned | changed       | A new `it` in the describe of `claude-resolve-conflict.yml`, after the test at line 2953. It checks that the text holds "Never merge `<OUTPUT>` by hand", and the three steps in order with `indexIn`. It checks that `package.json` has the scripts `map:shapes` and `validate:boundaries`. Paths come from `OUTPUT` and `SHAPES_DIR` |

## Order of work

The tech lead builds both rows in a local session (hand-back rule).

1. Add the test. Run it, and see it fail on the missing "Never merge" text. Paste that line under Evidence.
2. Add the bullet. Run the test again.
3. Do the proof of D2.
4. Run the checks of `build-local`.

## Risks

- **Word budget.** `.github/agent/resolve-conflict.md` has a budget of 330 words (`scripts/word-count.mts:32`). It now has about 274. The bullet adds about 50, so about 6 stay. If `npm run words` fails, shorten the bullet, not another rule.
- **A stale basemap.** If `main` changes `mapshaper`, the shapes can change on regeneration. `validate:boundaries` and the PR's own shape test catch a bad result.

## Proof

| Acceptance check                                                                   | Proven by                                    |
| ---------------------------------------------------------------------------------- | -------------------------------------------- |
| The file says to run `npm run map:shapes` and never to merge the file by hand      | The new test in `load-agent-files.test.ts`   |
| A test fails if the rule goes                                                      | The new test, run before the bullet (step 1) |
| Two shape branches merge, the file holds both shapes, `validate:boundaries` passes | The D2 dry run, under Evidence               |
| `npm run words` passes                                                             | `npm run words`                              |

## Out of scope

- No shape, line or script changes (Constraints).
- `1910.geojson`, `1994.geojson` and `today.geojson`: no script writes them from `data/shapes/`.

## Deviations
