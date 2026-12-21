# Code rules

Follow these rules when you write code. The review flags a break of each.

## Code smells

- **One home.** Give a helper, a test setup or a CSS block one home. Import it. In CSS, use `composes`, as the _Variants are data attributes_ row of [`docs/patterns/components.md`](../../../docs/patterns/components.md) says.
  If `lint:copies` fails, merge the copies, those of the PR first. Do not raise a limit. Give an intended copy a `jscpd:ignore-start -- <reason>` marker. End the copy with `jscpd:ignore-end`.
  Why: a fix to one copy misses the other copies.
  Example: `app/components/foundation/focus.module.css` › `ring`. Each control takes the focus ring with `composes`.
- **Derive from the source.** Import or derive a constant, a type or a list from its source (a schema, a token or a union). Do not type it again.
  Why: a value that you type again drifts from its source with no error.
  Example: `lib/domain/boundaries/types.ts` › `Source`. `z.output<typeof sourceRow>` derives it from the schema.
- **One phase.** Keep a function to one phase. Lint (`max-lines-per-function`) stops a long function. Also split a shorter function that has two phases.
  Why: you can then test and change each phase alone.
  Example: `scripts/hand-back.mts` › `tableRows`. It only parses the table; `isHandBack` judges each path.
- **Domain types.** If a domain type exists (`Day`, branded ids, `lib/domain/validity/`), use it, not a primitive.
  Why: the type checker then stops a wrong value.
  Example: `lib/domain/validity/types.ts` › `Validity`. Each date is a `Day`, not a `number`.

## Scale

On a request path, calculate the number at M4 scale. M4 has about 1,640 Boundary versions and the Pin counts of the NFRs in `docs/requirements.md`. Do not:

- parse or load reference data per request without a memo;
- loop in a nested or pairwise way over Boundary versions or Pins;
- return a response that grows with the Tree with no pagination or cap.
