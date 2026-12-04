# Plan: C1314: Each rule lives in one topic file that every agent loads whole

- **Spec:** #1314
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

One rule lives in several files today (`fix-review.md:23` and `resolve-conflict.md:22` restate the failing-tests rule of `plans/BUILD.md`). A local session moves each kept rule to one home, and makes every agent load that home whole.

**Homes.**

- Seven topic files in `.claude/rules/topics/` (D3). Claude Code loads each one whole, and claude-code-action restores `.claude/` from `main`. `docs/security.md` and `docs/writing.md` move there too.
  - `tests.md`
  - `code.md`
  - `git.md`
  - `pull-requests.md`
  - `plans.md`
  - `scope.md`
  - `data.md`
- Shared files in `.github/agent/`:
  - `shared-ci.md` (D2): `rules.md` without line 12 (goes to `data.md`) and line 13 (goes to `plans.md`).
  - `shared-spec-checks.md`, renamed from `spec-checks.md`.
  - `shared-local-pr.md`: steps 1 to 5 and "Rules for every step" of `build-local`.
  - `shared-evidence.md`: the `## Facts` part of `refine/evidence.md`.
- Role files and skills keep their steps and role-only rules.

**Anchor ids stay.** `plans/BUILD.md#failing-tests` becomes `.claude/rules/topics/tests.md#failing-tests`, so each link changes only its path. The homes of the anchors:

