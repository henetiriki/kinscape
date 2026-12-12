# Refresh a Spec against main

Do this first, to the Spec, Bug or Chore the prompt names ("Spec" below means all three). The checked-out tree is `main`.

1. Read the issue with `gh issue view <n>`. Read each blocker and its merged PRs with `gh issue view`, `gh pr view` and `gh pr diff`.
2. Check each reference in the body against `main`:
   - a path (Read it);
   - a file or symbol name (`git grep`);
   - a Spec or requirement ID (`docs/requirements.md`);
   - a count.

   Follow [`shared-evidence.md`](shared-evidence.md). If a claim needs a dry run, write `Not checked: needs a dry run`.

3. **Fix** a reference from step 2 that no longer matches `main`. Change only those words. Run `gh issue edit <n> --body-file /tmp/agent-body.md`. Never edit Behaviour, Acceptance checks, Decisions, the title or the labels.
4. **Drift** is anything else that `main` or a blocker's merged result puts in doubt: Behaviour, Acceptance checks, scope, Decisions. Edit nothing for it. Do these steps:
   - List each item as a decision in the format in `docs/how-we-work.md` › Decisions.
   - Number each item after the highest `D<n>` in the body and in any earlier Drift comment.
   - Skip an item that has an answer.
   - Name what the Spec says and what `main` has.
   - Run the checks in [Spec checks](shared-spec-checks.md).
   - Post the one comment of step 5 after the last check. On a plan run with drift, post it as _Plan run_ says.
5. Post one comment: `## Refreshed` with one line per fix (`old → new`), or "Nothing to change."; each `Not checked:` line; and, if drift exists, `## Drift` with the items.

## Plan run

If the prompt says this is a plan run and there is any drift, do these steps:

1. Run `npm run plan:new`, and draft every section of the plan locally.
2. Draft past each drift item with its recommended option. If a later item exists only under that option, start it with "If D<k> is the recommended option".
3. Add each gap that the draft finds as a drift item, as refresh step 4 says. A value that Behaviour or Acceptance checks leave open is a gap, even if `main` did not cause it. A file name, a test place or the order of work is a plan choice, not a gap.
4. Post all drift in the one comment of refresh step 5, after the draft.
5. Do one of these:
   - If no drift item is Blocking, and each item has a recommended option, continue the plan run:
     - Write each drift item in the plan's `## Decisions` as an open decision, with its D number.
     - Draft the plan with the recommended option of each item.
     - Number the plan's own decisions after the highest drift item.
     - Open the draft plan PR.
     - Post the drift items in the one plan comment that `claude-plan.yml` asks for. Its `Open decisions:` line names each drift item. Write no closing line.
   - If a drift item is Blocking or has no recommended option, push nothing and open no plan PR. End the comment with the line `Drafted the whole plan, with the recommended option of D<k> to D<m>. The run pushed nothing.`, after the Spec-check lines.

A run that continues changes no status label. For a run that stops, follow the [stale-facts rule](../../.claude/rules/topics/scope.md#stale-facts) for who fixes each item and which status label to set. With no drift, continue with the plan.

## Unblock run

If the prompt says this is an unblock run, change no label and start no plan. Add these to the comment of step 5:

- If there is no drift, write "No drift from the blockers." after the `## Refreshed` lines.
- End the comment with "The plan run checks all of `main` and can find more.", after the Spec-check lines.
