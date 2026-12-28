# Plan: B1753: A waiting tag gets no answer when a newer run starts on the thread

- **Spec:** #1753
- **Requirement IDs:** none: a CI workflow fix.
- **Status:** approved

## Approach

The `run` job of `claude-run.yml` and the `approve` job of `claude-build.yml` share the group `thread-<n>`. The group keeps one waiting job, so a newer job cancels the one that waits. The fix keeps the group and adds `queue: max` to it, so that each job waits its turn:

```yaml
concurrency:
  group: thread-${{ inputs.thread }}
  queue: max
```

The group name stays, so one run per thread at a time stays the rule. A Vitest test reads both jobs from the YAML and fails if either loses the group or the queue. Only a live run proves what GitHub does with the key in a called workflow (D1).

The callers pin `claude-run.yml` to a commit. The change to `run` goes live when the pin PR of `actions-pin-update.yml` merges. The change to `approve` goes live when this PR merges.

## Decisions

**D1 · Where the thread group keeps its queue, and how the build proves it** · Decides: Tech lead

The Bug says that the GitHub docs do not say how `queue: max` works in a reusable workflow. The plan run could not read the docs: the run denied `curl`. No test in the repo can run GitHub's queue, so only a live run proves it.

The queue also changes a reason of [C501](../chores/C501-return-to-tech-lead.md). `return` skips a cancelled `run`, and C501 gave this reason: a newer run follows. That reason no longer holds. The skip stays, because a cancelled `run` has two causes: a person, or GitHub past the queue limit (see Risks). The `return` comment gives both.

- **A.** Add `queue: max` to the two jobs that the Bug names: `run` of `claude-run.yml` and `approve` of `claude-build.yml`. After the pin PR merges, the tech lead runs the live check of _Order of work_ step 5. If GitHub rejects the key, revert the pin PR. Cost: two workflow edits and one live check.
- **B.** Move the group from `run` to each of the five caller jobs that call `claude-run.yml`, with `queue: max`. Keep it on `approve`. A top-level workflow then holds the group, and the gate, own-PR and return jobs wait in it too. Cost: five more workflow edits, their comments, and the same live check.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D2 · The refresh group of `claude-unblock.yml`** · Decides: Tech lead

The `refresh` job uses the group `refresh-<n>`, not `thread-<n>`. Its comment and the comment at `scripts/__tests__/load-agent-files.test.ts:1203` give a reason that this fix removes: a newer job replaces the waiting one. [C457](../chores/C457-spec-refresh.md) recorded that reason.

- **A.** Keep `refresh-<n>`. Reword the two comments with the reason that stays true: in `thread-<n>`, a refresh waits behind a plan run or a reply on the Spec. Cost: two comment edits.
- **B.** Move `refresh` into `thread-<n>` with `queue: max`, so that a refresh never overlaps a reply on the Spec. The assertion at line 1204 changes. Cost: one more workflow edit and one test edit. A refresh then posts later.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- `cancel-in-progress: false` alone: it is the default, and the default still cancels the waiting job.
- A group per run kind (`thread-<n>-respond`): runs of two kinds then overlap on one thread, which breaks "one run per thread at a time".
- A wait loop in the gate: it costs a runner for each waiting minute, and a respond run has no gate.

## Files that change

| File                                         | Origin  | New / changed | What                                                                                                                                                                  |
| -------------------------------------------- | ------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/claude-run.yml`           | planned | changed       | `run`: the `concurrency` mapping with `group: thread-${{ inputs.thread }}` and `queue: max`. Reword the `return` comment: a newer run no longer cancels a waiting one |
| `.github/workflows/claude-build.yml`         | planned | changed       | `approve`: the same mapping with `group: thread-${{ github.event.pull_request.number }}`. The comment says why the queue is there                                     |
| `.github/workflows/claude-unblock.yml`       | planned | changed       | D2 A: reword the reason of the `refresh-<n>` group                                                                                                                    |
| `scripts/__tests__/types.ts`                 | planned | changed       | `Job` gets the `concurrency` mapping                                                                                                                                  |
| `scripts/__tests__/load-agent-files.test.ts` | planned | changed       | A new `describe('the thread group')`: both jobs have the group `thread-<n>` and `queue: max`. D2 A: reword the comment at line 1203                                   |

The three workflow rows are hand-back paths. The tech lead builds them in a local session.

## Order of work

1. CI build: add `concurrency` to `RunJob`, and add the new test. Run it, and see it fail on the missing `queue`.
2. CI build: reword the test comment of D2.
3. Tech lead, local session: edit the three workflows. Run `npm test -- scripts/__tests__/load-agent-files.test.ts`, and see it pass.
4. After the merge, `actions-pin-update.yml` opens the pin PR that moves each caller's pin of `claude-run.yml`. Merge it.
5. Live check, tech lead: on a test issue, tag Claude. While that run is in progress, tag Claude two more times. Each tag gets an answer, and no two `Run Claude` jobs on the thread overlap.

## Risks

- GitHub can reject `queue` in a called workflow. Then each Claude run fails at its start. Step 5 runs right after the pin PR merges, and a revert of the pin PR undoes it.
- Between the two merges, `approve` has the queue and `run` does not. The group then holds jobs of both kinds. Merge the pin PR right after this PR.
- Unlikely case: more than 100 jobs wait on one thread.
  - Failure: GitHub cancels a job past the limit.
  - Likelihood: a person posts about one tag a minute, and a run takes up to 50 minutes.
  - Cost of a fix: a gate that counts the waiting runs and comments.

## Proof

| Acceptance check                                                   | Proven by                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| Claude answers each tag, also when more than one waits on a thread | Step 5 live check; the new test of `queue: max` on both jobs |
| A new run on a thread cancels no waiting run                       | Step 5 live check; the new test                              |
| One run per thread at a time stays the rule                        | The new test: both jobs keep the group `thread-<n>`; step 5  |
| The plan checks `queue: max` in a reusable workflow                | D1; step 5                                                   |

## Out of scope

- The workflow-level groups of `claude-plan.yml` and `claude-build.yml`. A newer duplicate event there still replaces a waiting one, as their comments say.
- A comment on the thread when GitHub cancels a run.

## Deviations

- `scripts/__tests__/types.ts`: the shared `Job` gets `concurrency`, not `RunJob`. The new test reads both jobs as `Job`.
