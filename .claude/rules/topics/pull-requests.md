# Pull request rules

## Departures from the plan

<a id="small-departures"></a>**Small departures.** A small departure does not change the intent of the plan. These are examples:

- a file name;
- the step order;
- an extra helper.

In a build or in `fix-review-local`, update the plan in the same commit as the code. Write one line under `## Deviations`. The tech lead's PR approval approves the code and the final plan together.

<a id="big-departures"></a>**Big departures.** A big departure does one of these:

- It alters the scope.
- It alters the data model.
- It alters a public API.
- It alters an acceptance check.
- It adds a dependency.

In a build or a fix review, if a change adds a dependency, build the work that needs no package. Write a "Big:" line that names the package. In a build or a fix review, do these steps for each other big departure:

- Build the change that you judge correct.
- In the plan, write one line under `## Deviations` that starts with "Big:". Give the reason.

If two meanings of the plan are equally correct, build the one that changes less. Name the other meaning in the "Big:" line. A "Big:" line never changes a Decisions box.

## Before ready

<a id="ready-check"></a>**Ready check.** Before the PR leaves the draft state, compare the plan and the diff with these issue parts:

- A Chore:
  - "What to change";
  - "How we'll know it's done";
  - Constraints.
- A Spec: "Behaviour and UX" and "Acceptance checks".
- A Bug:
  - "What did you expect?";
  - "Acceptance checks";
  - "Must not break".

Do not list an edit that a step of [Changing the design system](../../../design/CANVAS.md#changing-the-design-system) makes. List each other difference under `## Deviations`. If a difference changes a done check, write it as a "Big:" line.

<a id="draft-state"></a>**Draft state, labels and reviewers.** A role in this table changes a PR's draft state, labels and reviewers only as its row says.

| Role                           | Draft state                                                                                                                                                                                                                                                                                                                                              | Labels and reviewers                                                                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI build                       | Runs `gh pr ready <n>`, unless a CI build condition below holds. If none holds and its push changes `design/canvas/`, it runs none: the render does it                                                                                                                                                                                                   | Adds `hand-back` if a row or step stays for a local session ([hand-back rule](scope.md#hand-back)). Adds `ready-after-render` before that push     |
| `build-local`                  | Runs `gh pr ready <n>` after the ready check, unless the session wrote a "Big:" line or the [design-system rule](scope.md#design-system) keeps it a draft. If neither holds and the session pushed a change to `design/canvas/`, it runs none. It adds `ready-after-render` before it starts Design: Render snapshots, and the render marks the PR ready | Adds and removes `canvas-lock` ([lock](../../../design/CANVAS.md#locking-the-canvas)). Adds `ready-after-render` only as the draft state cell says |
| Fix review, `fix-review-local` | Never changes it. The tech lead decides it                                                                                                                                                                                                                                                                                                               | Never changes them. `fix-review-local` adds and removes `canvas-lock`                                                                              |
| Resolve conflict               | Never changes it                                                                                                                                                                                                                                                                                                                                         | Never changes them. `resolve-conflict-local` adds and removes `canvas-lock`                                                                        |

**CI build conditions.**

- A check or the ready check failed.
- A board shows a design system change ([design-system rule](scope.md#design-system)).
- The PR has `hand-back`.
- The run wrote a "Big:" line.

<a id="status-labels"></a>**Status labels.** Set the status labels as [Roles and labels](../../../docs/how-we-work.md#roles-and-labels-whose-turn-is-it) says.

## PR text

<a id="title-and-body"></a>**Title and body.** Open each PR from the [template](../../../.github/pull_request_template.md). The title and body describe the work that the PR merges now. Evidence is the exception ([test-first rule](tests.md#test-first)). In a build, a fix review or a respond run, keep them current. A build also keeps the reword line ([reword step](../../../.github/agent/build.md#reword)).

<a id="final-comment"></a>**Final comment.** These roles post one final PR comment:

| Role             | When                             | What it says                                                                                        |
| ---------------- | -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Build            | Last, whether checks pass or not | Each "Big:" line first. Then what the run did, what failed, and each hand-back row it did not build |
| Fix review       | Before the push                  | Each "Big:" line first. Then what it fixed, and what it did not fix and why                         |
| Resolve conflict | At the end                       | What `main` added and how it resolved each conflict. If it stopped, why                             |
