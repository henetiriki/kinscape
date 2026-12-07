# Plan: C1395: local sessions run the CI container and publish design changes without asking

- **Spec:** #1395
- **Status:** approved

## Approach

Three text edits. No script and no settings file changes (issue Constraints).

1. `.github/agent/shared-local-pr.md`, "Rules for every step": add two bullets after the `git push` bullet.

   > - Run the launcher `scripts/ci-container.sh` as `scripts/ci-container.sh <npm script>`, from the project root, with no `bash` or `./` prefix. Put each extra argument after the script name, as in `scripts/ci-container.sh design:check -g "design: Map"`.
   > - Do not check Docker before you run the launcher. Do not run `docker info` or `which docker`, and do not test the socket. The launcher checks Docker itself.

   `package.json` has four `design:*` scripts: `design:check`, `design:export`, `design:gallery` and `design:shots`. The `case` of `scripts/ci-container.sh` accepts each of them and `e2e`, so the `tests.md` rule names no script that the launcher refuses. The rule names only the launcher, not `scripts/ci-container-inside.sh`. The example shows the argument form, because `match-design` step 3 gives `npm run design:check -- -g …`. `scripts/ci-container-inside.sh` adds the `--` itself.

2. `.claude/rules/topics/tests.md`, the last paragraph: replace "If Docker is not available, say so under Evidence." with:

   > If the launcher prints "Docker is not running" or does not run the command, say so under Evidence.

   "Name the CI job as the check." stays. The message is the start of line 39 of `scripts/ci-container.sh`. A sandbox that blocks the launcher's Docker socket also makes `docker info` fail, so the same message starts the fallback.

3. `design/CANVAS.md`:
   - The **Who** bullet of "Changing the design system" keeps its two sentences and adds this text:

     > The tech lead authorizes each `Artifact` write of these steps. The session does not ask before one:
     >
     > - `/publish-design-system` steps 3.3, 3.7 and 3.10;
     > - "Updating the install" steps 4.4 and 4.5, with a `null` for a deleted file;
     > - step 7.3.
     >
     > This authorization does not cover these actions:
     >
     > - delete the design system artifact or an upload;
     > - change the canvas in a way that these steps do not list;
     > - run the workflow Design: Render snapshots.

   - Step 4.3 becomes: "Show the person each changed, new or deleted file. Then do step 4.4."

The issue Constraint lists "a delete of the design system artifact or an upload". The plan reads it as: do not delete the artifact, and do not delete an upload. "What to change" puts step 3.7 (the icon upload) in the standing yes. The `/publish-design-system` rule **Never delete** already forbids both actions.

## Files that change

| File                               | New / changed | What                                                                                             |
| ---------------------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| `.github/agent/shared-local-pr.md` | changed       | Two rules for every step: the launcher form, and no Docker check                                 |
| `.claude/rules/topics/tests.md`    | changed       | The fallback starts when the launcher prints "Docker is not running" or does not run the command |
| `design/CANVAS.md`                 | changed       | The standing yes in the **Who** bullet; step 4.3 waits for no OK                                 |

The first two rows are hand-back paths (`.github/agent/**`, `.claude/rules/**`). The CI build builds the `design/CANVAS.md` row. The tech lead builds the other two rows in a local session ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)).

`design/CANVAS.md` is not a design system input: `DESIGN_FILES` in `lib/design/system.mts` does not list it.

## Order of work

1. CI build: edit `design/CANVAS.md` as **Approach** step 3 says.
2. Local session: edit `.github/agent/shared-local-pr.md` and `.claude/rules/topics/tests.md` as **Approach** steps 1 and 2 say.
3. Run `npm run words`, `npm run format:check` and `npm test -- rule-copies doc-links plan-rule-citations word-count`.

## Risks

- `scripts/__tests__/rule-copies.test.ts` fails if `shared-local-pr.md` or `design/CANVAS.md` holds a sentence of eight or more words from a topic file. The new sentences use other words than the `tests.md` line. The test proves it.
- `tests.md` has a budget of 440 words, and the edit adds about ten. If `npm run words` fails, shorten the new sentence.
- On an Apple Silicon Mac, `design:check` fails `large-text` tests that CI passes (`docs/infrastructure.md#local-container`). The rule makes `match-design` step 3 run through the launcher in a local session, so a local run can show these failures. The CI `design` job stays the proof.

## Proof

| Acceptance check                                                                           | Proven by                                                                                   |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `git grep -n "ci-container.sh" .github/agent/shared-local-pr.md` prints the launcher rule  | That command, pasted under Evidence                                                         |
| The local-session line of `tests.md` names "Docker is not running" as the fallback start   | Review of the diff                                                                          |
| `git grep -n "Wait for their OK" design/CANVAS.md` prints nothing                          | That command, pasted under Evidence                                                         |
| The **Who** bullet gives the standing yes and names steps 3.3, 3.7, 3.10, 4.4, 4.5 and 7.3 | Review of the diff                                                                          |
| The next `/build-local` run with `e2e` runs `scripts/ci-container.sh e2e` first            | The tech lead's next `/build-local` run. The tech lead accepts this proof after the merge   |
| The next design system change publishes with no question                                   | The tech lead's next design system change. The tech lead accepts this proof after the merge |
| `npm run words` passes                                                                     | `npm run words`                                                                             |

## Out of scope

- `.claude/settings*.json` and each script (issue Constraints).
- The CI build and the [design-system rule](../../.claude/rules/topics/scope.md#design-system) (issue Constraints).
- The `npm run design:export` text of `design/CANVAS.md` steps 5.4 and 7.2, `design/COMPONENTS.md` and the `match-design` skill. The new rule of `shared-local-pr.md` covers each step of a `/build-local` or `/fix-review-local` session, so these lines need no edit.

## Deviations

- The launcher bullet of `shared-local-pr.md` keeps only the exact form and the argument place. It drops the restated rule and the sandbox fact, which `tests.md` and `docs/infrastructure.md` own. A link to them adds link cycles that the `doc-links` test rejects.
- The `tests.md` fallback also starts when the launcher does not run the command (tech lead decision on the review's unlikely case).
- The exclusion list and the socket sentence use verbs (STE rule 7).
- The two Proof rows for the next runs stay open until after the merge (tech lead decision A).
