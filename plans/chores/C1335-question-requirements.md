# Plan: C1335: Let /refine question the requirements

- **Spec:** #1335
- **Requirement IDs:** None: a process Chore. The check 4 dry run cites [BND-07](../../docs/requirements.md#bnd-07).
- **Status:** approved

## Approach

Add one paragraph to `docs/how-we-work.md` that says the requirements are a draft. Replace the **Cite requirement IDs** bullet of the `/refine` skill with a **Question the requirements** rule. Each mode links that rule. One new section of `filing.md` files the doubt Intent at the hand-over.

1. `docs/how-we-work.md` › _Which issue do I need?_: add this paragraph under the table:

   > <a id="requirements-are-a-draft"></a>**The requirements are a draft.** [The requirements](requirements.md) can hold gaps, false assumptions and wrong facts. When evidence disagrees with a requirement, or no evidence supports it, question the requirement. A Spec departs from a requirement only through a decision. A change to the requirements needs an Intent, as the table above says.

2. `SKILL.md` › _Rules for every mode_: replace the last bullet with this rule. The anchor lets the mode files link it.

   > - <a id="question-the-requirements"></a>**Question the requirements** ([why](../../../docs/how-we-work.md#requirements-are-a-draft)):
   >   - Cite requirement IDs. Do not invent requirements.
   >   - Check each requirement, acceptance check and date that the draft uses. Check it against the repo, merged Specs, plans and outside sources.
   >   - Write each doubt as a [decision](../../../docs/how-we-work.md#decisions), with its evidence as a path, an issue number or a link.
   >   - If a doubt has no evidence, raise it. Mark it `Unchecked`.

3. `SKILL.md` › _Filing with gh_: add one sentence. "If the session wrote a doubt, then file the doubt Intent as [filing.md](filing.md#file-a-doubt-intent) says."
4. `filing.md`: add a section **File a doubt Intent**. Each mode except `intent [idea]` runs it last, after its own filing or edit. So a filed issue can hold the decision. The steps:
   1. If the session wrote no doubt, skip this section.
   2. Draft one Intent from form `1-intent.yml`, with the title `Intent: Check <IDs> in the requirements`. List each doubted ID in _Related requirement IDs_. Fill the other boxes as the form says.
   3. Under _Open questions_, write one line for each doubt: the ID, its evidence and its decision. If a filed issue holds the decision, give `#<n> D<k>`. If not, give the full text of the decision.
   4. End _Open questions_ with: "To keep a requirement, delete its line. If no line is left, close this Intent."
   5. Ask "File the doubt Intent now?" as a question of its own. If the answer is not yes, file nothing.
   6. After a yes, write the body as filing steps 4 to 6 say. Run `gh issue create` with `--type Intent` and the form's `status: draft` label.
5. `chore.md` › _What to settle_, after "A Chore has no decisions box.", and `bug.md` › _What to settle_: add one sentence. "Write each doubt as a decision under _Open questions_ of the [doubt Intent](filing.md#file-a-doubt-intent)."
6. `intent.md` › _What to find out_: add one sentence after the first. "Write each doubt of [Question the requirements](SKILL.md#question-the-requirements) under _Open questions_ of this Intent. File no second Intent."
7. `slice-milestone.md` and `slice-intent.md`, _Before the first question_ step 5: add one sentence. "Before you slice, follow [Question the requirements](SKILL.md#question-the-requirements)."
8. Word budgets: `how-we-work.md` and `filing.md` are at or near their budgets. First trim words in the same file, with no change to a rule. If that is not enough, raise that budget in `scripts/word-count.mts` by 60 words or fewer. Change its row in `word-count.test.ts`. Write one `## Deviations` line for each raise.

`spec.md` has no _Hand-over_ heading. Its hand-over is Write in _Editing a filed issue_, which reaches _Filing with gh_. So `spec.md` needs no change.

## Alternatives considered

- Each mode file holds the doubt-Intent steps: six copies. The issue puts the steps in `filing.md`.
- A rule in `.claude/rules/`: the issue Constraints forbid it.

## Files that change

| File                                       | New / changed | What                                                              |
| ------------------------------------------ | ------------- | ----------------------------------------------------------------- |
| `docs/how-we-work.md`                      | changed       | The **The requirements are a draft** paragraph                    |
| `.claude/skills/refine/SKILL.md`           | changed       | The **Question the requirements** rule; the _Filing with gh_ link |
| `.claude/skills/refine/filing.md`          | changed       | The **File a doubt Intent** section                               |
| `.claude/skills/refine/chore.md`           | changed       | The doubt sentence                                                |
| `.claude/skills/refine/bug.md`             | changed       | The doubt sentence                                                |
| `.claude/skills/refine/intent.md`          | changed       | The doubt sentence for the PO's Intent                            |
| `.claude/skills/refine/slice-milestone.md` | changed       | Step 5 link                                                       |
| `.claude/skills/refine/slice-intent.md`    | changed       | Step 5 link                                                       |
| `scripts/__tests__/refine-skill.test.ts`   | changed       | Tests for checks 1 to 3, and the doubt-Intent section             |
| `scripts/word-count.mts`                   | changed       | Only if a trim is not enough: raise a budget by 60 words or fewer |
| `scripts/__tests__/word-count.test.ts`     | changed       | Only with a raise: the row of that budget                         |

Each `.claude/skills/` row is a hand-back path. `claude-hand-back.yml` labels the PR `hand-back`.

## Order of work

1. CI build: add the tests to `refine-skill.test.ts`. Run them. Paste a failing line in the PR Evidence.
2. CI build: add the `how-we-work.md` paragraph. Trim or raise its budget. The `how-we-work.md` test passes. The skill tests stay red.
3. Local session (tech lead): build each `.claude/skills/` row. Trim or raise the `SKILL.md` and `filing.md` budgets. The tests pass.
4. Local session: do the check 4 dry run of `/refine intent M4`. Follow the new skill text of the branch by hand, in the scratchpad, up to the hand-over. File nothing. Paste the draft BND-07 decision and the draft doubt Intent in the PR Evidence.
5. Run all of the Commands of `AGENTS.md`.

## Risks

- `filing.md` and `how-we-work.md` have little room. The trim can remove a word that a test or a reader needs. After each trim, run `npm run words` and `refine-skill.test.ts`.
- `rule-copies.test.ts` fails if a new sentence of eight or more words copies a topic-file sentence. Write each new sentence in its own words.
- M4 in `docs/requirements.md` › _Build milestones_ cites BND-03 to BND-05, not BND-07. The dry run reaches BND-07 only through the 1877–1881 annexation date of _Boundary data to build_. If the dry run does not reach BND-07, the rule text is too weak. Then strengthen the "date" step. Run the dry run again.

## Proof

| Acceptance check                          | Proven by                                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1. The paragraph and its anchor           | `refine-skill.test.ts`: `how-we-work.md` holds `requirements-are-a-draft`                                |
| 2. The rule and its link                  | `refine-skill.test.ts`: _Rules for every mode_ holds the rule, the link and "Do not invent requirements" |
| 3. The step 5 links and the two sentences | `refine-skill.test.ts`: step 5 of each slice file; `chore.md` and `bug.md` text                          |
| 4. The BND-07 dry run                     | The local session's draft output in the PR Evidence                                                      |
| 5. `npm run words` passes                 | `npm run words` in CI                                                                                    |

## Out of scope

- `docs/requirements.md`: an Intent changes it.
- `.github/agent/` and `.claude/rules/`.

## Deviations

<!-- Add these during the build. One line each: what changed, why, the commit. -->

- `filing.md` budget raised from 1290 to 1350: the new section needed 109 words, and a trim with no rule change freed 49.
- `filing.md` step 6 of _File a doubt Intent_ reuses filing steps 4 to 7 with `--type Intent`, in place of a full `gh issue create` line: fewer words, same command.
- `scripts/doc-links.mts`: the two slice files join the refine entry of `ALLOWLIST`. Their new links to `SKILL.md` close a cycle, as `chore.md` and `intent.md` already do.
- The _Hand-over_ of `chore.md`, `bug.md`, `slice-intent.md` and `slice-milestone.md` links _File a doubt Intent_ before "Stop there.": without it, a mode stops before the section runs.
