# Plan: C1292: A refine round checks each option against the Intent, and leaves no choice to the plan

- **Spec:** #1292
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

Two skill files get the words of the Chore, and one test file pins them. No budget changes: the 650-word `.claude/skills/` entry of `scripts/word-count.mts` covers `evidence.md` and `spec.md`, and both stay far below it.

**`evidence.md`.** Add practices 7 and 8 at the end of _Refine round_, after practice 6, with the words of _What to change_ item 1. Practice 8 names `.github/agent/refresh.md` › Plan run step 3 in a code span. `scripts/doc-links.mts` strips code spans before it reads links, so no link cycle with `refresh.md` step 2 forms.

**`spec.md`.** Add two sentences at the end of _Edit a filed Spec_ step 5: "If an answer changes the body, rewrite each earlier option line that now contradicts the body. Keep its Answer line." Step 5 then has four sentences. No step number moves.

## Alternatives considered

- A markdown link from practice 8 to `refresh.md`: the Constraints forbid it, and it needs a new `ALLOWLIST` entry in `doc-links.mts`.
- The two `spec.md` sentences after the first sentence of step 5: the end of the step keeps the existing rule first and adds the new rule after it.

## Files that change

| File                                     | New / changed | What                                                                                                                                                                                |
| ---------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude/skills/refine/evidence.md`      | Changed       | Practices 7 and 8 at the end of _Refine round_                                                                                                                                      |
| `.claude/skills/refine/spec.md`          | Changed       | Two sentences at the end of _Edit a filed Spec_ step 5                                                                                                                              |
| `scripts/__tests__/refine-skill.test.ts` | Changed       | The test "holds three fact practices and three refine-round practices" becomes "… five refine-round practices", with keys for items 7 and 8; a new test pins the `spec.md` sentence |

## Order of work

1. In `refine-skill.test.ts`, add the keys for items 7 and 8 to the evidence test:
   - Item 7: `[round, 'answered decisions']`.
   - Item 8: ``[round, '`.github/agent/refresh.md` › Plan run step 3']``.
   - Assert that item 8 holds no `](`.
2. Add a test that `item(read('spec.md'), 5)` holds the sentence of acceptance check 2. See each new assertion fail on the missing text.
3. Add practices 7 and 8 to `evidence.md`. Add the two sentences to `spec.md` step 5.
4. Run `npm run words` and each check in `AGENTS.md` › Commands.

## Risks

- **Two edits of `spec.md`.** #1293 rewrites _Estimate_ in `spec.md`, and this Chore blocks it. The two edits touch different sections, and no related issue holds a value for practices 7 and 8 or for step 5. #1293 rebases on this merge. Its word count starts about 20 words higher, and the budget of 650 has room for both.
- **Struck options.** The new step 5 sentence says "each earlier option line". A reader can apply it to an option that `docs/how-we-work.md` › Decisions marks with strikethrough. The tally rows on #1247 name chosen options only. The build adds no words to narrow it: acceptance check 2 pins the sentence. The tech lead can file a Chore if a round rewrites a struck option.

## Proof

| Acceptance check                                                                        | Proven by                                                                                                                    |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1. _Refine round_ holds practices 7 and 8; practice 8 names `refresh.md` in a code span | The changed evidence test in `refine-skill.test.ts`: items 7 and 8 and their keys in _Refine round_                          |
| 2. `spec.md` step 5 holds the sentence                                                  | The new `spec.md` test in `refine-skill.test.ts`                                                                             |
| 3. `npm run words` passes; no budget rises                                              | `npm run words`; `git diff origin/main -- scripts/word-count.mts` is empty                                                   |
| Constraints: `how-we-work.md` and `refresh.md` unchanged; practice 8 does not link      | `git diff --stat origin/main` lists only the three files above and this plan; the `](` assertion; `doc-links.test.ts` passes |

## Out of scope

- The Estimate rules in `spec.md`: #1293.
- `chore.md`, `bug.md` and `slice-intent.md`: the Chore names only `spec.md` for the step 5 rule.

## Deviations
