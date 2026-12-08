# Plan: C1407: Add the count, re-run and findings scripts for the split Review check

- **Spec:** #1407
- **Status:** approved

## Approach

Each script exports `run(args, env, gh, out)` and runs only with `import.meta.main`, as `review-threads.mts` does. Each reads the repo from `GH_REPO` or `GITHUB_REPOSITORY`. A bad PR number or repo prints the usage line and exits 1. Each script imports only Node built-ins and `scripts/` files, so main's copy runs from a sparse checkout with no `npm ci`. The `sparse-imports` test checks the callers that #1406 adds.

1. **Count** (`scripts/review-count.mts <PR number>`):
   - `review-threads.mts` exports `graphql` and `byReviewer`. The count script imports both.
   - It reads every page of `reviewThreads(first: 100, after: $after)`, with `isResolved` and the author of the first comment. This is the query of today's `Fail on open findings` step.
   - It counts each unresolved thread whose first author is `github-actions` with `__typename` `Bot`.
   - A page that has a next page but no cursor fails, with the error text of today's step.
   - Above zero, it prints `::error::The review has open findings: <n> unresolved threads.` and exits 1. At zero, it prints `The review has no open findings.` and exits 0.
   - It reads no issue comment. A failed call prints the error and exits 1.
2. **Re-run** (`scripts/review-rerun.mts <PR number>`):
   - An empty `GH_TOKEN` exits 1. Then `gh` never uses a stored login, and the script uses only the caller's token.
   - It reads `head.sha` from `pulls/<n>`. Then it reads `actions/workflows/claude-code-review.yml/runs?head_sha=<sha>&per_page=1`. The first run is the latest.
   - It reads `actions/runs/<id>/jobs`. The default `filter=latest` gives the latest attempt of each job.
   - It checks the cases in this order. The first case that matches gives the line:

     | Case                            | Line                                                                                |
     | ------------------------------- | ----------------------------------------------------------------------------------- |
     | No run                          | `The PR has no review run for its head commit.`                                     |
     | Run `status` is not `completed` | `The review run for the head commit is in progress.`                                |
     | `Review` is `success`           | `Review is green.`                                                                  |
     | `Review` is not `failure`       | ``Review is `<conclusion or missing>`, not failed, so there is nothing to re-run.`` |
     | `Run Claude` is not `success`   | `Run Claude failed, so a full re-run is necessary.`                                 |
     | Else                            | It calls `POST actions/jobs/<Review id>/rerun`.                                     |

   - Exit codes: 0 after a re-run, 2 with a line from the table, and 1 for a failed call. A failed call prints `The re-run failed: <first line of the error>.` The caller picks where the line goes, and a log-only caller can accept 2.
3. **Findings** (`scripts/review-findings.mts <PR number> <findings file>`):
   - The file holds a JSON array. Each item is an object with a non-empty string `path` and a non-empty string `body`. The script ignores other keys. A type guard does the check, with no package. #1406 tells Claude to write this format.
   - It exits 1 for a missing file, bad JSON or a failed check, and posts nothing.
   - An empty array posts nothing and exits 0.
   - It reads `head.sha` from `pulls/<n>`, and the diff paths with `ghList` on `pulls/<n>/files`.
   - It picks each target before the first post:
     - the finding's `path`, if the diff has it;
     - else the first diff path that matches `PLAN`, which `plan-path.mts` exports;
     - else the first diff path.
   - If the target differs from `path`, the body starts with ``On `<path>`:``, a blank line, then the finding's body.
   - It posts each finding, with no cap: `gh api repos/<repo>/pulls/<n>/comments -f commit_id=<sha> -f path=<target> -f subject_type=file -F body=@-`. The script sends the body on stdin, so no shell and no `@` or `{owner}` magic reads it.
   - The first failed post prints the error and exits 1.

## Alternatives considered

- Zod for the findings schema. Rejected: then main's copy needs `npm ci` in each caller job of #1406.
- One shared thread reader in `review-threads.mts`. Rejected: its `list` stops at a page with no cursor, and the count must fail there.
- Exit 1 for each no-re-run case. Rejected: the respond job of #1406 only logs the line, and an exit 1 makes its job fail.

## Files that change

| File                                        | New / changed | What                               |
| ------------------------------------------- | ------------- | ---------------------------------- |
| `scripts/review-count.mts`                  | New           | Approach 1                         |
| `scripts/review-rerun.mts`                  | New           | Approach 2                         |
| `scripts/review-findings.mts`               | New           | Approach 3                         |
| `scripts/review-threads.mts`                | Changed       | Exports `graphql` and `byReviewer` |
| `scripts/plan-path.mts`                     | New           | Holds `PLAN`                       |
| `scripts/agent-approve.mts`                 | Changed       | Imports `PLAN`                     |
| `scripts/__tests__/review-count.test.ts`    | New           | Proof row 1                        |
| `scripts/__tests__/review-rerun.test.ts`    | New           | Proof row 2                        |
| `scripts/__tests__/review-findings.test.ts` | New           | Proof rows 3 and 4                 |

## Order of work

1. Write each test file with a fake `Gh` that logs its args and input. See each test fail on the behaviour.
2. Export `graphql` and `byReviewer`. Move `PLAN` to `plan-path.mts`.
3. Write the three scripts.
4. Run the checks of the build row in `tests.md`.
5. The tech lead adds `size: accepted` to the PR.

## Risks

- The job names `Run Claude` and `Review` are not on `main` until #1406. The script holds them as constants. #1406 adds a test that ties them to `reviewJob()`.
- Unlikely case: `Review` failed while `Run Claude` was cancelled or missing. The script gives the full re-run line. Likelihood: low, because a cancel stops the whole run. Cost of a fix: one more reason line and test.
- Unlikely case: a PR with more than 3000 files. `pulls/<n>/files` lists only 3000, so the target can be the plan file. Likelihood: low. Cost of a fix: none needed, because the body names the finding's file.

## Proof

| Acceptance check                             | Proven by                                                                                           |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1. Count cases                               | `review-count.test.ts`: each of the seven cases, and no `issues/` call                              |
| 2. Re-run and five reasons                   | `review-rerun.test.ts`: a re-run, each line, a failed call, an empty token                          |
| 3. Findings cases                            | `review-findings.test.ts`: each listed case, with eleven findings for no cap                        |
| 4. Body as a file field                      | `review-findings.test.ts`: `body=@-` in the args, and stdin equals a body with `$(…)` and backticks |
| 5. 100% coverage, `lint:knip` with no caller | `npm test`, `npm run lint:knip`                                                                     |

## Deviations

- `review-findings.mts` `run` takes a fifth argument, `readFile`, so a test reads no real file.
- `PLAN` is in `plan-path.mts`: `agent-approve.mts` imports `lib/design` through `hand-back.mts`.
- `review-threads.mts` exports `byReviewer`, not `REVIEWER`, so the reviewer test has one home.

## Out of scope

- Each file in `.github/`, and each doc and test that #1406 changes.
