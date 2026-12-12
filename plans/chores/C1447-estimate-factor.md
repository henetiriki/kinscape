# Plan: C1447: The Spec Estimate scales by the comparable Spec's overrun

- **Spec:** #1447
- **Status:** approved

## Approach

`scripts/spec-size-local.mts` keeps its one output line and adds the factor at the end:

- `1,589 counted lines, 1,001 test lines, test share 63%, factor 1.82`
- `…, test share 52%, no factor`

After the files call, the script makes two more calls through the same `localGh` adapter. Both call shapes are in `scripts/gh-fetch.mts` now:

1. `api repos/{owner}/{repo}/pulls/<n>` gives the PR body.
2. `issue view <number> --json body,issueType` gives the body and the Type of the closed issue.

The script finds the closed issue from the `Closes #n` lines of the PR body. The Closes check of `scripts/pr-checks.mts` reads the same lines. That check gets a new export, `closedNumbers(body)`, and both scripts import it. If the body holds no `Closes #n` line, or more than one number, or the issue Type is not `Spec`, the script prints `no factor`.

The factor is the counted lines ÷ N, with `toFixed(2)`. The script first divides N by the `factor <f>` of the same Estimate line (see Deviations). N is the number in the first `Estimate: about N lines` match of the Spec body. N can hold commas (`1,200`). A body with no such match gives `no factor`.

A failed PR call or issue call goes to the `catch` that the files call uses now: the script prints the message and returns 1.

The tech lead changes `.claude/skills/refine/spec.md` › Estimate in a local session, because it is a hand-back path. These are the new rules:

- Run `npm run spec:size:local -- <PR number>` on the PR of the comparable Spec. Take its test share p and its factor f.
- Write `Estimate: about N lines, measured on <Spec> (#n), tests <p>%, factor <f>`.
- N is the sum of the table × the factor, rounded to 10. Apply a factor below 1 too.
- With `no factor`, use 1, and write `no factor` in place of `factor <f>`.

The `no comparable Spec` line does not change: it has no measured PR, so it has no factor. The anchor `#estimate` stays, so the link of `slice-intent.md` step 1 still works.

## Alternatives considered

- GraphQL `closingIssuesReferences` in place of the body lines. Rejected: the Closes check already says that each PR body holds exactly one `Closes #n` line, so the two scripts then agree.
- A second output line for the factor. Rejected: the counted line then needs a second `console.log`, and the acceptance check reads one result.

## Files that change

| File                                        | New / changed | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/pr-checks.mts`                     | Changed       | Export `closedNumbers(body): string[]`, the unique numbers of the `Closes #n` lines, after `withoutComments` removes the comments. `closes` uses its `length` and its first item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `scripts/spec-size-local.mts`               | Changed       | `estimateOf(body)` parses N. `closedSpec(gh, pr)` reads the PR body and the issue, and gives the Spec body or `undefined`. `run` prints the counted line with `, factor <f>` or `, no factor`. The header comment names the factor and this plan.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `scripts/__tests__/spec-size-local.test.ts` | Changed       | The fake `exec` answers three calls: the files call, the PR call and the issue call. Its `expect(args).toContain('…/pulls/1285/files')` changes to a route by the arguments. The #1285 test expects `, no factor` at the end. New tests use the #1442 file list (31 rows, from `gh api`). A body with `Closes #1415` and a Spec with `Estimate: about 875 lines` print the line of check 1. An Estimate of `2,000` on 1,000 counted lines prints `factor 0.50`. An Estimate line with `factor 2.50` prints the factor over the raw table. A Chore, a Spec with no Estimate line and a body with no `Closes` line print `no factor`. A failed PR call prints its message. |
| `.claude/skills/refine/spec.md`             | Changed       | Local session. The Estimate rules of _Approach_.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `scripts/__tests__/refine-skill.test.ts`    | Changed       | Local session, with `spec.md`: CI restores main's `spec.md`, so a CI build of this row fails. The Estimate test also expects `tests <p>%, factor <f>`, `× the factor`, `rounded to 10`, `below 1` and `` `no factor` ``.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

`pr-checks.test.ts` runs with no change: `closes` gives the same lines.

## Order of work

1. Test first: write the `spec-size-local.test.ts` changes. See the #1442 test fail on the missing `factor 1.82`, not on an import error.
2. `pr-checks.mts`: export `closedNumbers`. Run `pr-checks.test.ts`.
3. `spec-size-local.mts`. Run `spec-size-local.test.ts`.
4. Run all of AGENTS.md › Commands but `npm run e2e`.
5. The CI build leaves the `spec.md` and `refine-skill.test.ts` rows for a local session. The PR gets `hand-back`.
6. Local session (tech lead):
   1. Write the `refine-skill.test.ts` change. See it fail on the text.
   2. Change `spec.md` › Estimate.
   3. Run `npm run spec:size:local -- 1442`. Paste the output in the PR Evidence.
   4. Run `npm test` and `npm run words`.

## Risks

- **Unlikely case:** an Estimate line of `about 0 lines` prints `factor Infinity`. No Spec body holds one, and the refine skill never writes one. A fix is one guard and one test.
- **Unlikely case:** a PR body with two `Closes #n` lines prints `no factor`. The Closes check fails each such PR, so no merged PR has one. A fix is a choice of the Spec among the numbers.
- The Estimate of a Spec can change after its PR merges, as in #1416. The script reads the current body, as the Chore says, so a later edit changes the factor.

## Proof

| Acceptance check                                                        | Proven by                                                                                                                              |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1. `spec:size:local -- 1442` prints 1,589, 63% and `factor 1.82`        | The #1442 test in `spec-size-local.test.ts`; Order of work step 6.3, in the PR Evidence                                                |
| 2. An Estimate above the counted lines prints a factor below 1          | The `2,000` test in `spec-size-local.test.ts`                                                                                          |
| 3. No closed Spec, or no Estimate line, prints `no factor`              | The three `no factor` tests in `spec-size-local.test.ts`                                                                               |
| 4. `/refine spec` writes the factor, and N is the table × f, to 10      | The Estimate test in `refine-skill.test.ts`                                                                                            |
| 5. `npm test` passes at 100% coverage                                   | `npm test` output in the PR                                                                                                            |
| 6. `npm run words` passes                                               | `npm run words` output in the PR                                                                                                       |
| 7. Each check of AGENTS.md › Commands passes                            | The output of each check in the PR                                                                                                     |
| Constraints: hand-back path; `slice-intent.md` unchanged; fetch adapter | `spec.md` in step 6; `git diff --stat origin/main` names no `slice-intent.md`; `spec-size-local.mts` imports only `localGh` for GitHub |

## Deviations

- Big: `estimateOf` divides N by the `factor <f>` of the same Estimate line, so the factor measures the overrun of the raw table. Without it, the factor alternates between about 1.0 and about 1.8 from Spec to Spec. The tech lead decides whether `spec.md` keeps the `factor <f>` text that the script now reads.
- `pr-checks.mts` also exports `readIssue(gh, number, fields)`. `closes` and `closedSpec` both use it, so the `gh issue view` call and the issue type have one home.
