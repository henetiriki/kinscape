# Plan: C1881: Lock the canvas and the design system artifact until the pull request merges

- **Spec:** #1881
- **Requirement IDs:** none: a process Chore.
- **Status:** approved

## Approach

The lock is the label `canvas-lock` on the pull request. A new section "Locking the canvas" in `design/CANVAS.md` holds the steps and the rules. The other files only link to that section or agree with it.

- `scripts/github/labels.sh` gets the label, with a comment line that names its owner and the section.
- `design/CANVAS.md` gets the section after "Syncing the canvas". It has the five steps (L.1 to L.5, D2) and the rules **Release** and **Blocked**. Step 4 of Changing the design system and S.1 link to it. The "Who" list adds the restore of L.5.
- L.2 and L.3 read the labels of all open pull requests with `gh pr list --state open --json number,labels --limit 200`, with no `--label` filter.
- L.5 finds the closed pull requests with the lock as D3 says, with `--search "is:unmerged"` added (see Deviations). It reads the files of each with `gh api repos/{owner}/{repo}/pulls/<n>/files --paginate`. It publishes the `git show origin/main:<path>` text of each changed file under `design/canvas/project/` outside `ds/`. It sets each file that `origin/main` lacks to `null`.
- The new section links to no file of `.claude/`. `scripts/doc-links.mts` fails on a link cycle, and `scope.md` and the publish skill link to `CANVAS.md` already.
- `pull-requests.md`, `scope.md` and the publish skill are hand-back paths. The tech lead builds them in a local session.

## Decisions

**D1 · Word budgets of the two rule files** · Decides: Tech lead

The Chore raises only the budget of `design/CANVAS.md`. An estimate gives about 30 words left in `pull-requests.md` (budget 620) and about 20 in `scope.md` (budget 950). The estimate is `wc -w` less the list marks and the table pipes. If an edit passes the budget of its file, what does the build do?

- **A.** Raise the limit of that file in `scripts/word-count.mts` and `scripts/__tests__/word-count.test.ts` to the new count. The local session that builds the rule file makes this edit on the same branch.
- **B.** Shorten other text in the same file to fit. This changes rules that the Chore does not name.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · Names of the lock steps** · Decides: Tech lead

The Chore numbers the steps 1 to 5. Its text says "go to step 4" and "the restore of step 5". In `design/CANVAS.md`, "step 4" already means step 4 of Changing the design system.

- **A.** Name the steps L.1 to L.5, as S.1 to S.7 name the steps of Syncing the canvas. Each reference says L.4 or L.5.
- **B.** Number the steps 1 to 5. Each reference outside the section says "step 5 of Locking the canvas". This costs about 10 more words.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · How L.5 finds a closed pull request with the lock** · Decides: Tech lead

L.2 uses no `--label` filter, because the search index can lag. The Chore does not say how L.5 finds the closed pull requests. `gh pr list --state closed` also lists merged pull requests, so L.5 keeps only those with no `mergedAt`.

- **A.** Run `gh pr list --state closed --label canvas-lock --json number,labels,mergedAt`. The index lag can hide a pull request that closed a short time before. The next session then restores its files.
- **B.** Run `gh pr list --state closed --json number,labels,mergedAt --limit 200` with no filter. This misses a closed pull request with the lock that is older than the last 200.
- **C.** Run both, and restore each pull request that one of them lists. This costs one more command and about 15 more words.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- A repo variable or a lock file on the canvas: the Chore's Why and Constraints exclude both.
- A link from the new section to `scope.md` or `pull-requests.md`: `scripts/doc-links.mts` fails on the cycle.

## Files that change

`.claude/rules/**` and `.claude/skills/**` are hand-back paths, so `claude-hand-back.yml` adds `hand-back`.

