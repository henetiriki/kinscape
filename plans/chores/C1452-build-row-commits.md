# Plan: C1452: The build agent commits each plan row and pushes the commits when the run stops

- **Spec:** #1452
- **Status:** approved

## Approach

A build commits each row and pushes once, after the last checks. A new step after `Run Claude Code` pushes the row commits of a build that stopped, and comments on the PR. The next approval builds only the rows that have no `build(<id>)` commit.

**`claude-run.yml`, job `run`.**

- Set `timeout-minutes: 50` on the job and `timeout-minutes: 45` on `Run Claude Code`. The five minutes between the limits let the `always()` steps run.
- Add a step `Note the Claude start time` right before `Run Claude Code`. It writes `CLAUDE_STARTED=$(date +%s)` to `$GITHUB_ENV`.
- After `Run Claude Code`, add two steps with `if: always()`:
  1. `Fetch the stop script`: a sparse checkout of `main` (`scripts`, `.nvmrc`) into `.agent-main`, with `persist-credentials: false` (D3).
  2. `Push a stopped build`: `gh auth setup-git`, then `node .agent-main/scripts/agent-stop.mts "$THREAD"`. Its env is `GH_TOKEN` (the bot token), `GH_REPO`, `KIND` (the gate's expression), `OUTCOME` (`steps.claude.outcome`), `REF`, `CLAUDE_STARTED` and `RUN_URL`.
- Both steps come before `Remove the working comment` and the safety net. The safety net counts the bot's comments since `STARTED`, so it stays quiet after the stop comment.
- Change the job comment "the longest build so far took 17 minutes" to the two limits. Change the token comment to "it lasts an hour and the job 50 minutes".

**`scripts/agent-stop.mts`.** It uses only Node's own modules. `run(args, env, gh, git, now)` takes fakes in the test, as `agent-approve.mts` does.

1. If `KIND` is not `build`, or `OUTCOME` is `success`, exit 0.
2. Read the remote head with `git ls-remote origin refs/heads/$REF`. Count `git rev-list --count <remote>..HEAD`.
3. If the count is 0, exit 0 (D2). The safety net comments as it does now.
4. Run `git push origin HEAD:refs/heads/$REF`. Never force. The push sends only commits, so work that the agent did not commit stays on the runner.
5. Post one PR comment:
   - the step outcome;
   - the number of pushed commits and their subjects;
   - "The run reached the 45-minute limit." if `now - CLAUDE_STARTED` is 45 minutes or more;
   - "Approve the plan again to build the remaining rows.";
   - the run link.
6. If the push fails, comment the failure and exit 1.

**`.github/agent/build.md`.**

- New step before step 3: run `gh pr view <n> --json commits` (D1). Skip each row of _Files that change_ whose path a `build(<id>)` commit subject lists.
- Step 3: commit each built row as `build(<id>): <row path>`. A component and its test share one commit, as the missing-components rule says. Its subject lists both paths: `build(<id>): <component path>, <test path>`. Do not push between rows. A row commit does not mark the plan table.
- Replace "Push before the last checks." with one push after the last checks, whether they pass or fail, before step 4.

## Decisions

**D1 · How a build finds the rows that an earlier build committed** · Decides: Tech lead

#1452 says the build reads `git log origin/main..HEAD`. `setup-workspace` fetches the PR branch with `fetch-depth: 1`. So that log shows only the head commit, and a second build does not see the earlier row commits.

- **A.** Read the commit subjects with `gh pr view <n> --json commits`. One command; the depth stays 1.
- **B.** Run `git fetch --unshallow origin <branch>` before `git log origin/main..HEAD`. Each build fetches the whole history.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · A stopped build with no commit to push** · Decides: Tech lead

#1452 says the script pushes and then comments when the branch has unpushed commits. It does not say what the script does with none.

- **A.** Push nothing and post nothing. The safety net posts its comment, as on `main`.
- **B.** Post the stop comment with "0 commits" and the 45-minute line. The step must also skip a run that the head check stopped, or that run gets two comments.

**Answer: A** (@henetiriki)

**D3 · Where the stop step reads the script** · Decides: Tech lead

The checkout of `run` is the PR branch.

- **A.** Fetch `main` with a sparse checkout into `.agent-main`, as the `gate` and `return` jobs do. One more checkout of a few seconds. `sparse-imports.test.ts` checks the imports.
- **B.** Run `scripts/agent-stop.mts` from the PR branch. A plan PR drafted before this merge has no script, so its step fails. The agent can also edit the script on the branch.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Files that change

| File                                       | New / changed | What                                                      |
| ------------------------------------------ | ------------- | --------------------------------------------------------- |
| `scripts/agent-stop.mts`                   | New           | Push a stopped build and comment                          |
| `scripts/__tests__/agent-stop.test.ts`     | New           | The four cases, the comment, the push failure, the wiring |
| `scripts/__tests__/sparse-imports.test.ts` | Changed       | Read a `git archive` copy as a sparse group               |
| `.github/workflows/claude-run.yml`         | Changed       | Limits, the start time, the two steps, the comments       |
| `.github/agent/build.md`                   | Changed       | Read the commits (D1), row commits, one push              |

## Order of work

The tech lead builds every row in one local session, as the Constraints of #1452 say.

1. Write `agent-stop.test.ts`. See each case fail on the missing behaviour.
2. Write `agent-stop.mts`.
3. Edit `claude-run.yml`. The wiring tests then pass.
4. Edit `build.md`.
5. Run the checks in `AGENTS.md` › Commands.

## Risks

- `claude-build.yml`, `claude-plan.yml` and the other callers pin `claude-run.yml` by SHA. The change acts only after `actions-pin-update.yml` moves the pins.
- `Run Claude Code` is a composite action. Its inner `Keep Claude's output` step can miss the transcript when the outer step reaches 45 minutes. Not checked: needs a dry run.
- A step timeout can give `steps.claude.outcome` the value `failure` or `cancelled`. The script treats each value but `success` as a stop.
- The steps before `Run Claude Code` count toward the 50-minute job limit. They took 58 seconds in the last build. A Playwright cache miss adds up to 3.5 minutes. If they take 5 minutes or more, the job limit cancels the job first. The `always()` steps then get only the cancel grace period, `OUTCOME` is `cancelled`, and the comment leaves out the 45-minute line. The tech lead kept 50 and 45.
- `build.md` has a budget of 390 words. The new lines add about 50.
- **Unlikely case:** another push lands on the branch between the agent's last push and the stop step. Failure: `git rev-list` does not know the remote head, or the push is not a fast-forward. Likelihood: the `thread-<n>` concurrency group stops other agent runs; only a person can push. Fix cost: a fetch and a rebase in the script. The script comments the failure and pushes nothing.

## Proof

| Done check                                         | Proven by                                                    |
| -------------------------------------------------- | ------------------------------------------------------------ |
| 1: the job and step limits                         | `agent-stop.test.ts` reads `claude-run.yml`                  |
| 2: the four script cases                           | `agent-stop.test.ts`                                         |
| 3: a finished build pushes once, one commit a row  | `agent-stop.test.ts` reads `build.md`; first build after pin |
| 4: a stopped build keeps its commits, one comment  | `agent-stop.test.ts`: the push, the comment, the step order  |
| 5: the next build builds only the rows not done    | `agent-stop.test.ts` reads `build.md`; first rebuild         |
| 6: other run kinds push nothing                    | `agent-stop.test.ts`: fix, plan, respond and resolve         |
| Constraints: one push, no force, fix review as now | `agent-stop.test.ts`; review of the diff                     |

## Out of scope

- The fix review, which keeps its one push at the end.
- A change to `setup-workspace` or to the checkout depth.

## Deviations

- `build.md`: the read of the earlier row commits is a bullet of step 3, not a new step. A new step renumbers the final comment to step 8, and `load-agent-files.test.ts` pins it as step 7. The plan does not list that test.
- `claude-run.yml`: `Fetch the stop script` copies `scripts` of `main` with `git fetch` and `git archive`, not `actions/checkout` (D3 A keeps `main` as the source). `setup-workspace.test.ts` allows no checkout step in the `run` job, and the plan does not list that test. `sparse-imports.test.ts` reads that step as a sparse group, so it checks the imports of the script. The test is in _Files that change_.
