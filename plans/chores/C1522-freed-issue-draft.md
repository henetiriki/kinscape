# Plan: C1522: A freed blocked issue goes to draft, not ready-for-dev

- **Spec:** #1522
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

`scripts/agent-unblock.mts` sends each freed issue to `status: draft`, whatever its Type.

- `swapLabel` always adds `status: draft`. It removes `status: blocked` as now.
- One `freedLines` function replaces `readyLines` and `draftLines`. It builds the comment for each freed issue:
  1. "#&lt;closed&gt; is closed, so nothing blocks this any more. The label is now `status: draft`."
  2. A Spec with design blockers only: "&lt;blockers&gt; changed the design in `design/canvas/`, so this Spec needs a new size and a new check."
  3. A blank line, then `nextLines` as now, with the check step.
- A `REFINE` map gives the mode of each Type: `Spec` → `spec`, `Bug` → `bug`, `Chore` → `chore`. A `refineStep(issue)` helper reads it:
  - A Type in the map: "run `/refine <mode> <n>` to check the issue".
  - Another Type (Intent) or no Type: "check the issue".
- `nextLines` gets "Then &lt;step&gt;, and set the status." for a trusted author. Another author gets "@&lt;owner&gt;: &lt;step&gt;. Then set the status."
- `designBlockers` and its Spec-only PR reads stay as they are. A Bug or Chore reads no PR.
- The header comment of the script says that each freed issue gets `status: draft`, and names the design line and the refine command.
- `docs/how-we-work.md` › _Linking issues_: "When the blocker closes, `blocked` becomes `draft`. The owner checks the issue, then sets its status."

The open-PR comment, `unblockIssue`, `writeOutput` and the `unblocked` output do not change.

## Decisions

**D1 · The header comment of `claude-unblock.yml`** · Decides: Tech lead

Lines 4 to 7 of `.github/workflows/claude-unblock.yml` say that a freed issue becomes `status: ready-for-dev`, and only a design Spec becomes `status: draft`. After this Chore, that comment is wrong. The Chore's Constraints say "Do not change `.github/workflows/claude-unblock.yml`" and "No path of this Chore is a hand-back path". `.github/workflows/**` is in `HAND_BACK` of `scripts/hand-back.mts`. No related issue holds a value for this comment.

- **A.** Keep both Constraints. Leave lines 4 to 7 as they are. The build's final comment names the stale lines. Cost: the workflow comment names the wrong label until a later change.
- **B.** Change only the comment lines 4 to 7 in this Chore. The job steps, the `refresh` job and the `unblocked` output stay the same. The build rewords the two Constraints. The PR gets `hand-back`, and the tech lead edits the row in a local session. Cost: one local edit.
- **Other:** your own.

**Answer: B** (@henetiriki)

## Alternatives considered

- Keep `readyLines` for a Bug or Chore with no command: the Chore asks for one comment shape for each freed issue.
- Name `/refine intent <n>` for an Intent: that mode slices the Intent into Specs, so it does not check the Intent. The Chore gives no command to another Type.

## Files that change

| File                                      | Origin  | New / changed | What                                                                                                                                                                                                               |
| ----------------------------------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/agent-unblock.mts`               | planned | Changed       | `status: draft` for each freed issue; `freedLines`, `REFINE` and `refineStep`; no `readyLines`; the header comment                                                                                                 |
| `scripts/__tests__/agent-unblock.test.ts` | planned | Changed       | Change each test that expects `status: ready-for-dev` or `readyLines` text to expect `status: draft` and the refine step. Add a test for a Bug, a Chore, an Intent and an issue with no Type. Change `DRAFT_PLAIN` |
| `docs/how-we-work.md`                     | planned | Changed       | The _Linking issues_ sentence                                                                                                                                                                                      |
| `.github/workflows/claude-unblock.yml`    | planned | Changed       | Only if D1 is B: the header comment lines 4 to 7. A hand-back path: the tech lead edits it in a local session                                                                                                      |

## Order of work

1. Change the tests in `scripts/__tests__/agent-unblock.test.ts`. Run the file. See each changed test fail on `status: ready-for-dev`.
2. Change `scripts/agent-unblock.mts`. Run the test file until it passes at 100% coverage.
3. Change `docs/how-we-work.md`.
4. Run the checks of the CI build row in `.claude/rules/topics/tests.md`.
5. If D1 is B, leave the workflow row for the tech lead and add `hand-back`.

## Risks

- `scripts/agent-approve.mts` moves a `status: draft` issue to `status: ready-for-agent` when the tech lead approves its plan PR. The open-PR comment still tells the owner to approve the plan again. A design Spec has this path on `main` now. The issue comment tells the owner to check the issue first, so the build does not change the PR comment (Constraint).
- A freed issue by another author gets no refresh. Its comment tells the owner to check the issue at once, as on `main`.

## Proof

| Acceptance check                                                                           | Proven by                                                                                                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| A Bug, a Chore, a Spec with no design change and an issue with no Type get `status: draft` | `agent-unblock.test.ts`: the `it.each` over Type and the Spec cases with no design PR, which also check no `ready-for-dev` |
| The comment names `/refine bug`, `/refine chore` and `/refine spec` with the number        | `agent-unblock.test.ts`: the same `it.each`, and the no-Type case expects no `/refine`                                     |
| An issue with another open blocker keeps `status: blocked`                                 | `agent-unblock.test.ts` › "leaves an issue alone while another blocker is open" (no change)                                |
| `scripts/agent-unblock.mts` has no `status: ready-for-dev` text                            | `git grep -n ready-for-dev -- scripts/agent-unblock.mts` prints nothing, in the PR Evidence                                |
| The checks pass                                                                            | `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check` and `npm run words`                                |

## Out of scope

- The open-PR comment text, and its word "Spec" for a Bug or Chore.
- `scripts/agent-approve.mts` and its label move.

## Deviations

- `claude-unblock.yml`: lines 8 and 9 of the header comment also change, because they named only a Spec.
- One `build(C1522)` commit holds the rows for the script, its test and `docs/how-we-work.md`.
- `refineStep` derives each mode from `TYPES` in `scripts/issue-status.mts`, so there is no `REFINE` map.
- `docs/how-we-work.md`: the `status: draft` row also changes, and the _Linking issues_ line names the tech lead.
