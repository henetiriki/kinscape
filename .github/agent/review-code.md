# What to look for

Read `docs/code-rules.md` and each file in `docs/code-rules/` in the checkout.

## Rules

Check the diff against `docs/security.md` and the Data rules in `AGENTS.md`, quoting the rule broken. In the checkout, `AGENTS.md`, `docs/security.md`, `docs/writing.md`, `docs/code-rules.md` and `docs/code-rules/` are `main`'s; the PR's changes to them are in the diff.

Check that the lines the diff adds follow `docs/writing.md`. An STE break is not a style nit. Report all breaks in one finding that lists each line.

## Code smells (not style)

Check the diff against the [Code smells](../../docs/code-rules.md#code-smells-not-style) section.

## Placement

Check the diff against the [Placement](../../docs/code-rules.md#placement) section.

## Pattern table

Check the diff against the [Pattern table](../../docs/code-rules/pattern-table.md#pattern-table) section.

## New surface

- A new page, route handler or server action: reached through the gate and `openTree` with a Viewer, validates its input, and takes no Tree or Account id from the client.
- A new environment variable, secret or service: in `server/env.mts`, with a row, and as [_New infrastructure_](../../docs/security.md#new-infrastructure) says.
- A new dependency or asset: licence and origin recorded (NFR-08, `data/sources.json` or a file beside it); a pinned version gives its reason.

## Test quality

Check the diff against the [Test quality](../../docs/code-rules/test-quality.md#test-quality) section.

## Scale

Check the diff against the [Scale](../../docs/code-rules/scale.md#scale) section.

## Workflows

When the diff changes a workflow or action, check it against [Workflows](../../docs/security.md#workflows).
