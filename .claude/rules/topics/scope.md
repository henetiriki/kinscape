# Scope rules

## Before you build

<a id="ready-label"></a>**Ready label.** Only build from a Spec, Bug or Chore labelled `status: ready-for-dev` or `status: ready-for-agent`. If the issue does not cover something, ask. Do not invent requirements.

If a screen has no design, list it under **Flagged concerns**. Do not invent the UI.

<a id="stale-facts"></a>**Stale facts.** Before you draft a plan, refresh the issue as [`refresh.md`](../../../.github/agent/refresh.md) says. Before you build, check these issue parts against `origin/main`:

- cited files;
- names;
- counts;
- linked issues.

Check only what the issue cites as existing: a file that the build makes is no mismatch. Before you draft or build, check that a Bug still reproduces.

If a check fails, do these steps:

- If a Bug does not reproduce, stop.
- If the refresh finds drift on a plan run, follow [`refresh.md` › _Plan run_](../../../.github/agent/refresh.md#plan-run). A plan run with drift that does not stop changes no status label.
- In each other case, stop.
- Do not edit the issue, except as the refresh does.
- In `build-local`, report each mismatch only in the session. Comment nothing. Change no label.
- In an unblock run, comment each mismatch. Change no label.
- In each other run, comment each mismatch on the issue, or on the PR in a build, and who fixes it. If the PO fixes it, swap the issue's status label for `status: ready-for-po`.

## Who builds

<a id="build-ownership"></a>**Build ownership.** Before you build by hand, do these steps:

- Run `git fetch`. Then read the PR comments.
- If the PR has a "Building…" comment, wait. The workflow deletes it when the run ends.
- If it has none, continue from the last pushed commit.

<a id="hand-back"></a>**Hand-back.** The CI build agent never edits a hand-back path: a path that matches `HAND_BACK` in [`scripts/hand-back.mts`](../../../scripts/hand-back.mts). [`claude-hand-back.yml`](../../../.github/workflows/claude-hand-back.yml) labels a PR `hand-back` if its diff has one, or if a row of the plan's table has one of these:

- a hand-back path;
- a path under `design/canvas/project/` outside `ds/`, or a bare `*.dc.html` name;
- a snapshot, JPG or card image, with `deleted` in the third cell.

A design system input adds none ([design-system rule](#design-system)).

In CI, if the plan's table names a hand-back path, build the other rows and push them. If each row is a hand-back path, no build runs. The tech lead builds hand-back rows in a local session.

If a build needs a hand-back path that the table does not name, write a "Big:" line. In CI, also add its row to the table. In a local session, build it.

A Chore gets no plan PR if it needs a secret. Comment the reason on the issue. The tech lead plans that Chore.

<a id="design-system"></a>**Design system.** A CI run that changes a [design system input](../../../design/CANVAS.md#changing-the-design-system) does steps 1 to 3 of that section: it commits the copy that `npm run design-system:copy` writes. Only a local session that the tech lead starts does step 4. If a board shows the change:

- In a CI run, ask in the PR. Leave the PR a draft.
- In a local session, run step 4. If a step needs a claude.ai sign-in that the session lacks, ask the tech lead. Then leave the PR a draft.

## While you build

<a id="missing-components"></a>**Missing components.** A screen plan has a `## Components` table. If the diff fits the size cap of the [too-big rule](#too-big), build a missing component in the same Spec. Give the component its own commit, with its test.

If not, do these steps:

- Stop.
- File a Spec for the component.
- Set the screen Spec to `status: blocked`.
- Set its "blocked by" link to that Spec ([linking issues](../../../docs/how-we-work.md#linking-issues)).

Build no stand-in. A style that you copy from another component is a stand-in.

If a Spec builds a shared component, add it to `CONTROLS`. Run steps 2 to 4 of [Changing the design system](../../../design/CANVAS.md#changing-the-design-system) on the same branch ([`COMPONENTS.md`](../../../design/COMPONENTS.md)).

<a id="too-big"></a>**Too big.** A plan that passes its word budget is too big. Do these steps:

- Stop.
- Commit what works.
- Ask the tech lead to split the Spec.

A diff that will pass the line cap of `scripts/pr-checks.mts` is not a stop:

- A plan run writes a size decision. Its options are "accept the size" and "split the Spec". It recommends "accept the size".
- The plan run then drafts the whole plan and opens the plan PR.
- No build stops for the line cap. If the approved plan accepts the size, the build writes nothing more about it.
- If the plan has no accepted size, and the diff passes the line cap, the build writes a "Big:" line that gives the size. The PR stays a draft.

<a id="unlikely-cases"></a>**Unlikely cases.** A case is unlikely if no shown input, user path or past incident reaches it. For an unlikely case (a race, a security edge case or an extra guard), write no code. Write its three parts:

- the failure;
- its likelihood;
- the cost of a fix.

The tech lead decides whether to build it. [`security.md`](security.md), the [Data rules](data.md) and acceptance checks are never unlikely: build them.

| Run                               | What to do                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Refine                            | Do not ask about it in the check round. Write it in the Spec under **Flagged concerns**                          |
| Plan                              | Write it in the plan under **Risks**                                                                             |
| CI build                          | Write it in the final PR comment                                                                                 |
| Review                            | Start the finding with `Unlikely case:`. Label it **PLAUSIBLE**. Put it in the one `gh pr comment`               |
| Fix review                        | On a finding that starts with `Unlikely case:`, edit no plan or Spec. Write it in the final comment              |
| `build-local`, `fix-review-local` | Ask the tech lead, with the three parts. After the answer, write the outcome in one line in the final PR comment |
| Any other run                     | Write it in the Spec under **Flagged concerns**, in the plan under **Risks**, or in a PR comment                 |
