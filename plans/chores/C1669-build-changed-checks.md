# Plan: C1669: A CI build runs only the changed e2e specs and design screens

- **Spec:** #1669
- **Status:** approved

## Approach

**Checks.** The CI build cell of the checks-per-run table in `.claude/rules/topics/tests.md` becomes:

> Affected test file while you iterate. Then the full `npm test` once. Run each new or changed e2e spec file once with `npm run e2e:seeded -- <file>`. Run each changed design screen once with `npm run design:check -- -g "design: <screen>"` (D1). Name each spec file and screen in the final comment. CI runs the full e2e and design suites on the ready PR. All of Commands but `npm run e2e` if you built work

The setup-step bullets stay. They swap the command and keep the file list. No other row changes.

**Run summary.**

- `run-claude/action.yml` loses its `Keep Claude's output` step. `claude-run.yml` calls `keep-claude-output` right after `Run Claude Code`, with `if: always()`, `setup_node: 'false'` and the same `thread`. The step runs in the 5 minutes that the 50-minute job keeps after the step limit.
- `keep-claude-output`'s summarise step adds a third argument: `"$HOME/.claude/projects"`.
- `agent-transcript.mts` takes `<output.json> <summary.json> [<projects folder>]`. The third argument is optional, because each caller runs main's script and an older pin passes two arguments. The script reads the newest `*.jsonl` file one level under the folder. It skips each line that does not parse, because a stopped run can end on a part line.
- This plan run checked the session log on the CI runner (Claude Code 2.1.345). The file is `~/.claude/projects/-home-runner-work-kinscape-kinscape/<session id>.jsonl`. Each line has a `timestamp`. An assistant line has the shape of a transcript event: `message.id`, `message.model`, `message.usage` and the `tool_use` blocks. A tool result line has the `tool_use_id`. A denied call has `permissionDecision.decision: "reject"`, with `source: "hook"` for a hook denial.
- When `claude-execution-output.json` has a result event, each field comes from it, as now. Without one, the session log lines are the event list (D2):
  - model: the first assistant `message.model`;
  - turns: the count of different assistant message ids;
  - denials: the tool use of each `reject` line, with no cost;
  - final text: the last assistant text block;
  - duration: the first to the last timestamp;
  - cost: none (`n/a`);
  - outcome: `no result`, as now.
- Each summary gets `commands`: each Bash call in order (D3), as `{ command, durationMs }`. `command` is the 200-character line of `detailOf`. `durationMs` is the time from the `tool_use` line to its result line. A call with no result (the call that ran at the stop) has no `durationMs`.
- `readSummary` reads `commands`, and an older summary gives `[]`. `run-summary.mts` adds a `<details>` table: `#`, command and duration, with "not finished" for no duration. A `|` in a command is escaped.
- The secret scan and the upload stay. The raw log is never copied or uploaded.

**Stop comment (D4).** After the push, `agent-stop.mts` reads `gh pr view <n> --json files,commits`. It reads the plan that the PR changes with `git show HEAD:<plan>`. It takes `tablePaths` of that plan and drops each `isHandBack` path. If a `build(` commit subject lists each path that is left, the last line is "Each row is built. Finish the PR in a local session." Otherwise, or if a read fails, the line stays "Approve the plan again to build the remaining rows."

`agent-stop.mts` imports `tablePaths` and `isHandBack` from `#ks/scripts/hand-back.mts`. That file imports `lib/design/system.mts`. So the `Fetch the stop script` step copies `scripts lib/design package.json` from main. Without `package.json` in `.agent-main/`, Node resolves `#ks/` through the workspace `package.json`, and then runs the PR branch's files with the bot token. `sparse-imports.test.ts` treats a `git archive` copy as only its listed paths. It fails a copy that resolves a `#ks/` import with no `package.json`.

**Pins.** `claude-run.yml` pins `run-claude` and `keep-claude-output` at the branch commit that changes them. `claude-code-review.yml` and `claude-unblock.yml` pin that `keep-claude-output` commit too. The five callers of `claude-run.yml` pin its branch commit. `actions-pin-update.yml` moves the pins after the merge.

## Decisions

**D1 · What counts as a changed design screen** · Decides: Tech lead

The issue and the `build-local` row say "each changed design screen", but no file defines it.

- **A.** Each screen of `design/screens.json` whose page, or a component that the page renders, the diff changes. The agent judges this. A diff with no UI change runs no screen. Cost: a missed screen shows only in CI on the ready PR.
- **B.** Each screen, if the diff changes any file under `app/`, `features/` or `lib/ui/`. Otherwise none. Cost: most UI builds run the full design suite again.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The source of the cost, turns and denials of a stopped run** · Decides: Tech lead

The session log has no result event.

- **A.** Turns from the count of assistant message ids, denials from the `reject` lines, and no cost. Cost: the turn count can differ from `num_turns`.
- **B.** A, and a cost from the token counts times a price table in the script. Cost: the price table drifts from the real price with no error.
- **C.** Omit turns, cost and denials. Cost: the weekly denial audit misses each denial of a stopped run.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · Which calls the commands list holds** · Decides: Tech lead

- **A.** Each Bash call. Cost: a slow Read or a subagent call does not show.
- **B.** Each tool call. Cost: a build lists about two times as many lines.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D4 · How the stop script knows that each row is built** · Decides: Tech lead

- **A.** The script matches the plan table to the `build(` subjects, as the Approach says. Cost: `package.json` and `lib/design` in the copy, and a fitness test change.
- **B.** One fixed line: "If a row has no `build` commit, approve the plan again. Otherwise, finish the PR in a local session." Cost: the tech lead checks the commits. The comment still names an approval.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D5 · The size** · Decides: Tech lead

