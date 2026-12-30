# Plan: C1807: Raise the Dependabot open PR limit to 10

- **Spec:** #1807
- **Requirement IDs:** None: CI tooling
- **Status:** approved

## Approach

Dependabot opens at most 5 version-update PRs for each update entry. Some runs end with `Dependabot cannot open any more pull requests`.

Add `open-pull-requests-limit: 10` to each entry of `.github/dependabot.yml` that is not in the `playwright` group:

- the npm entry that holds the regular groups;
- the `docker/postgres` entry;
- the `github-actions` entry.

The two `playwright` group entries get no key. GitHub's docs name the keys that a group entry takes. They do not list this one. A wrong key can reject the whole file. The group opens one PR at a time, so it rarely reaches 5.

Add one comment above the `updates` list. It says that only entries outside the group set the limit, and why.

A new test case checks the limit. It runs over every entry in `updates`.

## Files that change

| File                                             | Origin  | New / changed | What                                                                                              |
| ------------------------------------------------ | ------- | ------------- | ------------------------------------------------------------------------------------------------- |
| `.github/dependabot.yml`                         | planned | changed       | The key on three entries; one comment                                                             |
| ~~`scripts/__tests__/playwright-image.test.ts`~~ | planned | changed       | ~~A new case: each entry outside the group has the limit 10; each group entry has no limit~~      |
| `scripts/__tests__/dependabot.test.ts`           | planned | new           | A new case: each entry outside the group has the limit 10; each group entry has no limit          |
| `scripts/__tests__/ci-postgres.test.ts`          | planned | changed       | The case "is updated by Dependabot within its major version": its `toEqual` object adds the limit |

## Order of work

1. Add the new case. Run `npx vitest run scripts/__tests__/dependabot.test.ts`. See it fail on the missing limit.
2. Change the `toEqual` object in `ci-postgres.test.ts`. See it fail on the missing limit.
3. Add the key and the comment to `.github/dependabot.yml`. See both pass.
4. Run all of [Commands](../../AGENTS.md#commands) but `npm run e2e`. Push.
5. Read GitHub's `.github/dependabot.yml` check on the PR. Record the result in the PR body.

## Risks

- The `.github/dependabot.yml` check can stay queued. Then the tech lead reads the Dependabot page after the merge.
- Security-update PRs have a separate fixed limit of 10. This change does not alter it.
- A limit of 10 can open more PRs in one run. Each is one group or one package, so the review load stays low.

## Proof

| Acceptance check                                    | Proven by                                                     |
| --------------------------------------------------- | ------------------------------------------------------------- |
| The three entries hold `open-pull-requests-limit`   | The new case; the changed case in `ci-postgres.test.ts`       |
| The group entries hold no limit                     | The new case in `dependabot.test.ts`                          |
| GitHub's `.github/dependabot.yml` check accepts it  | The check on the PR; the Dependabot page after the merge      |
| Groups, schedules and ignore rules stay as they are | The unchanged cases in `playwright-image.test.ts`; `git diff` |

## Out of scope

- `docs/dependencies.md`: it does not name the limit.
- The two `playwright` group entries.

## Deviations

- The new case lives in `scripts/__tests__/dependabot.test.ts`, not `playwright-image.test.ts`: it checks entries that have nothing to do with the image (review finding).
- Big: no `.github/dependabot.yml` check ran on the PR, so step 5 and the third Proof row have no result. The Dependabot page after the merge proves that check. The PR body records this.