| Topic file         | Anchors and sources                                                                                                                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests.md`         | `test-first`, `failing-tests`, `test-quality`. Also `v8 ignore`, 100% coverage, `__tests__`, and one table of the checks that each run runs (`build.md:17,32`, `fix-review.md:30`, `resolve-conflict.md:20`, review, local) |
| `code.md`          | the smells, placement, `pattern-table` and `scale` sections of `docs/code-rules*`                                                                                                                                           |
| `git.md`           | branches, worktrees (local), no `--no-verify`, merge and never rebase or force-push (`fix-review.md`, `resolve-conflict.md`), and the commit format from the log (done check 9)                                             |
| `pull-requests.md` | `small-departures`, `big-departures`, `ready-check`, the title and body, and one table of who may change the draft state, labels and reviewers                                                                              |
| `plans.md`         | `item-types`, `related-issues`, the pattern and design files, `plan-pr-flow`, Decisions, the read lists of `AGENTS.md` › Plans, and plan-mode approval (`CLAUDE.md:7`)                                                      |
| `scope.md`         | `stale-facts`, `too-big`, `hand-back`, `design-system`, `missing-components`, unlikely cases (one row for each role), and "build only from a ready label"                                                                   |
| `data.md`          | the Data rules, untrusted text, and the comment author filter, with its exceptions: `build-local` adds `kinscape-agent`, `fix-review` reads `github-actions`, and review reads every thread                                 |

**Conditions.** A rule that differs by run gets "In CI", "In a local session" or a table row that names the role. `review-code.md:45` ("Stale facts" of a doc) differs from the `stale-facts` anchor, so it stays role-only.

**Loading.**

- `main_files` of build, fix review and resolve conflict, and the review load and copy steps: drop the code-rules files. The topic files need no entry (D3).
- `agent_files`: `shared-ci.md` replaces `rules.md`. Plan and unblock add `shared-evidence.md`.
- D1: the `SessionStart` hook of `.github/agent/settings.json` restores every `CLAUDE.md` import and each pattern file from `origin/main`, not only `AGENTS.md`. It fixes the disk copies, which a run reads later. `resolve-conflict.md` clears the marks of the same list before its merge.

**Guards.**

- `scripts/rule-imports.mts`: a pure function lists each `CLAUDE.md` import that a `main_files` list, the review copy loop or the hook lacks. `load-agent-files.test.ts` runs it on each workflow and on a broken fixture.
- `scripts/rule-copies.mts`: it splits each topic file into sentences of 8 or more words, without link targets. It returns each sentence that one of these files also holds:
  - a role file, a shared file or a skill
  - `AGENTS.md`
  - `docs/how-we-work.md`
  - `docs/building.md`
  - `design/CANVAS.md`
  - `.github/pull_request_template.md`

  A test runs it on the repo and on a broken fixture.

- `review-code.md` gets a line that flags a line that restates or contradicts a topic file.

**Mapping.** Three subagents map the row tables of #1311, #1313 and #1315 to the new homes. The PR posts one comment for each table.

## Decisions

**D1 · How respond loads main's topic files** · Decides: Tech lead

**Answer: A** (Tech lead). Tag mode fetches the PR branch after the copy step (`load-agent-files.test.ts:833`), so it overwrites the respond `main_files` copies.

- **A.** The `SessionStart` hook restores every `CLAUDE.md` import from `origin/main`. Done check 10 changes. Cost: the hook string pin changes.
- ~~**B.** Add `main_files` to `claude-respond.yml`, and check a live run.~~

**D2 · Where the CI sandbox rules go** · Decides: Tech lead

**Answer: A** (Tech lead). A topic file loads in each local session and in review, where those rules are false.

- **A.** `rules.md` becomes `.github/agent/shared-ci.md`, which only the CI roles load. The issue keeps seven topic files. Items 1 and 3 of What to change, and done checks 1 and 2, change.
- ~~**B.** A `ci.md` topic file with an "In a CI run other than review" line.~~

**D3 · Where the topic files live** · Decides: Tech lead

**Answer: A** (Tech lead). Two `claude -p` canaries showed that the `CLAUDE.md` imports load before a `SessionStart` hook runs, and that each `.claude/rules/` file with no `paths:` loads whole, in a subfolder too.

- **A.** `.claude/rules/topics/`. claude-code-action restores `.claude/` from the base branch before Claude starts, so each run reads main's topic text. `CLAUDE.md` does not import them. Done checks 1 and 2 change.
- ~~**B.** Keep `docs/rules/`, and have respond read each file with `git show origin/main:<path>`.~~
- ~~**C.** Keep `docs/rules/`, and file a Chore for respond.~~

## Files that change

| File                                                                                                                                                                                                                                                                                                                                                             | New / changed         | What                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/rules/topics/{tests,code,git,pull-requests,plans,scope,data}.md`                                                                                                                                                                                                                                                                                        | new                   | The rules from the mapping                                                                                                        |
| `.github/agent/shared-{ci,spec-checks,local-pr,evidence}.md`                                                                                                                                                                                                                                                                                                     | new (two by `git mv`) | Shared rules and steps                                                                                                            |
| `.github/agent/{build,fix-review,resolve-conflict,respond,refresh,review,review-code}.md`, `.claude/skills/**/*.md`                                                                                                                                                                                                                                              | changed               | Keep steps and role-only rules. Fix links                                                                                         |
| `plans/BUILD.md`, `plans/README.md`, `docs/code-rules.md`, `docs/code-rules/`, `.github/agent/rules.md`, `.claude/rules/code-rules-*.md`                                                                                                                                                                                                                         | deleted               |                                                                                                                                   |
| `AGENTS.md`, `CLAUDE.md`                                                                                                                                                                                                                                                                                                                                         | changed               | Map, Source of truth, Commands, the precedence sentence, links. Imports                                                           |
| `docs/how-we-work.md`, `docs/building.md`, `design/CANVAS.md`, `.github/pull_request_template.md`, `plans/TEMPLATE.md`                                                                                                                                                                                                                                           | changed               | Links in place of restated rules                                                                                                  |
| `design/DESIGN.md`                                                                                                                                                                                                                                                                                                                                               | changed               | Line 7 links `.claude/rules/topics/scope.md#hand-back`                                                                            |
| `docs/README.md`, `docs/glossary.md`, `.github/CODEOWNERS`, `.github/ISSUE_TEMPLATE/*.yml`                                                                                                                                                                                                                                                                       | changed               | New homes                                                                                                                         |
| `.github/workflows/claude-{build,fix-review,resolve-conflict,code-review,respond,plan,unblock,hand-back}.yml`                                                                                                                                                                                                                                                    | changed               | Lists, the copy loop, prompts and comments                                                                                        |
| `.github/agent/settings.json`                                                                                                                                                                                                                                                                                                                                    | changed               | The hook (D1)                                                                                                                     |
| `eslint.config.mjs`, `scripts/agent-approve.mts`, `scripts/denial-audit.mts`, `scripts/hand-back.mts`, `scripts/pattern-files.mts`, `scripts/plan-new.mts`, `scripts/pr-checks.mts`, `scripts/doc-links.mts`, `scripts/word-count.mts`, `scripts/types.ts`                                                                                                       | changed               | Messages, comments, `HAND_BACK`, the allowlist, budgets, the `Copy` type                                                          |
| `scripts/rule-imports.mts`, `scripts/rule-copies.mts`, `scripts/__tests__/rule-imports.test.ts`, `scripts/__tests__/rule-copies.test.ts`                                                                                                                                                                                                                         | new                   | The guards                                                                                                                        |
| `scripts/__tests__/agent-settings.test.ts`, `scripts/__tests__/hand-back.test.ts`, `scripts/__tests__/load-agent-files.test.ts`, `scripts/__tests__/pattern-files.test.ts`, `scripts/__tests__/plan-rule-citations.test.ts`, `scripts/__tests__/refine-skill.test.ts`, `scripts/__tests__/test-modifiers-config.test.ts`, `scripts/__tests__/word-count.test.ts` | changed               | Pins that name moved text, files or anchors. `plan-rule-citations` reads `.claude/rules/topics/` and resolves sibling links there |

