# Plan: B1274: The two-bar loading field is 64px high in the app and 66px on the Map-add-pin board

- **Spec:** #1274
- **Requirement IDs:** None. The Bug fixes a design board only.
- **Status:** approved

## Approach

The tech lead decided that the app is right: a `TextAreaField` with 2 rows is 64px high. The `loadingField` function of `design/canvas/project/Map-add-pin.dc.html` gives a two-bar field `calc(2 * var(--type-body-line) + 2 * var(--space-inset-xs) + 2 * var(--border-hairline))`. That is 66px, and `design/source/pin-edit-loading.html` holds `min-height: 66px` twice. The fix removes `+ 2 * var(--border-hairline)` from the `tall` case. The board then has the same formula as `.bars[data-rows='2']` in `app/components/feedback/LoadingField.module.css`. The `design` job then compares two 64px fields.

The board is not a [design system input](../../design/CANVAS.md#changing-the-design-system), so steps 2 to 6 do not run. Only a local Claude Code session edits the canvas ([`CANVAS.md`](../../design/CANVAS.md)). So a local session that the tech lead starts runs step 7 for this one board.

## Alternatives considered

- **Write the parts of the text area.** `2 * line + 2 * (inset-xs - hairline) + 2 * hairline` also gives 64px. It names the text area's padding and border, but the board and the app then have two formulas for one value. The plan does not use it.
- **Change the app.** The tech lead's answer in **Expected per** does not allow it.

## Files that change

| File                                        | New / changed | What                                                                                      |
| ------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| `design/canvas/project/Map-add-pin.dc.html` | changed       | `loadingField`: the `tall` case loses `+ 2 * var(--border-hairline)`.                     |
| `design/canvas/VERSION`                     | changed       | Line 2, after the read-back of step 7.4.                                                  |
| `design/source/pin-edit-loading.html`       | changed       | The workflow Design: Render snapshots writes it: `min-height: 64px` on Sources and Notes. |
| `design/pin-edit-loading.jpg`               | changed       | The workflow writes it.                                                                   |

No test changes. `e2e/gallery-looks.spec.ts` keeps the 64px check of the `LoadingField · two bars` card.

## Order of work

A local Claude Code session that the tech lead starts runs each step. The session needs a signed-in account.

1. On `bug/B1274-two-bar-board-height`, edit line 53 of `design/canvas/project/Map-add-pin.dc.html`.
2. Run `npm run design:export`. If it fails, stop and publish nothing.
3. Publish `Map-add-pin.dc.html` to the canvas.
4. `list` the canvas. Read back `Map-add-pin.dc.html`. Compare its sha256 with the repo copy. Set line 2 of `design/canvas/VERSION`.
5. Discard the exported `source/` changes. Commit `design/canvas/` alone. Push the branch.
6. Run the workflow Design: Render snapshots once on the branch.
7. Run `npm run design:check`. Open `test-results/design/pin-edit-loading/side-by-side.png`.
8. Run the checks in [Commands](../../AGENTS.md#commands).

## Risks

- **The CI build starts.** No path in _Files that change_ is a hand-back path, so the CI build agent can take the plan. It cannot publish to the canvas. If it runs, it builds nothing, keeps the PR a draft and asks the tech lead for a local session.
- **The board exports other snapshots.** `loadingField` runs only in the loading state of the board (line 109), so only `pin-edit-loading` changes. The workflow commits each snapshot that differs. If it commits another snapshot, the PR lists it.

## Proof

| Acceptance check                                               | Proven by                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. The `design` job passes; the bars are not in the diff image | The `design` job on the PR, and the local `side-by-side.png` of `pin-edit-loading` (step 7) |
| 2. The repo board and the canvas board have the same sha256    | The read-back of step 4, and the workflow run of step 6, named in the PR body               |
| 3. The checks in AGENTS.md › Commands pass                     | Their output in the PR body                                                                 |
| Must not break: the single-bar loading fields                  | The `design` job: the `false` case of `loadingField` does not change                        |
| Must not break: `size.field`                                   | No token changes; `e2e/gallery-looks.spec.ts`: one bar 40px                                 |
| Must not break: the `LoadingField · two bars` card is 64px     | `e2e/gallery-looks.spec.ts`: two bars 64px                                                  |
| Must not break: `TextAreaField` and `PinForm`                  | The diff changes no file under `app/`; their tests in `npm test` and `npm run e2e`          |
| Must not break: #1265, the bar widths `xs`, `s`, `m` and `l`   | The `bar` function of the board does not change; the `design` job                           |
