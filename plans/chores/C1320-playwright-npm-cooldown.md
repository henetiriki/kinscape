# Plan: C1320: The npm half of the Playwright group skips the Dependabot cooldown

- **Spec:** #1320
- **Requirement IDs:** None: CI tooling
- **Status:** approved

## Approach

Give the npm entry of the `playwright` group in `.github/dependabot.yml` this block:

```yaml
cooldown:
  exclude:
    - '@playwright/test'
```

The block holds no `*-days` key. The entry holds only `@playwright/test`, so the exclude list covers the whole entry. The Docker entry gets no block: the registry gives no publication date, so the image skips the cooldown now.

Rewrite the comment above the entry. It keeps the two facts on why there are two npm entries. It adds one fact: the entry skips the cooldown because the image skips it, so one PR moves both.

The case "puts only @playwright/test in the npm group entry" in `playwright-image.test.ts` adds the block to its `toEqual` object. The case keeps its name.

## Files that change

| File                                         | New / changed | What                                                                                            |
| -------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `.github/dependabot.yml`                     | changed       | The `cooldown` block on the npm group entry; the comment above it                               |
| `scripts/__tests__/playwright-image.test.ts` | changed       | The case "puts only @playwright/test in the npm group entry" (the Chore changes what it checks) |

## Order of work

1. Change the test case. Run `npx vitest run scripts/__tests__/playwright-image.test.ts`. See it fail on the missing `cooldown` key.
2. Add the block and the comment to `.github/dependabot.yml`. See the case pass.
3. Run all of [Commands](../../AGENTS.md#commands). Push.
4. Read GitHub's `.github/dependabot.yml` check on the PR. Record the result in the PR body.

## Risks

- GitHub can reject a `cooldown` block with no `*-days` key. The `.github/dependabot.yml` check shows this on the PR. If it fails, the build records the error in the PR and leaves the PR a draft for the tech lead.
- The `.github/dependabot.yml` check can stay queued, as it did on #793. Then the tech lead reads the Dependabot page after the merge.
- A grouped entry can ignore its own `cooldown`. Then record the `Filtered out` log line in the PR. Do not revert.

## Proof

| Acceptance check                                   | Proven by                                                                                                |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm test` passes, with the changed case           | `npm test`                                                                                               |
| GitHub's `.github/dependabot.yml` check accepts it | The check on the PR; the Dependabot page after the merge                                                 |
| The next `playwright` PR moves both                | The tech lead, from the job logs                                                                         |
| No other entry changes                             | The unchanged cases for the group, the Docker and regular entries, and `ci-postgres.test.ts`; `git diff` |

## Out of scope

- `docs/dependencies.md`: "One Dependabot PR moves `@playwright/test` and the image" stays true.
- PR #1280 and the move to `1.65.2`: the tech lead does these.

## Deviations

- The comment above the entry also says that GitHub's docs do not promise the skip, and names the `Filtered out` log line that shows a failure.
