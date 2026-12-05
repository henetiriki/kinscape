# Plan: C1312: A plan approval from a login in KINSCAPE_APPROVERS starts the build, as the owner's does

- **Spec:** #1312
- **Status:** draft

## Approach

A new repo variable, `KINSCAPE_APPROVERS`, lists the logins that approve a plan PR as the owner does. The format is `login1,login2`, with no spaces ([D2](#decisions)). An unset or empty variable leaves the `OWNER` as the one approver.

**The listed-approver test.** Each gate uses the same test. A review or comment counts if one of these is true:

- its author association is `OWNER`;
- its author association is `MEMBER` or `COLLABORATOR`, and its author login is a whole item of `KINSCAPE_APPROVERS`.

The association filter stays, because [`security.md`](../../.claude/rules/topics/security.md#workflows) says that a workflow reads reviews with one. A login that loses write access then stops counting, even if the variable still lists it.

**The workflows.** The four copies of the plan-PR condition replace `github.event.review.author_association == 'OWNER'` with this text:

```yaml
(github.event.review.author_association == 'OWNER' ||
  contains(fromJSON('["MEMBER","COLLABORATOR"]'), github.event.review.author_association) &&
  contains(format(',{0},', vars.KINSCAPE_APPROVERS), format(',{0},', github.event.review.user.login)))
```

The copies are the `run-name` and the `approve` job `if:` of `claude-build.yml`, and the `run-name` and the `respond` job `if:` of `claude-respond.yml`. The commas on each side match a whole login, so `approver-bot2` does not match `approver-bot`. An unset variable gives `,,`, which matches no login. The `contains` function of a workflow expression ignores case, as GitHub logins do.

The `approve` job gives the variable to the script as `APPROVERS: ${{ vars.KINSCAPE_APPROVERS }}`.

**The script.** `agent-approve.mts` gets an exported `counts(item, approvers)` function. It applies the listed-approver test to a review or comment. It splits `APPROVERS` on `,` and compares lowercase logins, as the workflow does. `answersFrom` uses `counts` in place of `authorAssociation === 'OWNER'`. The `Item` type gets `author: { login: string }`, which `gh pr view --json reviews,comments` already returns. The approval commit already names the review's author: `plan(C1312): approved by @<login>`.

**The deny rule.** `.claude/settings.json` gets a `permissions.deny` list with these rules:

- `Bash(gh pr review *--approve*)`
- `Bash(gh pr review *-a *)`
- `Bash(gh pr review *-a)`
- `Bash(gh pr review *-a=*)`

The `*` before each flag can match no text, so each rule also covers the flag in the first position.

**Logins in the tests.** The tests use synthetic logins: `approver-bot` in the list, `approver-bot2` not in it ([D3](#decisions)).

## Decisions

**D1 · The approval check of `build-local`** · Decides: Tech lead

C1310 (#1317) merged after this Chore was filed. Stop check 2 of `.claude/skills/build-local/SKILL.md` commits an approval only from a review with the `authorAssociation` `OWNER`. Item 7 of "What to change" does not name the skill. Does this Chore change it?

- **A.** Yes. Stop check 2 also accepts a review whose `author.login` is in `gh variable get KINSCAPE_APPROVERS`, with the `authorAssociation` `MEMBER` or `COLLABORATOR`. This adds a hand-back row for the tech lead: one bullet and one `gh` call.
- **B.** No. `build-local` stays `OWNER`-only. This costs nothing now. A PR that the owner opens and a listed login approves then needs a second approval from the owner.
- **Other:** your own.

Recommended: A, because each gate then gives the same answer for one review. B loses little today, because the tech lead's second account opens most local PRs and cannot approve its own PR.

**D2 · Spaces in `KINSCAPE_APPROVERS`** · Decides: Tech lead

Item 1 says "a comma-separated list of logins". A workflow expression cannot trim a space. How do the gates read `login1, login2`?

- **A.** The format is `login1,login2`, with no spaces. The workflows and the script match a whole item between commas. A login with a space in front of it matches nothing in each gate. The `repo-settings.md` row gives the format. No extra cost.
- **B.** The value is a JSON array, and the workflows use `fromJSON`. This changes the format of item 1. A value that is not JSON fails each workflow run, Respond too.
- **C.** The script trims spaces, and the workflows do not. Then the gates disagree on `login1, login2`: the script counts the answers, but Build does not start.
- **Other:** your own.

Recommended: A, because each gate reads the value in the same way and item 1 keeps its format.

**D3 · The logins in the tests** · Decides: Tech lead

Acceptance check 2 names `henetiriki-bot2` as a login that does not count. The test then lists `henetiriki-bot`. A Constraint says that no script names `henetiriki-bot` as an approver. Do the tests use the real logins?

- **A.** The tests use synthetic logins with the same shape: `approver-bot` in the list, `approver-bot2` not in it. Acceptance check 2 then names the synthetic login. The build rewords that check.
- **B.** The tests use `henetiriki-bot` and `henetiriki-bot2`, as check 2 says. The test file then names a real approver.
- **Other:** your own.

Recommended: A, because the variable stays the one place that names an approver.

## Alternatives considered

- Use `KINSCAPE_TEAM_LOGINS`. Rejected: a Constraint forbids it, because it holds each write collaborator.
- Match a listed login with no association filter. Rejected: [`security.md`](../../.claude/rules/topics/security.md#workflows) needs an author-association filter on each review that a workflow reads.
- Deny `Bash(gh pr review *)`, as `.github/agent/settings.json` does. Rejected: a local session then cannot comment or request changes in a review.

## Files that change

| File                                          | New / changed | What                                                                                                                                                                                    |
| --------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/agent-approve.mts`                   | changed       | `counts` and `APPROVERS` (item 4). The head comment and the comments that say "the owner" name the listed logins too (item 7)                                                           |
| `scripts/__tests__/agent-approve.test.ts`     | changed       | Answers from `approver-bot` count. Answers from `approver-bot2`, and from a listed login with the association `NONE`, do not. An unset or empty `APPROVERS` counts only the `OWNER`     |
| `scripts/check-github.sh`                     | changed       | `KINSCAPE_APPROVERS` in `expected_variables`, before `KINSCAPE_APP_CLIENT_ID` in `jq` sort order (item 6)                                                                               |
| `docs/repo-settings.md`                       | changed       | A _Secrets and variables_ row: set by the tech lead, by hand; read by `claude-build.yml`, `claude-respond.yml` and `agent-approve.mts`. It gives the `login1,login2` format (item 6)    |
| `.github/workflows/claude-build.yml`          | changed       | The new condition in the `run-name` and the `approve` job; `APPROVERS` in the script's `env:`; the comments that say "the owner" (items 2, 7)                                           |
| `.github/workflows/claude-respond.yml`        | changed       | The new condition in the `run-name` and the `respond` job; the comment of the skip bullet (items 3, 7)                                                                                  |
| `.claude/settings.json`                       | changed       | The four deny rules (item 5)                                                                                                                                                            |
| `scripts/__tests__/plan-pr-condition.test.ts` | changed       | The head comment names the listed logins (item 7). A new test checks that the reference copy reads `vars.KINSCAPE_APPROVERS` between commas. The tech lead writes it with the workflows |
| `scripts/__tests__/agent-settings.test.ts`    | changed       | A `.claude/settings.json` block. It denies `--approve` and `-a` in each position, and allows `--comment` and `--request-changes`. The tech lead writes it with the deny rules           |
| `.claude/skills/build-local/SKILL.md`         | changed       | If D1 is A: stop check 2 also accepts a listed login with the `authorAssociation` `MEMBER` or `COLLABORATOR`                                                                            |

The workflow, settings and skill rows are hand-back paths. The tech lead builds them in a local session ([hand-back rule](../../.claude/rules/topics/scope.md#hand-back)). The two test rows that read those files also go to that session, because they fail until those files change.

## Order of work

1. CI: write the failing tests of `agent-approve.test.ts`. Then add `counts` and `APPROVERS` to `agent-approve.mts`.
2. CI: change the comments of `agent-approve.mts`, and the rows of `check-github.sh` and `repo-settings.md`.
3. Local session: change the four workflow conditions and the `approve` job `env:`, with the `plan-pr-condition.test.ts` test.
4. Local session: add the deny rules, with the `agent-settings.test.ts` block.
5. Local session: if D1 is A, change stop check 2 of `build-local`.
6. After merge: the tech lead sets `KINSCAPE_APPROVERS` and runs `scripts/check-github.sh`.

## Risks

- After merge and before step 6, `check-github.sh` fails on the missing variable. The gates still let the `OWNER` approve.
- **Unlikely case:** `gh pr review 5 -ab text` puts `-a` in a cluster of short flags. No deny rule matches it.
  - Likelihood: low. No session sends a cluster, and the deny rule guards against a mistake, not an attacker.
  - Cost of a fix: one more rule, `Bash(gh pr review *-a?*)`, which also denies text such as `--body-file x-ab.md`.
- **Unlikely case:** a `gh api` call posts an approving review. The Constraint accepts this gap.

## Proof

| Acceptance check                                                                                             | Proven by                                                                                       |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 1. An approval from a listed login shows "Build" and "Skipped Respond", and commits "approved by" that login | The tech lead's first approval from the listed account after merge; `plan-pr-condition.test.ts` |
| 2. An answer from a listed login counts; `approver-bot2` does not                                            | `scripts/__tests__/agent-approve.test.ts`                                                       |
| 3. Only the `OWNER` counts if `KINSCAPE_APPROVERS` is unset or empty                                         | `scripts/__tests__/agent-approve.test.ts`                                                       |
| 4. `gh pr review <n> --approve` and `gh pr review <n> -a` are denied locally                                 | `scripts/__tests__/agent-settings.test.ts`                                                      |
| 5. `check-github.sh` expects `KINSCAPE_APPROVERS`, and `repo-settings.md` has its row                        | Review of the diff                                                                              |
| 6. The checks in AGENTS.md › Commands pass                                                                   | CI                                                                                              |

## Out of scope

- The required PR approvals of the ruleset. A merge still needs a code-owner review.
- `fix-review-local`. It approves no plan.

## Deviations
