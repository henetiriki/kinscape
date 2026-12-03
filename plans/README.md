# Plans

[BUILD.md](BUILD.md) holds more rules for a build. Start each plan from [TEMPLATE.md](TEMPLATE.md).

## Item types

<a id="item-types"></a>Each Spec, Bug and Chore has an id, a plan path, a branch and a plan PR title. `<id>` is the id in the table. `<n>` is the issue number.

| Item  | Id                          | Plan path                     | Branch                  | Plan PR title                             |
| ----- | --------------------------- | ----------------------------- | ----------------------- | ----------------------------------------- |
| Spec  | `<spec-id>`, such as `M0.1` | `plans/<spec-id>-<slug>.md`   | `spec/<spec-id>-<slug>` | `<spec-id>: <Spec title> (plan)`          |
| Bug   | `B<n>`                      | `plans/bugs/B<n>-<slug>.md`   | `bug/B<n>-<slug>`       | `B.<n>: <title without "Bug: "> (plan)`   |
| Chore | `C<n>`                      | `plans/chores/C<n>-<slug>.md` | `chore/C<n>-<slug>`     | `C.<n>: <title without "Chore: "> (plan)` |

Only these need no issue and no plan:

- a PR from Dependabot;
- a PR from `actions-pin-update.yml`;
- a revert.

## Before you draft

<a id="stale-facts"></a>**Stale facts.** Before you draft a plan, refresh the issue as [`refresh.md`](../.github/agent/refresh.md) says. Before you build, check these parts of the issue against `origin/main`:

- the files that it cites;
- the names;
- the counts;
- the linked issues.

Before you draft or build, check that a Bug still reproduces.

If a check fails, stop. If the refresh finds drift on a plan run, first follow [`refresh.md` › _Plan run_](../.github/agent/refresh.md#plan-run). Comment each mismatch. Name who fixes each one. If the PO fixes it, swap the status label of the issue for `status: ready-for-po`. Do not edit the issue, except as the refresh does.

<a id="related-issues"></a>**Related issues.** Before you draft or revise a plan, read each related issue. `npm run plan:new` lists them.

In a [decision's](../docs/how-we-work.md#decisions) question, name each related issue that holds a value for the same thing, with its value. Name the issues that each differing option changes. If the plan sets a value that differs from a related issue, write a decision for it. A clash never stops a run. Only the build edits a related issue.

**Pattern files.** Read each pattern file that `npm run plan:new` lists. Read the file for each other area in _Files that change_ ([`docs/architecture.md`](../docs/architecture.md#patterns) names them).

**Design files.** Read each design file that `npm run plan:new` lists.

## Plan PR

<a id="plan-pr-flow"></a>**In GitHub Actions**, do these steps:

- Refresh the issue ([stale-facts rule](#stale-facts)).
- Run `npm run plan:new`.
- Commit the plan as `plan(<id>): draft` with `Status: draft`.
- Open a draft PR with the plan PR title from the table.
- Stop.

Only the tech lead's approving review approves the plan. [`agent-approve.mts`](../scripts/agent-approve.mts) commits the approval as `plan(<id>): approved by @<tech-lead>`. A `@claude` comment is feedback: revise the plan only. A respond run records a plan answer in the plan only. The build rewords the issues ([reword step](../.github/agent/build.md#reword)).

After the tech lead approves the plan, the build agent does these steps:

- It drops `(plan)` from the title.
- It rewrites the PR body.
- It marks the PR ready.

The title and body describe the work that the PR merges now. Evidence is the exception ([test-first rule](BUILD.md#test-first)).

**In a local session**, a plan that `agent-approve.mts` does not commit has `Status: approved` and the same commit text. A local Claude Code session runs `npm run plan:new:local -- <n> <slug>` itself.

## Who builds

<a id="hand-back"></a>**Hand-back.** The CI build agent never edits a hand-back path. A hand-back path matches a pattern of `HAND_BACK` ([`scripts/hand-back.mts`](../scripts/hand-back.mts)). If a plan edits a hand-back path, the tokens file, a `DESIGN_FILES` file, a font file or a `kse-*.svg` icon, [`claude-hand-back.yml`](../.github/workflows/claude-hand-back.yml) labels its PR `hand-back`. A build that leaves work for a local session adds the label for each other [design system input](../design/CANVAS.md#changing-the-design-system). The CI agent builds the other rows ([`build.md`](../.github/agent/build.md#hand-back)). If each row is a hand-back path, no build runs. The tech lead builds hand-back rows in a local session. A chore gets no plan PR if it needs a secret or is too big ([too-big rule](BUILD.md#too-big)). The tech lead plans that Chore. If there is no plan PR, comment the reason on the issue.

<a id="design-system"></a>**Design system.** If a plan changes a [design system input](../design/CANVAS.md#changing-the-design-system), the tech lead or a local Claude Code session that the tech lead starts runs steps 3 to 5. If a board changed, that person or session also runs step 7. The CI build agent has no claude.ai access, so it asks in the PR and keeps it a draft. A canvas-only follow-up has its own plan: [`C689-canvas-refresh.md`](chores/C689-canvas-refresh.md).

## While you build

<a id="missing-components"></a>**Missing components.** A screen plan has a `## Components` table. If the diff fits the size cap in the [too-big rule](BUILD.md#too-big), build a missing component in the same Spec. Give the component its own commit, with its test.

If the diff does not fit, do these steps:

- Stop.
- File a Spec for the component.
- Set the screen Spec to `status: blocked`.
- Set its "blocked by" link to that Spec ([linking issues](../docs/how-we-work.md#linking-issues)).

Build no stand-in. A style that you copy from another component is a stand-in.

A Spec that builds a shared component adds it to `CONTROLS`. Run steps 2 to 7 of [Changing the design system](../design/CANVAS.md#changing-the-design-system) on the same branch ([`COMPONENTS.md`](../design/COMPONENTS.md)).
