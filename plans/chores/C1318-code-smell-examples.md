# Plan: C1318: The code rules keep only the smells that the review finds, each with an example

- **Spec:** #1318
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

`code.md` keeps an intro, four smell rules and `## Scale`. The Placement and Pattern table rules move to their real homes. The review reads those homes from `main`.

**`code.md`.**

- The intro says: "Follow these rules when you write code. The review flags a break of each."
- `## Code smells` holds four list items. Each item has a bold label, what to do, one `Why:` sentence and one `Example:` line. An example has the form ``Example: `<file>` › `<name>`.``
- The examples:

| Rule                   | Example                                               | Why it keeps the rule                                   |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| One home               | `app/components/foundation/focus.module.css` › `ring` | Each control takes the focus ring with `composes`       |
| Derive from the source | `lib/domain/boundaries/types.ts` › `Source`           | `z.output<typeof sourceRow>` derives it from the schema |
| One phase              | `scripts/hand-back.mts` › `tableRows`                 | It only parses the table; `isHandBack` judges each path |
| Domain types           | `lib/domain/validity/types.ts` › `Validity`           | `validFrom` and `validTo` are `Day`, not `number`       |

- The One home rule links `docs/patterns/components.md` for the `composes` row. A table row has no anchor, so the link names the file and the row title.
- `## Scale` stays byte for byte.

**`docs/architecture.md` › Patterns.** The three Pattern table rules go above the table as a list. Their text stays. The heading slug `#patterns` is their anchor.

**The review.**

- `review-code.md` › Rules: the "not the PR's copies" sentence also names `docs/architecture.md`.
- `review-code.md` › Code smells: link `code.md#code-smells`. Add: "Name the refactoring that fixes a break, for example Extract Function, Split Phase, Move Function or Remove Dead Code."
- `review-code.md` › Placement: link these four targets:
  - `docs/architecture.md#where-does-x-go`;
  - `docs/architecture.md#enforcement` (the layer table);
  - `docs/architecture.md#patterns` and `docs/patterns/`, for the rows whose _Enforced by_ is "Review";
  - `AGENTS.md#source-of-truth`, for the naming rule.
- `review-code.md` › Pattern table: link `docs/architecture.md#patterns`.
- `review.md`: the smell-or-placement line links `code.md#code-smells` and `review-code.md` › Placement.
- `claude-code-review.yml`: add `docs/architecture.md` to `main_files`. Also add it to the `for f in` list and the `git status` list of the "Put main's rule files in the checkout" step. Claude reads the checkout, so without this copy the review reads the PR's copy. The Constraint and the Rules sentence need main's copy.

**Tests.**

- A new `scripts/__tests__/code-rules.test.ts` reads `code.md` › Code smells. It expects four items. For each `Example:` line, it expects the file on disk and the name in that file. It also expects the three Pattern table rules in `docs/architecture.md` › Patterns.
- `load-agent-files.test.ts`:
  - `mainFiles()` and the copy-step lists add `docs/architecture.md`.
  - The rows of "points the group … to rules" change: Placement and Pattern table point to `docs/architecture.md`.
  - That test counts `- ` lines in the section. _Where does X go_ is a table, so the test also counts table rows.
- `plan-rule-citations.test.ts`: `code.md` has the sections Code smells and Scale.

`docs/architecture.md` is not a hand-back path, so a PR can change it with no tech-lead build. The review reads main's copy, so a PR cannot change the rules that judge it.

## Decisions

**D1 · The link cycle of the new links** · Decides: Tech lead

The `review.md` link to `review-code.md#placement` closes a link cycle through `docs/README.md`. `doc-links.test.ts` rejects it. Done check 4 needs only the `review-code.md` links.

- ~~**A.** Add `review-code.md`, `docs/README.md`, `design/DESIGN.md` and `.github/workflows/README.md` to the topic-files entry of `ALLOWLIST`. Keep the link.~~
- **B.** In `review.md`, name the Placement rules of `review-code.md` as text. Change no `ALLOWLIST` entry.

**Answer: B** (Tech lead)