## Order of work

1. Branch from `origin/main` with `--no-track`. Commit this plan as `plan(C1314): approved by @henetiriki`.
2. After a yes from the tech lead, edit #1314 for D1 and D2. Post the change comment.
3. Run the three mapping subagents in parallel. Merge their rows in the scratchpad. Ask the tech lead about each row with no clear home.
4. Write the topic and shared files. Delete the moved lines from the role files and skills.
5. Delete the old files with `git rm`. Fix each reader that `git grep` finds outside the plan files.
6. Change the loading files, `HAND_BACK`, CODEOWNERS and the hook.
7. Write the two guards test first: see each fail on its broken fixture.
8. Fix the pinned tests. Set each new or changed budget to `ceil(count × 1.15 / 10) × 10`.
9. A fresh subagent compares each topic file with its mapping rows and the old text, and reports each change of meaning. Fix each one.
10. Run the design system steps 2 to 6 in this session (no board shows `DESIGN.md:7`).
11. Run the checks in `AGENTS.md` › Commands. Record both word totals.
12. Show the diff and the totals. When the tech lead says so, do these steps:
    1. Push.
    2. Open the PR with `size: accepted`.
    3. Post the mapping comments.

## Risks

- **Meaning drift.** A merge of two texts can change a rule. Step 9 and the mapping rows catch it, and the review reads the rows.
- **No CI review.** The PR edits `claude-code-review.yml`, so the review does not run. Main also lacks the topic files until the merge, so the action's restore of `.claude/` removes them in each CI run on this PR. The tech lead reviews, and a local `/code-review` runs before the PR is ready.
- **Open PRs at merge.** Their links to deleted files fail `doc-links`. A merge of `main` fixes it.
- **Hook failure.** If a `CLAUDE.md` import is missing on `main`, the hook's checkout fails, and the hook does not restore `AGENTS.md` either. The import-list guard keeps the hook list equal to the imports.
- **Unlikely case: a nested `CLAUDE.md`.** A PR can add `docs/CLAUDE.md`, which loads when an agent reads that folder. A team member must start the run, and every folder has this exposure. A fix is one copy-step line that deletes each nested `CLAUDE.md` that `main` lacks. The tech lead decides.
- **Size.** Over the line cap: `size: accepted` (Constraint 1).

## Proof