The diff will be about 800 changed lines with tests, over the cap of 660 in `scripts/pr-checks.mts`.

- **A.** Accept the size.
- **B.** Split the Spec: checks and stop comment, then the run summary.
- **Other:** your own.

**Answer: A** (@henetiriki)

**Reverses a C1402 choice.** [C1402](C1402-seeded-agent-e2e.md) has a CI build run the full seeded e2e and design suites once. This Chore runs only what the build changes. The stop comment of [C1452](C1452-build-row-commits.md) asked for an approval in each case.

## Alternatives considered

- A shorter Claude step limit, with the keep step inside it: the Constraints keep 45 minutes.
- A separate summary job: a new job has a fresh runner, with no session log.

## Files that change

| File                                            | Origin     | New / changed | What                                                                     |
| ----------------------------------------------- | ---------- | ------------- | ------------------------------------------------------------------------ |
| `.claude/rules/topics/tests.md`                 | planned    | changed       | CI build cell                                                            |
| `.github/actions/run-claude/action.yml`         | planned    | changed       | Drop the keep step                                                       |
| `.github/workflows/claude-run.yml`              | planned    | changed       | Keep step after Claude; stop copy adds `lib/design package.json`; pins   |
| `.github/actions/keep-claude-output/action.yml` | planned    | changed       | Summarise step passes `"$HOME/.claude/projects"`                         |
| `.github/workflows/claude-code-review.yml`      | planned    | changed       | Keep pin                                                                 |
| `.github/workflows/claude-unblock.yml`          | planned    | changed       | Keep pin                                                                 |
| `.github/workflows/claude-build.yml`            | planned    | changed       | `claude-run.yml` pin                                                     |
| `.github/workflows/claude-fix-review.yml`       | planned    | changed       | `claude-run.yml` pin                                                     |
| `.github/workflows/claude-plan.yml`             | planned    | changed       | `claude-run.yml` pin                                                     |
| `.github/workflows/claude-resolve-conflict.yml` | planned    | changed       | `claude-run.yml` pin                                                     |
| `.github/workflows/claude-respond.yml`          | planned    | changed       | `claude-run.yml` pin                                                     |
| `scripts/types.ts`                              | planned    | changed       | `Transcript.commands`                                                    |
| `scripts/agent-transcript.mts`                  | planned    | changed       | Session log, `commands`, third argument                                  |
| `scripts/run-summary.mts`                       | planned    | changed       | Commands table                                                           |
| `scripts/agent-stop.mts`                        | planned    | changed       | Each-row-built line                                                      |
| `scripts/__tests__/agent-transcript.test.ts`    | planned    | changed       | Log-only run, `commands`, part line, old summary                         |
| `scripts/__tests__/run-summary.test.ts`         | planned    | changed       | Fixture `commands`; table; escaped `\|`                                  |
| `scripts/__tests__/denial-audit.test.ts`        | planned    | changed       | Fixture `commands`                                                       |
| `scripts/__tests__/agent-stop.test.ts`          | planned    | changed       | Both last lines; failed read; copy line                                  |
| `scripts/__tests__/sparse-imports.test.ts`      | planned    | changed       | An archive holds only its paths; `#ks/` needs `package.json`             |
| `scripts/__tests__/load-agent-files.test.ts`    | planned    | changed       | CI build row; keep call in `claude-run.yml`; summarise command; same pin |
| `scripts/hand-back.mts`                         | additional | changed       | Export `PLAN` for the stop script                                        |

## Order of work

1. CI build: the `scripts/` rows, test first. The tests of hand-back files fail until step 2. The PR stays a draft with `hand-back`.
2. Tech lead, in a local session: the `.claude/` and `.github/` rows, then the pins.
3. Run the checks.

## Risks

- The session log is no public format. A Claude Code update can change it. The `claude-code-action` pin fixes the version. The parser skips each unknown line, and the result event stays the source of a finished run.
- An older `keep-claude-output` pin passes two arguments, so its summary has no commands until the pin update.
- A row whose path ends no path of a `build(` subject gives the approval line.
- Unlikely case: two session logs under the folder. Failure: the summary reads the wrong run. Likelihood: low, because each job has a fresh runner. Fix cost: a match on the run's start time.

## Proof

| Acceptance check                            | Proven by                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| No full e2e or design suite                 | `load-agent-files.test.ts` (CI build row)                                                                          |
| Final comment names the specs and screens   | `load-agent-files.test.ts` (CI build row)                                                                          |
| Summary gives each command and its duration | `agent-transcript.test.ts`, `run-summary.test.ts`                                                                  |
| A stopped run uploads the summary           | `load-agent-files.test.ts` (keep step after `Run Claude Code`, `always()`); the first stopped run after the pin PR |
| Each row built: no approval asked           | `agent-stop.test.ts`                                                                                               |
| Checks                                      | Pasted output                                                                                                      |

## Deviations

- The CI build cell says "As `build-local`" and adds only what differs. The Approach text passes the 660-word budget of `tests.md`.
- The CI build cell leaves the gallery and design specs to CI, because the seeded run has no test for them.
- "Targeted runs" drops "CI does the full runs." and has shorter sentences, to stay in the budget.
- A finished run takes the duration of each call from the session log, by call id. Its events have no time.
- A call ends at its `tool_result` block, not at a permission line. A string content in the log is not a block.
- The stop script reads the plan with the name of the branch. It joins a cut headline to its body.
- It compares whole path segments, and a table with no path gives the approval line.
- The keep step has a limit of 2 minutes, so that the job can push a stopped build.
- The `build-local` row words D1 as "each design screen whose page or rendered component changed", so that a rule file defines a changed screen. The checks of that run do not change.
