# `/refine spec <Spec number>`: for the tech lead

Edit a filed Spec. Do not slice its Intent.

## Estimate

Cap each Spec at `CAP` changed lines. Do not count the paths of `UNCOUNTED`. Both are in `scripts/pr-checks.mts`.

Estimate each Spec from a merged Spec of the same kind:

- Run `npm run spec:size:local -- <PR number>` on the PR of that Spec. Take its test share p and its factor f.
- Write `Estimate: about N lines, measured on <Spec> (#n), tests <p>%, factor <f>`.
- Under the Estimate line, write a table with one row for each part: `Part`, `Code lines`, `Test lines`. Test lines = code lines × p ÷ (100 − p), rounded to 10.
- N is the sum of the table × the factor, rounded to 10. Apply a factor below 1 too.
- If the script prints `no factor`, use 1. Write `no factor` in place of `factor <f>`.
- If no merged Spec has the same kind, write `Estimate: about N lines, no comparable Spec`. Keep the table. Estimate the test lines of each part by hand.
- Ask the tech lead to confirm N before you draft.

## Draft the boxes

Show one heading per box of `.github/ISSUE_TEMPLATE/2-spec.yml`, in order, after the title (`Spec: M0.1 Hello Vercel`). Fill each box as its description says.

Put the Estimate line and its table under Flagged concerns.

Grep each file, board, code and name before you write it into a Spec. Do not take it from a plan, an issue or memory.

Run the check round on _Acceptance checks_.

## Edit a filed Spec

1. Follow Read in [Editing a filed issue](filing.md#editing-a-filed-issue). Stop at a closed Spec.
2. Read its Intent, from the Intent box.
3. Ask only about what the user wants to change, and about what the repo now contradicts.
4. Redraft each box of `2-spec.yml` as _Draft the boxes_ says. Measure the Estimate again as _Estimate_ says. If the Spec changes a [design system input](../../../design/CANVAS.md#changing-the-design-system), read its _Issue text_. Add the two done checks and the Constraint sentence to _Acceptance checks_.
5. Keep each answered decision with its Answer line. If the change contradicts an answered decision, add a new decision that cites it. If an answer changes the body, rewrite each earlier option line that now contradicts the body. Keep its Answer line.
6. Run the check round on _Acceptance checks_.
7. Follow Write in [Editing a filed issue](filing.md#editing-a-filed-issue).
