# How we work on KinScape

Claude writes most drafts and code; people make the decisions. The **product owner** (PO) decides what the user sees. The **tech lead** decides how to build it.

## Intent, Spec, Plan

- **Intent:** the outcome wanted, and why. Each milestone in [the requirements](requirements.md#build-milestones) (M1–M6) has its own Intent issue, and it starts approved. A milestone's Intent is the umbrella of its child Intents (`M2.16`). The tech lead files each child Intent, and it starts approved too.
- **Spec:** one slice of an Intent: what will change and how we'll know it works. It is small enough for one pull request. The PO approves a Spec that changes what the user sees. The tech lead approves an engineering-only Spec. Its id is the milestone and a sequence (`M1.4`). A Spec of a child Intent adds its number (`M2.16.1`). An Intent outside the milestones gets a short prefix (`DM.1`).
- File a Spec with its Intent's number, not `M<n>` (except M0). Otherwise GitHub does not link it as a sub-issue. When its last Spec closes, a workflow sets the Intent to `status: ready-for-po`. The PO checks the outcome and closes it. When the last child Intent of an umbrella closes, the PO checks the umbrella and closes it.
- **Bug, Chore:** take a Spec's path, with ids `B<n>` and `C<n>`.
- **Plan:** how to build a Spec, Bug or Chore, for example `plans/M0.1-hello-vercel.md` ([rules](../.claude/rules/topics/plans.md)). It gives these parts:
  - files;
  - order of work;
  - risks;
  - proof.

## The loop

```
Intent ──► Design ──► Spec ──► Plan ──► Build & test ──► Preview ──► Live ──► Feedback ──┐
  ▲                                                                                      │
  └──────────────────────────────────────────────────────────────────────────────────────┘
```

| Stage            | What happens                                                                                                                                                                                                                | Who decides                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| **Intent**       | A milestone's Intent issue, a child Intent that the tech lead files, or a new idea the PO files                                                                                                                             | PO                            |
| **Design**       | A user-visible Intent gets a design Spec. The tech lead's local Claude Code session draws its boards ([design path](../design/CANVAS.md)). A [workflow](../design/CANVAS.md#making-the-snapshots-and-jpgs) renders the JPGs | Tech lead                     |
| **Spec**         | Claude slices the Intent and flags decisions; an undesigned screen is a Flagged concern                                                                                                                                     | PO or tech lead (see _Spec_)  |
| **Plan**         | Claude plans each Spec, Bug or Chore                                                                                                                                                                                        | Tech lead                     |
| **Build & test** | Claude writes code and tests; done only when checks pass                                                                                                                                                                    | Tech lead reviews             |
| **Preview**      | A visible change gets a preview link to try against the acceptance checks                                                                                                                                                   | One approval, PO or tech lead |
| **Live**         | A merge to `main` deploys production. See [Live](building.md#live).                                                                                                                                                         | Tech lead                     |
| **Feedback**     | Bugs and ideas become issues                                                                                                                                                                                                | PO prioritises                |

## Which issue do I need?

| I want to...                                                                                                          | Open a                                                                                                 | Who approves | Starts as               |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------ | ----------------------- |
| Start the next milestone                                                                                              | Nothing: the tech lead runs `/refine intent M<n>`                                                      | None         | `status: ready-for-dev` |
| Add or change something not in a milestone                                                                            | **Intent**                                                                                             | PO           | `status: draft`         |
| Change a requirement, key term, number, priority or acceptance check in [the requirements](requirements.md)           | **Intent**                                                                                             | PO           | `status: draft`         |
| Fix links, anchors, headings, table layout or typos in [the requirements](requirements.md). Keep each `<a id>` anchor | **Chore**                                                                                              | Tech lead    | `status: ready-for-dev` |
| Report something broken                                                                                               | **Bug** (the tech lead may run `/refine bug <number>`, then sets `status: ready-for-agent`)            | Nobody       | `status: ready-for-dev` |
| Change tooling, CI, docs, process or settings                                                                         | **Chore** (tech lead; draft with `/refine chore`; [how it's built](building.md#specs-bugs-and-chores)) | Tech lead    | `status: ready-for-dev` |

<a id="requirements-are-a-draft"></a>**The requirements are a draft.** [The requirements](requirements.md) can hold gaps, false assumptions and wrong facts. When evidence disagrees with a requirement, or no evidence supports it, question the requirement. A Spec departs from a requirement only through a decision. A change to the requirements needs an Intent, as the table above says.

## Drafting with Claude

The `/refine` skill asks questions until you agree, then drafts the issue.

**Run `/refine` on Opus with High effort.** On another model, it says what to run.

- **PO:** run `/refine intent` and answer in plain language.
- **Tech lead:** run `/refine intent M<n>` to slice a milestone into child Intents. Run `/refine intent <Intent number>` to slice an Intent into Specs.

## Decisions

Write each PO or tech-lead decision like this:

```
**D1 · <title>** · Decides: PO | Tech lead

<question>
- **A.** <option and what follows>
- **B.** …
- **Other:** your own.

Recommended: A, because …
```

**The recommendation.**

- Recommend the option that you would choose if all options had the same cost.
- If that option needs a refactor first, write the refactor in the option as a step. Recommend the option anyway.
- Write the cost of each option in its line. Do not give the cost as the reason after "because".
- If a cheaper option loses little, name it after the reason. Then say what it loses.

A **Blocking** decision stops the plan until it has an answer. Any other decision can wait for the plan's approving review. Claude builds nothing while a decision is open.

Answer with `D1: B` or `D1: other, <your option>`:

- On an issue, start the comment with `@claude`, or nothing records it. In a plan PR's approving review, you need no `@claude`.
- Claude records the answer. It edits the issue body as [`shared-ci.md`](../.github/agent/shared-ci.md) says.
- The rewrite adds `**Answer: B** (PO)` under the decision and marks each option not chosen with strikethrough (`~~…~~`). It also rewords any Summary, Behaviour or Acceptance check that the answer changes.
- A respond run records a plan answer as the [plan PR flow](../.claude/rules/topics/plans.md#plan-pr-flow) says.
- Hard-to-reverse engineering choices go to the tech lead, even in a Spec the PO approves.

## Lists and Data Specs

A List holds each row once. A Data Spec names the path of its List in its Summary. The plan of a Data Spec links the parts of the List and names the row ids. The plan does not copy any date, place or page. The [List rule](../.claude/rules/topics/plans.md#lists) gives the steps.

## Roles and labels: whose turn is it?

- **Product owner:** writes Intents, answers questions, approves Specs that change what the user sees, tries previews, reports bugs.
- **Tech lead:** files the child Intents of a milestone, approves plans and engineering-only Specs, sets `status: ready-for-agent`, reviews and merges pull requests, owns secrets.
- **Claude:** drafts Specs and plans, builds, tests and fixes review comments. Approves nothing.

Each issue has one Type (Intent, Spec, Bug, Chore) and one status label.

| Label                     | Meaning                                                              | Ball is with                                             |
| ------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| `status: draft`           | Still being written, or freed by a closed blocker                    | Author, or the tech lead for a freed issue               |
| `status: ready-for-po`    | Needs the PO to read, answer, approve or try a preview               | **PO**                                                   |
| `status: ready-for-dev`   | Approved; a person picks it up                                       | Tech lead                                                |
| `status: ready-for-agent` | Claude's turn; the tech lead's label starts a plan                   | Claude                                                   |
| `status: blocked`         | Waiting on someone outside the team, a failed agent run or a blocker | Whoever the latest comment names, or the blocker's owner |

An open decision is not `blocked`: the ball is with whoever decides it.

## Linking issues

- If an open issue must close first, set GitHub's "blocked by" link. It stops the plan and build. When the blocker closes, `blocked` becomes `draft`. The tech lead checks the issue, then sets its status.
- On a blocked Bug or Chore, also set `status: blocked`. A draft Spec keeps `status: draft`.
- If an earlier issue is the reason for this one, set the "relates to" link. For a Bug, it is the cause. For a Spec or Chore, it is the issue that it continues.
- Write no `Blocked by #n` or `Relates to #n` in a body. If a reader would misuse a link, write the reason.
- Set a link with one of these:
  - the issue sidebar;
  - `gh issue edit <n> --add-blocked-by <m>`;
  - the `addRelatesTo` mutation.

  Run each `gh api graphql` call alone ([`shared-ci.md`](../.github/agent/shared-ci.md), [`shared-local-pr.md`](../.github/agent/shared-local-pr.md)).
