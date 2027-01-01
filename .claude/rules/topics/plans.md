# Plan rules

## Item types

<a id="item-types"></a>**Item types.** Each Spec, Bug and Chore has one plan under `plans/`. Commit the plan with the code. Start each plan from [`plans/TEMPLATE.md`](../../../plans/TEMPLATE.md). `<n>` is the issue number.

| Item  | Id                          | Plan path                     | Branch                  | Plan PR title                             |
| ----- | --------------------------- | ----------------------------- | ----------------------- | ----------------------------------------- |
| Spec  | `<spec-id>`, such as `M0.1` | `plans/<spec-id>-<slug>.md`   | `spec/<spec-id>-<slug>` | `<spec-id>: <Spec title> (plan)`          |
| Bug   | `B<n>`                      | `plans/bugs/B<n>-<slug>.md`   | `bug/B<n>-<slug>`       | `B.<n>: <title without "Bug: "> (plan)`   |
| Chore | `C<n>`                      | `plans/chores/C<n>-<slug>.md` | `chore/C<n>-<slug>`     | `C.<n>: <title without "Chore: "> (plan)` |

Only these need no issue and no plan:

- a Dependabot PR;
- an `actions-pin-update.yml` PR;
- a revert.

<a id="plan-before-code"></a>**Plan before code.** Do not edit files until the tech lead approves the plan. Before you draft or change a plan, read these files:

- [`plans/TEMPLATE.md`](../../../plans/TEMPLATE.md)
- [`docs/architecture.md`](../../../docs/architecture.md)
- Your own plan

Before you build, read [`docs/architecture.md`](../../../docs/architecture.md) and your own plan. Open another plan only to learn why we did something.

## Before you draft

<a id="related-issues"></a>**Related issues.** Before you draft or revise a plan, read each related issue. `npm run plan:new` lists them.

In a [decision's](../../../docs/how-we-work.md#decisions) question, name each related issue that holds a value for the same thing, with its value. Name the issues that each differing option changes. If the plan sets a value that differs from a related issue, write a decision for it. A clash never stops a run. Only the build edits a related issue.

<a id="pattern-files"></a><a id="design-files"></a>**Pattern and design files.** Read each pattern file and design file that `npm run plan:new` lists. Read the pattern file for each other area in _Files that change_ ([`docs/architecture.md`](../../../docs/architecture.md#patterns) names them).

<a id="files-table"></a>**Files that change.** Before you draft the table, find each existing test that imports a type or export that the plan changes. Give each test that must change a `planned` row. In a build, if a plan change breaks another existing test, add an `additional` row for it. Name that change in the row. Write a "Big:" line. The tech lead accepts the row with the `tests: accepted` label. Mark each `planned` row whose file did not change with `~~`.

<a id="decisions"></a>**Decisions.** Never choose silently. Write each PO or tech-lead decision in the [decision format](../../../docs/how-we-work.md#decisions), under:

- a Spec: **Decisions**;
- an Intent: _Open questions_;
- a plan: `## Decisions`.

In a Spec, write risks under **Flagged concerns**. When someone answers a Spec decision, update the issue body as it says. In `build-local` and `fix-review-local`, record each tech-lead answer in the plan.

<a id="lists"></a>**Lists.** In the Summary of a Data Spec, give the path of its List. In its plan, link each part of the List and give the row ids. Copy no date, place or page from the List.

If the build finds a wrong row, edit the List in the same PR. Name the row in _Files that change_ and under `## Deviations`. If the fix changes a date, write a "Big:" line.

## Plan PR

Plan in **plan mode**.

<a id="plan-pr-flow"></a>**In GitHub Actions**, do these steps:

- Refresh the issue ([stale-facts rule](scope.md#stale-facts)).
- Run `npm run plan:new`.
- Commit the plan as `plan(<id>): draft` with `Status: draft`.
- Open a draft PR with the plan PR title from the table.
- Stop.

Only the tech lead's approving review approves the plan. [`agent-approve.mts`](../../../scripts/agent-approve.mts) commits the approval as `plan(<id>): approved by @<tech-lead>`. The approving review answers each open decision that it does not answer with its recommended option. A **Blocking** decision, or one with no `Recommended:` letter, stays open, and the approval stops. A `@claude` comment on a draft plan PR is feedback. Put each revision and plan answer in the plan file only. The build rewords the issues ([reword step](../../../.github/agent/build.md#reword)).

After the approval, the build agent drops `(plan)` from the title and rewrites the PR body ([title-and-body rule](pull-requests.md#title-and-body)).

**In a local session**, the tech lead approves the plan when they accept it in plan mode. A plan that `agent-approve.mts` does not commit has `Status: approved` and the same commit text. The session runs `npm run plan:new:local -- <n> <slug>` itself.

## Filing a Chore

In CI, before you file a Chore, fill each box of its form. If it changes a [design system input](../../../design/CANVAS.md#changing-the-design-system), use the Constraint sentence of that section. In "What to change", say which option a Constraint blocks.
