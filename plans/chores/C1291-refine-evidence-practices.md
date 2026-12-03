# Plan: C1291: A refine round backs each fact with its source, a grep or a dry run

- **Spec:** #1291
- **Requirement IDs:** None: a process Chore.
- **Status:** approved

## Approach

A new file, `.claude/skills/refine/evidence.md`, holds six practices in two sections, _Facts_ and _Refine round_ (D3). The numbers run 1 to 6 across both sections, so #1292 can add practices 7 and 8 at the end of _Refine round_. `SKILL.md` and `refresh.md` link to it and copy no practice. Each file adds words and cuts at least as many, so no budget rises. `spec.md` gets one sentence that links to `design/CANVAS.md` › _Changing the design system_ (D2). Tests in `scripts/__tests__/refine-skill.test.ts` pin each new sentence and link.

**`evidence.md`.** A `# Evidence` heading and two sections. _Facts_ holds practices 1 to 3: the code source, the grep and every reader. A refine round and a refresh both do these. _Refine round_ holds practices 4 to 6: the dry run, the blocker plans and the trace of each answer. A refine round alone does these. Each practice has the words of _What to change_ item 1. It links to no file. A link back to `SKILL.md` or `refresh.md` makes a link cycle that `scripts/doc-links.mts` rejects.

**`SKILL.md`** (adds 17 words, cuts 19):

- Method step 4: "Check `docs/requirements.md`, existing issues and the repo as [evidence.md](evidence.md) says." Step 4 applies in each round, so this one link covers each round. It replaces "… and the repo yourself."
- "Never build anything": add "A dry run on a copy of `main` in the scratchpad is not a build."
- _Filing with gh_: cut "[spec.md](spec.md) and [chore.md](chore.md) edit a filed Spec or Chore. [bug.md](bug.md) files a new Bug or edits a filed one." The mode list holds the same facts and the same links. Keep "After step 8 …", which `refine-skill.test.ts` pins.

**`refresh.md`** (adds 22 words, cuts 22):

- Step 2: add "Follow the _Facts_ section of [evidence.md](../../.claude/skills/refine/evidence.md#facts). If a claim needs a dry run, write `Not checked: needs a dry run`."
- Step 1: "Read each issue that blocked it (the prompt names them), and its merged PRs, with" → "Read each blocker and its merged PRs with".
- Step 3: cut "Write the whole body to `/tmp/agent-body.md` with Write." and ", and nothing else in the call". "Then run" becomes "Run". `rules.md` line 6 holds the first, and `rules.md` line 4 ("Run one command in each Bash call") holds the second. `rules.md` loads with `refresh.md` on both runs.
- The _Plan run_ and _Unblock run_ sections do not change, so the text that `load-agent-files.test.ts` pins stays.

The build counts each file with `countWords` from `scripts/word-count.mts`. If a count differs from this plan, it picks another cut and writes a Deviations line.

## Decisions

**D2 · Where `spec.md` puts the design-system check** · Decides: Tech lead

`spec.md` has two places for the check. `slice-intent.md:24` already gives the check to each new Spec, and it drafts through `spec.md` › _Draft the boxes_. #1292 names `spec.md` › _Edit a filed Spec_ step 5, so a new numbered step there moves its target.

- **A.** Add one sentence to the end of _Edit a filed Spec_ step 4: "If the Spec changes a [design system input](../../../design/CANVAS.md#changing-the-design-system), add the two done checks and the Constraint sentence of its _Issue text_ to _Acceptance checks_." A new Spec reads the check once, from `slice-intent.md`. No step number moves, so #1292 stays correct.
- **B.** Add the same sentence to _Draft the boxes_. Both modes read it there. `/refine intent <n>` then reads the check twice, with `slice-intent.md:24`. No step number moves.
- **C.** Add a new step 5 to _Edit a filed Spec_. Steps 5 to 7 become 6 to 8. #1292's "step 5" then names the wrong step, and this build rewords #1292.
- **Other:** your own.

**Answer: A** (@henetiriki)

**D3 · How `refresh.md` names the practices that it follows** · Decides: Tech lead

The Chore says `refresh.md` follows "practices 1, 2 and 4". A renumber of `evidence.md` breaks that link without a test failure.