| File                                            | Origin     | New / changed | What                                                                                                                                                                           |
| ----------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/github/labels.sh`                      | planned    | changed       | Add `canvas-lock\|D93F0B\|This PR published to the canvas. No other PR publishes until it merges`, after `ready-after-render`, with a comment line that names the section      |
| `design/CANVAS.md`                              | planned    | changed       | New section "Locking the canvas" (L.1 to L.5, **Release**, **Blocked**). A link before step 4.1 and before S.1. "Who" covers the L.5 restore, with a `null` for a deleted file |
| `scripts/word-count.mts`                        | planned    | changed       | Raise the `design/CANVAS.md` limit from 1890 to the new count, rounded up to the next 10. D1 can add the two rule files                                                        |
| `scripts/__tests__/word-count.test.ts`          | planned    | changed       | The same limits in the `budgetFor` table                                                                                                                                       |
| `.claude/skills/publish-design-system/SKILL.md` | planned    | changed       | Hand-back. Step 3.1 links to Locking the canvas                                                                                                                                |
| `.claude/rules/topics/pull-requests.md`         | planned    | changed       | Hand-back. In the draft-state table, the `build-local` row and the local skills of the fix review and resolve conflict rows add and remove only `canvas-lock`                  |
| `.claude/rules/topics/scope.md`                 | planned    | changed       | Hand-back. The design-system rule: a local session that the lock blocks leaves the PR a draft                                                                                  |
| `scripts/__tests__/load-agent-files.test.ts`    | additional | changed       | Two assertions match the labels cell of the fix review and resolve conflict rows of the draft-state table. They now match the added `canvas-lock` text                         |

## Order of work

1. CI build: `scripts/github/labels.sh`.
2. CI build: the section, the two links and the "Who" change in `design/CANVAS.md`.
3. CI build: run `npm run words`. Set the `design/CANVAS.md` limit in `scripts/word-count.mts` and its test.
4. Local session (tech lead): the publish skill, `pull-requests.md` and `scope.md`. If a file passes its budget, follow D1.
5. Both: run the checks of the run. `npm run words` and `npm test` pass.
6. After the merge, the tech lead runs `./scripts/setup-github.sh`, then `./scripts/check-github.sh`.
7. After the label exists, a local session runs L.1 to L.5 on a pull request for each trial case, and stops before the first publish. It records each result in a comment on #1881.

No step of Changing the design system runs: the Chore changes no design system input.

## Risks

- `scripts/__tests__/rule-copies.test.ts` fails if `design/CANVAS.md` holds a sentence of a topic file. Word the **Blocked** rule and the draft-state text apart from the sentences of `scope.md` and `pull-requests.md`.
- `scripts/__tests__/plan-rule-citations.test.ts` reads `design/CANVAS.md`. Write no "rule" with a number after it.
- A label event starts `ci-pr-checks.yml` (`labeled`, `unlabeled`) and cancels the older run of the PR. `scripts/pr-checks.mts` reads only `size: accepted`, so the result does not change. The `labeled` runs of `claude-fix-review.yml` and `claude-resolve-conflict.yml` skip on the label name.
- Unlikely case: a closed pull request published a board that its last commit no longer changes. L.5 then does not restore that board. Likelihood: low, because step 4.5 publishes the boards of the branch. Fix: compare each board on the canvas with `main`, at the cost of a full read of the canvas in each session.
- Trial cases 3 and 4 need a merged pull request and a closed, unmerged pull request with the label. The tech lead can add the label to the merged PR of this Chore, and to a throwaway draft PR that it then closes. The throwaway PR changes one board in the repo only, so L.5 lists a file and publishes nothing before the stop.

## Proof

| Acceptance check                                                                  | Proven by                                                                   |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `design/CANVAS.md` has "Locking the canvas" with the five steps and the two rules | Review of the diff                                                          |
| Step 4, S.1 and step 3.1 link to the section                                      | Review; `scripts/doc-links.mts` in `npm test` fails on a missing anchor     |
| `pull-requests.md` and `scope.md` agree with the section                          | Review of the hand-back rows                                                |
| `npm run words` and `npm test` pass                                               | The two commands, in the Evidence                                           |
| The "Labels" line of `./scripts/check-github.sh` passes                           | The tech lead, after `./scripts/setup-github.sh`, after the merge           |
| The four trial cases                                                              | A local session after the label exists; a comment on #1881 with each result |

## Out of scope

- A script or a test that runs the lock steps: the Chore asks for doc steps only.
- A CI run that reads, adds or removes `canvas-lock`.

## Deviations

- Big: `scripts/__tests__/load-agent-files.test.ts` needs two changed assertions. The draft-state rows of the fix review and resolve conflict roles no longer end in "Never changes them". The plan did not list the test.
- Big: `design/CANVAS.md` grew to 2204 words, not by about 100. Its limit is 2210.
- Big: the review found that D3 option A lists only the 30 newest closed pull requests, and merged ones keep the label. The tech lead chose to add `--search "is:unmerged"` to the L.5 command. The D3 box is unchanged. The tech lead also chose a paginated `gh api` call for the files of a closed pull request, because `gh pr view --json files` returns at most 100.
- L.1 stops a session that has no `Artifact` tool, and step 3.1 of the publish skill checks the tool before the lock. S.1 and 3.1 run L.1 to L.5. L.3 puts its condition first. This fixes three review findings.
- No rule file passes its budget, so D1 needs no edit to `scripts/word-count.mts` for them.
