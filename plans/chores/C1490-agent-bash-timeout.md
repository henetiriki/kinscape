# Plan: C1490: Give CI agent runs 25 minutes for one Bash call

- **Chore:** #1490
- **Status:** approved

## Approach

A CI build runs `npm run e2e:seeded` in one Bash call. The call builds the app and runs 339 tests. Claude Code stops a Bash call at 10 minutes: `.github/agent/settings.json` sets `BASH_DEFAULT_TIMEOUT_MS` to `600000`, and the maximum is also 10 minutes. The CI e2e shards take 2.5 to 5 minutes each, so one call needs about 12 to 15 minutes. `claude-run.yml` sets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS`, so the agent cannot move the call to the background.

Set `BASH_DEFAULT_TIMEOUT_MS` and `BASH_MAX_TIMEOUT_MS` to `1500000` (25 minutes) in the `env` block of `.github/agent/settings.json`. With the default at 25 minutes, the agent does not need to pass a `timeout`. A run then has 20 of the 45 minutes of the `Run Claude Code` step left for its other work.

Add a test that keeps the limit inside the step: both values are equal, and they are less than the `timeout-minutes` of `Run Claude Code` in `claude-run.yml`.

## Decisions

**D1 · Guard test for the limit** · Decides: Tech lead

No test reads the `env` block of `.github/agent/settings.json` now. Should the build add one?

- **A.** Add a test to `scripts/__tests__/agent-settings.test.ts`. It checks that `BASH_DEFAULT_TIMEOUT_MS` equals `BASH_MAX_TIMEOUT_MS`, and that the value is less than the `timeout-minutes` of `Run Claude Code`. Cost: about 20 lines.
- **B.** Add no test. The change stays at one line of JSON.
- **Other:** your own.

Recommended: A, because a later change to either file can then not set a Bash limit that outlasts the step, which kills the run with no comment. B loses that guard.

Answer: A, by approval of the recommended option.

## Files that change

| File                                       | New / changed | What                                                                       |
| ------------------------------------------ | ------------- | -------------------------------------------------------------------------- |
| `.github/agent/settings.json`              | changed       | `BASH_DEFAULT_TIMEOUT_MS` and `BASH_MAX_TIMEOUT_MS` set to `1500000`       |
| `scripts/__tests__/agent-settings.test.ts` | changed       | D1 option A: the two values are equal and less than the agent step timeout |
| `scripts/__tests__/run-job.ts`             | new           | One parser of the `run` job of `claude-run.yml`, for the two tests         |
| `scripts/__tests__/agent-stop.test.ts`     | changed       | Import the shared parser, not a copy                                       |
| `scripts/__tests__/types.ts`               | changed       | `timeout-minutes` on `Step`                                                |

`.github/agent/settings.json` is a hand-back path. The tech lead builds this Chore in a local session.

## Order of work

1. Write the D1 test. Run it, and see it fail on the missing `BASH_MAX_TIMEOUT_MS`.
2. Change `.github/agent/settings.json`.
3. Run the test again, then the checks of the _Any other run_ row of `tests.md`.

## Risks

- A stuck command now holds the run for 25 minutes, not 10. The step limit of 45 minutes still stops the run, and the `if: always()` steps still push and comment.
- If a build still needs more than 25 minutes, raise a Chore to shard the run (`--shard=n/4`, one call per shard).

## Proof

| Acceptance check                                                                | Proven by                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `.github/agent/settings.json` holds both values                                 | D1 test in `scripts/__tests__/agent-settings.test.ts`                     |
| A CI build finishes `npm run e2e:seeded` in one call and leaves the draft state | The next CI build that runs it. The tech lead checks its final PR comment |

## Out of scope

- The 45-minute step timeout in `claude-run.yml`.
- The `e2e:seeded` rule in `.claude/rules/topics/tests.md`.
- The `hooks` and `permissions` blocks of `.github/agent/settings.json`.

## Deviations

- The D1 test also checks that the limit is more than 10 minutes, so a revert to the old value fails it.
- The test parser of the `run` job lives in `scripts/__tests__/run-job.ts`, shared with `agent-stop.test.ts`.