| Acceptance check                                                | Proven by                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1. Seven topic files with budgets                               | `npm run words`; `word-count.test.ts`                              |
| 2. Claude Code loads them; `CLAUDE.md` imports only `AGENTS.md` | `plan-rule-citations.test.ts` (the folder); `rule-imports.test.ts` |
| 3. Precedence sentence and links                                | `load-agent-files.test.ts` pin                                     |
| 4. No reference to a deleted file                               | `git grep` output in the PR; `doc-links.test.ts`                   |
| 5. Import-list and copy tests fail on a fixture                 | `rule-imports.test.ts`, `rule-copies.test.ts`                      |
| 6. Restate-or-contradict check                                  | `load-agent-files.test.ts` pin on `review-code.md`                 |
| 7. One mapping row for each kept rule                           | The PR comments                                                    |
| 8. Total words drop                                             | Both totals in the PR body                                         |
| 9. Commit format                                                | `git.md`; compared with `git log --format=%s origin/main`          |
| 10. The hook restores each import (D1)                          | `load-agent-files.test.ts` runs the hook in a temporary repo       |
| 11–13. Design system steps, sha256, "No snapshot changed"       | The step output in the PR                                          |
| 14. Checks pass                                                 | Output in the PR                                                   |

## Out of scope

- `docs/patterns/` (Constraint 3), the pinned actions and `claude-run.yml` (Constraint 4), and old plans (Constraint 7).
- A change of meaning: each one is a "Big:" line and a question to the tech lead.

## Deviations

- Step 3: the mapping marked 24 rows unclear. The session gave each one a home with no change of meaning. The PR comments list each home.
- Step 9: the drift check found 9 changes of meaning. Each one has its old condition again:
  - test first
  - both departure rules
  - checks for every run
  - the unlikely-case rows
  - stale facts
  - Chore filing
  - the design-system question
  - the STE check before a post
  - the review's comment filter
- `AGENTS.md`: a CI role name in a topic file also covers its local skill, and a respond run that builds counts as a build. These keep the reach that `build.md` and `fix-review.md` gave their rules.
- `scripts/doc-links.mts`: the `ALLOWLIST` entry for the rule-file cycle gains the topic files, `refresh.md`, `review.md` and `shared-spec-checks.md`, because the topic files link each other.
- `scripts/types.ts` holds the `Copy` type of `rule-copies.mts`, as the lint rule asks.
- Word totals: 14,830 before, 14,822 after (34 files before, 37 after).
- Step 10: `design/DESIGN.md:7` is not in the bundle. After `npm run design-system`, the publish script listed only the index, and each artifact file had the bundle's sha256. The session sent nothing, so steps 4 and 5 had no input. The canvas copy already matches (done check 12).
- The local `/code-review` found 8 issues. The session fixed each one:
  - The hook marks only tracked imports and excludes the rest.
  - `shared-ci.md` forbids an edit to a marked file.
  - A CI build stays a draft on a design system input.
  - `HAND_BACK` lists the two new shared files.
- A second review ran five agents: code, plan, rule meaning, STE and security. The session fixed each finding:
  - The tech lead decided that the hook also restores `docs/patterns/*`, and that `HAND_BACK` lists `shared-ci.md`.
  - The rule-meaning fixes: unlikely cases in any other run, plan answers in `build-local` and `fix-review-local` only, merge commits, the unblock refresh checks, the stale-facts steps, the draft-state lead-in and the review row of the comment filter.
  - The guards: `rule-copies` ignores emphasis and a final stop, a new topic file has a catch-all budget and a citation test, and a test pins the `data.md` anchors.
  - The STE fixes: 70 lines in 27 files.
- `design/CANVAS.md` did not change: it restates no topic rule (`rule-copies.test.ts`).
- `build-local` and `fix-review-local` read `shared-local-pr.md` in their first paragraph, not in a step 1, because they have no numbered steps.
- `npm test` with coverage and `npm run e2e` did not run in the session: the sandbox denies the main checkout's `package.json` and Chromium. All `scripts/` tests pass; CI runs the rest.
- D3 moved the topic files to `.claude/rules/topics/`. `CLAUDE.md`, the `main_files` lists, the review copy loop, `HAND_BACK` and CODEOWNERS drop them, because `.claude/` covers them. The copy guard, the citation test and the budgets read the new folder.
- The tech lead moved `docs/security.md` and `docs/writing.md` into `.claude/rules/topics/` too, so a respond run also reads main's copies.
- The hook checks out with `--ignore-skip-worktree-bits`: a build's copy step marks the pattern files first, and a plain checkout refuses a marked path. A test showed it.