**Earlier decision.** [C851 D3](C851-arrow-link.md#deviations) made `code-rules.md` link the missing-components rule. Issue #1318 removes that link from `code.md`. `scope.md` still owns the rule, and each session loads it.

## Files that change

| File                                                             | New / changed | What                                                                                   |
| ---------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------- |
| `.claude/rules/topics/code.md`                                   | changed       | Intro, four smell rules with examples, `## Scale` the same. Hand-back                  |
| `docs/architecture.md`                                           | changed       | The three Pattern table rules above the Patterns table                                 |
| `.github/agent/review-code.md`                                   | changed       | Rules sentence, refactoring rule, Placement links, Pattern table link. Hand-back       |
| `.github/agent/review.md`                                        | changed       | The smell-or-placement line links the new homes. Hand-back                             |
| `.github/workflows/claude-code-review.yml`                       | changed       | `docs/architecture.md` in `main_files` and in the copy step. Hand-back                 |
| `scripts/__tests__/code-rules.test.ts`                           | new           | Each smell example names a file and a name on disk                                     |
| `scripts/__tests__/markdown.ts`, `markdown.test.ts`              | new           | `section()` and `ruleLines()`, which both rule tests import                            |
| `scripts/__tests__/load-agent-files.test.ts`                     | changed       | `mainFiles()`, copy-step lists, group rows and table-row count                         |
| `scripts/__tests__/plan-rule-citations.test.ts`                  | changed       | The `code.md` sections                                                                 |
| `scripts/word-count.mts`, `scripts/__tests__/word-count.test.ts` | changed       | Raise the `docs/architecture.md` and `review-code.md` budgets if `npm run words` fails |

## Order of work

1. CI: `docs/architecture.md`, then `code-rules.test.ts` and the test changes.
2. Tech lead, local session: `code.md`, `review-code.md`, `review.md` and `claude-code-review.yml`.
3. Run `npm run words`. Raise a budget only for a file other than `code.md`.
4. Run all of `AGENTS.md` › Commands.

## Risks

- **The review of this PR uses main's rules.** `claude-code-review.yml` differs from main's, so Claude does not review this PR. The tech lead reviews the workflow change by hand.
- **An example goes stale.** A later PR renames `ring`, `Source`, `tableRows` or `Validity`. `code-rules.test.ts` fails, and that PR updates the example.
- **`code.md` passes 310 words.** Each rule gets about 45 words. If the draft passes the budget, cut the `Why:` lines first.

## Proof

| Acceptance check                                           | Proven by                                                          |
| ---------------------------------------------------------- | ------------------------------------------------------------------ |
| 1. `code.md` holds intro, four rules and Scale only        | `plan-rule-citations.test.ts` sections; `code-rules.test.ts` count |
| 2. Each rule has a reason and an example on `main`         | `code-rules.test.ts`                                               |
| 3. `docs/architecture.md` › Patterns holds the three rules | `code-rules.test.ts`                                               |
| 4. `review-code.md` refactoring rule and links             | `load-agent-files.test.ts` group rows; review of the diff          |
| 5. `main_files`, `mainFiles()` and the Rules sentence      | `load-agent-files.test.ts` main-files and copy-step tests          |
| 6. `## Scale` is the same                                  | `git diff origin/main -- .claude/rules/topics/code.md`             |
| 7. No link to a removed anchor; new anchors pinned         | `doc-links.test.ts`; `load-agent-files.test.ts` group rows         |
| 8. `code.md` within 310 words                              | `npm run words`; `word-count.test.ts` keeps 310                    |
| 9. The checks pass                                         | All of `AGENTS.md` › Commands                                      |

## Out of scope

- Any `docs/patterns/` file.
- `paths:` frontmatter for `code.md`.

## Deviations

- The `docs/architecture.md` budget is 680 words, not a smaller rise: the three rules add 72 words.
- `review.md` links `code.md#code-smells` and names the Placement rules of `review-code.md` as text (D1).
- `code-rules.test.ts` matches the declaration of each example name, not a substring: `ringInner` holds `ring`.
- The `## ` section splitter and the rule-line count move to `scripts/__tests__/markdown.ts`. The count skips a table header by position, not by its words.
- The _Where does X go_ row of `lib/ui/` says "with no domain type". That part of the removed Placement section had no other home.
- The comment of the copy step in `claude-code-review.yml` names the other rule files, not only the imports of `CLAUDE.md`.
- `review-code.md` lists the four refactorings as a vertical list, not one sentence (STE rule 15).
- The Domain types example says "Each date is a `Day`": `validTo` is `Day | null`.
- The One phase rule names `max-lines-per-function`, not its limit: the value lives in `eslint.config.mjs`.