- **A.** Split `evidence.md` into _Facts_ (practices 1 to 3) and _Refine round_ (practices 4 to 6). `refresh.md` links `evidence.md#facts` and names no number. The Chore's acceptance checks 1 and 4 and its _What to change_ items 1 and 3 change, and so does #1292's item 1. #1292 adds practices 7 and 8 to _Refine round_.
- **B.** Keep one list. `refresh.md` names practices 1, 2 and 4. No issue text changes. A renumber breaks the link.
- **Other:** your own.

**Answer: A** (@henetiriki)

## Alternatives considered

- Copy the _Facts_ practices into `refresh.md`: the Constraints forbid it.
- One link in each of Method steps 4, 7 and 8: three links cost more words, and step 4 already applies in each round.

## Files that change

| File                                     | New / changed | What                                                                                                                    |
| ---------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `.claude/skills/refine/evidence.md`      | New           | The _Facts_ and _Refine round_ sections: practices 1 to 6                                                               |
| `.claude/skills/refine/SKILL.md`         | Changed       | Method step 4 link, the dry-run sentence, the _Filing with gh_ cut                                                      |
| `.claude/skills/refine/spec.md`          | Changed       | The design-system sentence (D2)                                                                                         |
| `.github/agent/refresh.md`               | Changed       | Step 2 link and the dry-run line; cuts in steps 1 and 3                                                                 |
| `scripts/__tests__/refine-skill.test.ts` | Changed       | New tests: the two sections and six practices, the two `SKILL.md` lines, the `spec.md` sentence, step 2 of `refresh.md` |

## Order of work

1. Add the tests to `refine-skill.test.ts`. See each fail on the missing text. For `evidence.md`, assert first that the file exists, so the test does not fail on a read error.
2. Add `evidence.md`.
3. Edit `SKILL.md`, `spec.md` and `refresh.md`.
4. Run `npm run words` and each check in `AGENTS.md` › Commands.

## Risks

- **A link cycle in #1292.** Practice 8 of #1292 links `evidence.md` to `refresh.md`. With this Chore's link from `refresh.md` to `evidence.md`, that is a cycle. `scripts/__tests__/doc-links.test.ts` then fails until the #1292 build adds `[evidence.md, refresh.md]` to `ALLOWLIST` in `scripts/doc-links.mts`. This build does not change #1292.
- **The `refresh.md` cuts.** The cut text leaves the body-file and one-command rules to `rules.md` only. If a later change drops `rules.md` from the refresh's `agent_files`, the refresh loses the rule. `load-agent-files.test.ts` pins `rules.md refresh.md spec-checks.md` for both runs, so a test fails first.

## Proof

| Acceptance check                                                                                                    | Proven by                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1. `evidence.md` has a _Facts_ and a _Refine round_ section, each with three practices                              | New test in `refine-skill.test.ts`: six numbered items in two sections, with a key phrase   |
| 2. Method links to `evidence.md`; the dry-run sentence                                                              | New test: the Method section holds `(evidence.md)`; `SKILL.md` holds the sentence           |
| 3. `spec.md` adds the design-system check                                                                           | New test: `spec.md` holds the sentence and the `CANVAS.md` anchor                           |
| 4. `refresh.md` step 2 links the _Facts_ section                                                                    | New test: step 2 holds the link and `Not checked: needs a dry run`                          |
| 5. `npm run words` passes; no budget rises                                                                          | `npm run words`; `git diff origin/main -- scripts/word-count.mts` is empty                  |
| Constraints: no copied practice; `refresh-settings.json`, `spec-checks.md` and `bug.md` unchanged; pinned text kept | `git diff --stat origin/main` lists only the files above; `load-agent-files.test.ts` passes |

## Out of scope

- Practices 7 and 8, and the `spec.md` step 5 sentence: #1292. Practices 7 and 8 go at the end of _Refine round_.
- `bug.md` (D1), `chore.md` and `slice-intent.md`.

## Deviations

- The Chore's sentences in `evidence.md` practices 3 and 6 and in `spec.md` step 4 broke STE rules 2 and 10. Practice 3 now has two sentences. Practice 6 says "affects". The `spec.md` sentence is two sentences. The tests pin the new words.
- Big: D3 splits `evidence.md` into _Facts_ and _Refine round_. This alters acceptance checks 1 and 4 of #1291. The tech lead chose it after the build. #1291 and #1292 are edited to match.
