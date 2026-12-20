# Plan: C1216: Name the denied commands in the agent prompts

- **Spec:** #1216
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

The CI agent learns each denied command from a denial. A local session adds one line that names those commands to each prompt file that a run loads. This draft uses the recommended option of D1 to D3.

**Why the hook denies `grep` so often.** The Claude Code of the CI runs has no Grep or Glob tool. Plan run [50674086509](https://github.com/henetiriki/kinscape/actions/runs/50674086509) (`settings.json`) lists neither. Its system prompt warns against `cat`, `head`, `sed` and `awk` in Bash, but not against `grep`. So the agent tries `grep`, and the hook denies it (D2).

**The line.** It goes in two files (D1):

- `.github/agent/shared-ci.md`: a bullet after the bullet at line 6. Plan, build, respond, fix review, resolve conflict and the unblock refresh load it (`claude-*.yml` › `agent_files`, `claude-unblock.yml:102`).
- `.github/agent/review.md` › `## Commands`: the code review loads only `review.md` and `review-code.md` (`claude-code-review.yml:81`).

Draft text for `shared-ci.md`:

> The settings deny `grep`, `cat`, `head`, `sed` and `git -C`. Use no pipe (`|`) and no redirect (`>`). Search with `git grep`. In `node_modules`, add `--no-index`. Read a file, or an output that the run saved, with Read. In `gh api graphql`, give the query inline as `-f query='…'`. Separate its arguments with a space, not a comma.

`review.md` gets the same line with "not from a file" after the query form. It omits `--no-index`: `review-settings.json` denies `Bash(git * --no-index*)`.

**The hook.** With D2 A, no hook row changes. The `grep` reason already names `git grep`.

**The step 3 examples.** This plan run ran each example with `settings.json`:

| Example                                                              | Result in this run                                                                                       | Cause                                                                                                                                                                                   | Read form                                                                                     |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `git grep -L -E "(^\|[^.a-zA-Z])…" -- "*.test.ts" …`                 | Ran. It listed two files. No denial.                                                                     | Not found (D3). The audit's row says `settings.json: allowed by Bash(git:*)`.                                                                                                           | The same command.                                                                             |
| `gh api graphql -f query='query{repository(owner:"…",name:"…"){…}}'` | Denied with the reason `Brace expansion`. The hook gave no reason, and `Bash(gh api:*)` allows the call. | The built-in Bash check of Claude Code reads `{…,…}` as brace expansion, also inside single quotes. No allow rule skips it.                                                             | The same query with a space in place of each comma ran. GraphQL reads a comma as white space. |
| `gh pr diff 1504 --repo … > /tmp/pr.diff; wc -l /tmp/pr.diff`        | Not run: `shared-ci.md` forbids scratch files.                                                           | `wc` has no allow rule in `review-settings.json`, and an unmatched command is denied in CI. The audit's row says "A chained part was denied". Whether `>` alone is denied: Not checked. | `gh pr diff <n>` alone. Claude Code saves a long output, and Read reads it.                   |

No settings change lets a denied form run, so the line names each read form. The build reruns the GraphQL and `gh pr diff` examples with `review-settings.json` in a local session (`claude -p --settings .github/agent/review-settings.json`). It records each result here.

**`refresh.md`.** With D1 B, it does not change.

## Decisions

**D1 · The line in `refresh.md` repeats `shared-ci.md`** · Decides: Tech lead

The Chore puts the line in `refresh.md` for the unblock refresh. On `main`, each run that loads `refresh.md` loads `shared-ci.md` first: the plan run (`claude-plan.yml:73`) and the unblock refresh (`claude-unblock.yml:102`). So each of these runs would read the line twice.

- **A.** Add the line to `refresh.md` too, as the Chore says. Cut about 45 words of `refresh.md` to keep its 616-word budget, with no rule change. The tests in `load-agent-files.test.ts:1171-1251` and `refine-skill.test.ts:246` fix much of its text.
- **B.** Add the line to `shared-ci.md` and `review.md` only. The Chore drops `refresh.md` from step 1, from the first done check and from the budget done check. `refresh.md` does not change.
- **Other:** your own.

**Answer: B** (@henetiriki)

**D2 · The CI runs have no Grep tool** · Decides: Tech lead

The Chore tells the agent to search with the Grep tool, and the hook reason names it first. Plan run [50674086509](https://github.com/henetiriki/kinscape/actions/runs/50674086509) lists no Grep or Glob tool. The Claude Code doc on permissions says that Claude makes "a best-effort attempt" to apply `Read` rules to Grep and Glob. Not checked: CI denies WebFetch, so this run did not read the doc.

- **A.** Name `git grep` only, and `git grep --no-index` for `node_modules` in `shared-ci.md`. `git grep --no-index -n -F disableBail -- node_modules/@stryker-mutator/core/dist/src/stryker-cli.js` ran in this run. No hook row changes. The Chore drops the Grep tool from step 1, step 2, the first two done checks and the Grep Constraint. The "no `Grep` row" done check stays.
- **B.** Name the Grep tool, as the Chore says. Each call fails as an unknown tool. The audit reads only `permission_denials` (`agent-transcript.mts:218`), so it does not show these failures.
- **C.** Turn on the Grep tool in CI with a Claude Code setting, if one exists, then do as the Chore says. The build first finds the setting and the doc sentence on `Read` rules. This adds a tool to every run.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · The `git grep -L` example does not reproduce** · Decides: Tech lead

The Chore wants the cause of each step 3 example. The `git grep -L -E …` example ran with no denial in this plan run, with `settings.json`.

- **A.** In the local session, rerun it with `review-settings.json`. If it runs, record "does not reproduce", with the Claude Code version and the settings file. The line names no form for it.
- **B.** Leave the Chore open until a run shows the denial again, then read that run's transcript.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                         | Origin  | New / changed | What                                                                                                                      |
| -------------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `.github/agent/shared-ci.md`                 | planned | changed       | The line of _Approach_ (hand-back path)                                                                                   |
| `.github/agent/review.md`                    | planned | changed       | The review's line under `## Commands` (hand-back path)                                                                    |
| `scripts/__tests__/load-agent-files.test.ts` | planned | changed       | One test: `shared-ci.md` and `review.md` each name `grep`, `cat`, `head`, `sed`, `\|`, `>`, `git -C`, `git grep` and Read |
| `plans/chores/C1216-name-denied-commands.md` | planned | new           | The cause and the rerun of each step 3 example                                                                            |

If D1 is A, add `.github/agent/refresh.md`. If D2 is B or C, add `.github/agent/settings.json`, `.github/agent/review-settings.json` and a row at `agent-settings.test.ts:558`. The existing test at `agent-settings.test.ts:521` keeps the two hooks equal.

## Order of work

The Chore's Constraint gives every hand-back row to the tech lead in a local session. CI builds nothing.

1. Write the `load-agent-files.test.ts` test. See it fail on the missing words.
2. Add the line to `shared-ci.md` and `review.md`.
3. Rerun the GraphQL, `gh pr diff` and `git grep -L` examples with `review-settings.json`. Record each result in _Approach_.
4. Run the checks of the Chore's last done check.

## Risks

- A longer `shared-ci.md` or `review.md` can pass its budget (330 and 630 words, `word-count.test.ts:87,91`). The build runs `npm run words` and cuts words, with no rule change.
- The agent can still use `grep` from habit. The audit done check measures it.

## Proof

| Acceptance check                 | Proven by                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| The files have the line          | The new `load-agent-files.test.ts` test                                                                 |
| The `grep` hook test             | `agent-settings.test.ts:558`, unchanged with D2 A                                                       |
| The same hook text in both files | `agent-settings.test.ts:521`                                                                            |
| The cause of each step 3 example | _Approach_ table, after step 3 of _Order of work_                                                       |
| `refresh.md` within 616 words    | `npm run words`; unchanged with D1 B                                                                    |
| The first audit after the merge  | The first `claude-denial-audit.yml` run that reads only runs after the merge. No PR check can prove it. |
| The checks pass                  | The command output in the PR Evidence                                                                   |

## Out of scope

- The `ls` row of the audit: the review allows `ls`, and the pipe after it caused the denials.
- A change to any other hook row or deny rule.

## Deviations

- Both lines name `|`: the test and the Chore's first done check need it in each file. Both lines say "Use no" for `|` and `>`, not "The settings deny". No settings file denies `>`.
- Big: step 3 of _Order of work_ did not run, so a done check is only partly met. `claude -p --settings` needs a sign-in and `api.anthropic.com`, which the sandbox blocks. The plan has no Claude Code version and no result for `review-settings.json`. The causes in the _Approach_ table stay as the plan run found them. The tech lead accepted this in the session.
