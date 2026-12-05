# What to look for

## Rules

Check the diff against `.claude/rules/topics/security.md` and the [Data rules](../../.claude/rules/topics/data.md#data-rules). Quote each rule that it breaks. In the checkout, `AGENTS.md`, `.claude/rules/topics/`, `docs/patterns/` and `docs/architecture.md` are not the PR's copies; the PR's changes to them are in the diff.

Flag a test change that the [failing-tests rule](../../.claude/rules/topics/tests.md#failing-tests) does not allow. Never suggest `## Deviations` alone as the fix. Flag a new `v8 ignore` with no reason ([test rules](../../.claude/rules/topics/tests.md)).

When the diff moves or adds code in a new top-level folder, check that the guards and configs listing folders (`ROOTS`, globs, ignore lists) include it.

Flag a rule or fact that the diff adds to a `.md` file if another doc or prompt says it. Also flag one that contradicts a topic file (a file in `.claude/rules/topics/`). Name the owner in the [docs owner table](../../docs/README.md). Link to that file from the other (`.claude/rules/topics/writing.md`).

Check that the lines the diff adds follow `.claude/rules/topics/writing.md`. An STE break is not a style nit. Report all breaks in one finding that lists each line.

## Code smells (not style)

Check the diff against the [Code smells](../../.claude/rules/topics/code.md#code-smells) section. Name the refactoring that fixes a break, for example:

- Extract Function
- Split Phase
- Move Function
- Remove Dead Code

## Placement

Check the diff against these rules:

- [_Where does X go_](../../docs/architecture.md#where-does-x-go);
- the layer table in [Enforcement](../../docs/architecture.md#enforcement);
- the rows of [Patterns](../../docs/architecture.md#patterns) and `docs/patterns/` whose _Enforced by_ is "Review";
- the naming rule in [`AGENTS.md` › _Source of truth_](../../AGENTS.md#source-of-truth).

## Pattern table

Check the diff against the rules above the table in [Patterns](../../docs/architecture.md#patterns).

## New surface

- A new page, route handler or server action: reached through the gate and `openTree` with a Viewer, validates its input, and takes no Tree or Account id from the client.
- A new environment variable, secret or service: in `server/env.mts`, with a row, and as [_New infrastructure_](../../.claude/rules/topics/security.md#new-infrastructure) says.
- A new dependency or asset: licence and origin recorded (NFR-08, `data/sources.json` or a file beside it); a pinned version gives its reason.

## Test quality

Check the diff against the [Test quality](../../.claude/rules/topics/tests.md#test-quality) section.

## Decision reversal

Search `plans/` and the Spec for each concept the diff removes or changes. If an earlier plan or Spec decided it, the plan's `## Decisions` says so and links that decision. Report a silent reversal as a plan departure.

## Stale facts

When the diff changes behaviour a doc describes (a setting, a default, a path, who may approve), flag the sentence now wrong and name the file that owns it.

## Scale

Check the diff against the [Scale](../../.claude/rules/topics/code.md#scale) section.

## Workflows

When the diff changes a workflow or action, check it against [Workflows](../../.claude/rules/topics/security.md#workflows).
