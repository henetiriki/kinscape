# Code rules

The reviewer flags a broken rule. It names the refactoring that fixes it, for example:

- Extract Function
- Split Phase
- Move Function
- Remove Dead Code

## Code smells

- Keep logic in one place: no copied helper, and no second implementation of one port.
- Keep a function to one phase.
- Follow the [missing-components rule](scope.md#missing-components).
- Define a type or constant once. Search for its name first.
- If a domain type exists (`Day`, branded ids, `lib/domain/validity/`), use it, not a list of primitives.

## Placement

- Put each new file where `docs/architecture.md` › _Where does X go_ and its layer table say (no domain type under `lib/ui`).
- Follow the pattern rows of `docs/architecture.md` and `docs/patterns/` whose _Enforced by_ is "Review".
- Follow the naming rule in [`AGENTS.md` › _Source of truth_](../../../AGENTS.md#source-of-truth).

## Pattern table

- When you add a pattern, rule or guard, name the test or lint rule that fails when it breaks. When you call a rule "enforced", do the same. Write "Review" only for a rule no test can express.
- List a new top-level folder or script in the _Where_ column of its pattern rows.
- Add a new path in a _Where_ cell of a pattern file to the `paths:` of that file too.

## Scale

On a request path, calculate the number at M4 scale. M4 has about 1,640 Boundary versions and the Pin counts of the NFRs in `docs/requirements.md`. Do not:

- parse or load reference data per request without a memo;
- loop in a nested or pairwise way over Boundary versions or Pins;
- return a response that grows with the Tree with no pagination or cap.
