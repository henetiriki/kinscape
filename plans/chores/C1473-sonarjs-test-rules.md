# Plan: C1473: Enable two more sonarjs rules for test files

- **Chore:** #1473
- **Requirement IDs:** None: lint tooling
- **Status:** draft

## Approach

The plan uses the recommended option of D1 and D2.

- **Test block.** `eslint.config.mjs` gets a block with `files: ['**/*.test.{ts,tsx}', 'e2e/**/*.spec.{ts,mts}']`. It sets `sonarjs/composite-assertions` and `sonarjs/no-empty-test-file` to `error`. The block comes after the `sonarjs.configs.recommended` block: that block sets both rules to `off`, and a later block wins.
- **Contract suites** (D2). A second block after it sets `sonarjs/no-empty-test-file` to `off` for `server/auth/__tests__/memory-sessions.test.ts` and `server/auth/__tests__/memory-throttle.test.ts`. Its comment names `runSessionContract` and `runThrottleContract`. The rule reports at line 0 (`eslint-plugin-sonarjs` 4.2.3, `cjs/S2187/rule.js`). ESLint applies a disable comment only to a problem at or after the comment's line (`apply-disable-directives.js`), so no comment in the file can suppress the report.
- **Config test.** A new `scripts/__tests__/sonarjs-test-rules-config.test.ts` lints text through `lintConfig` of `scripts/__tests__/lint-config.ts`, as `test-modifiers-config.test.ts` does. It proves the done checks without a scratch file.

What the rules find on `main`:

- `no-empty-test-file` counts a call of `it`, `test` or a variant of them. A grep for such a call finds none only in the two contract-suite files.
- `composite-assertions` flags `&&` in `toBeTruthy()`, and `||` in `toBeFalsy()`. It also flags `assert` and `assert.ok` of `node:assert`. It ignores `toBe` and `toEqual`, and each Playwright `expect` (`helpers/assertions.js`). `main` has no `toBeTruthy()` or `toBeFalsy()` on a logical expression.

## Decisions

**D1 · Acceptance check 3 names an assertion that the rule ignores** · Decides: Tech lead

#1473 says that a scratch `expect(a && b).toBe(true)` fails the lint. `sonarjs/composite-assertions` reads `toBe(true)` as a comparison, and checks only `toBeTruthy()`, `toBeFalsy()` and `node:assert`. `main` has `expect(a && b).toBe(…)` lines that narrow a result type, such as `lib/domain/pins/__tests__/form.test.ts:49`.

- **A.** Reword the check to `expect(a && b).toBeTruthy()` in a file that imports `expect` from `vitest`. Cost: one word of the issue.
- **B.** Keep the check. Add a `no-restricted-syntax` selector for `expect(<&&>).toBe(true)` to the test and e2e blocks. Cost: a third rule that #1473 does not name, in two `BASE_SYNTAX` lists.
- **Other:** your own.

Recommended: A, because #1473 asks for two sonarjs rules, and B adds a hand-written copy of part of one of them.

**D2 · How the two contract-suite files skip `no-empty-test-file`** · Decides: Tech lead

#1473 says to add an `eslint-disable-next-line` with a reason to each file. The rule reports at line 0, so no disable comment can suppress it. ESLint 10 also reports the unused comment as a warning, and `npm run lint` fails on a warning.

- **A.** A config block after the test block sets the rule to `off` for the two files. Its comment gives the reason. Cost: one block of about six lines.
- **B.** Add the two files to the `ignores` of the test block. Cost: none, but `composite-assertions` then also skips them.
- **C.** Move each `memory` contract call into another test file, and delete the two files. Cost: two deleted files, and test files that mix two adapters.
- **Other:** your own.

Recommended: A, because it skips only the one rule, and only for the two files that cannot meet it.

## Files that change

| File                                                  | New / changed | What                                                     |
| ----------------------------------------------------- | ------------- | -------------------------------------------------------- |
| `eslint.config.mjs`                                   | Changed       | The test block, and the contract-suite block (D2)        |
| `scripts/__tests__/sonarjs-test-rules-config.test.ts` | New           | Each done check and the Constraint, through `lintConfig` |
| `plans/chores/C1473-sonarjs-test-rules.md`            | New           | This plan                                                |

## Order of work

1. Write `sonarjs-test-rules-config.test.ts`. Run it, and paste the failing line in the Evidence. The cases:
   - `lib/x/__tests__/x.test.ts` with only an import: one `sonarjs/no-empty-test-file` error.
   - `e2e/x.spec.ts` with only an import: the same error.
   - `lib/x/__tests__/x.test.ts` with `expect(a && b).toBeTruthy()` in an `it`: one `sonarjs/composite-assertions` error (D1).
   - `lib/x/__tests__/helper.ts` and `e2e/helper.ts` with only an import: no error.
   - The text of each contract-suite file, at its own path: no error (D2).
2. Change `eslint.config.mjs`. Run the test again.
3. Run `npm run lint`, and each check of [Commands](../../AGENTS.md#commands).

## Risks

- **Playwright.** `composite-assertions` ignores each Playwright `expect`, so the rule checks nothing in `e2e/`. The block keeps `e2e/` as #1473 says, so a later version of the rule covers it.
- **A new test style.** A test that a helper declares, as the contract suites do, needs a row in the contract-suite block.

## Proof

| Acceptance check                                           | Proven by                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| `npm run lint` passes with both rules on                   | The `npm run lint` output of step 3 and the CI lint job       |
| A scratch test file with no test fails the lint            | `sonarjs-test-rules-config.test.ts`: the two empty-file cases |
| A composite assertion fails the lint (D1)                  | `sonarjs-test-rules-config.test.ts`: the `toBeTruthy()` case  |
| Constraint: a helper file in `__tests__/` or `e2e/` passes | `sonarjs-test-rules-config.test.ts`: the two helper cases     |

## Out of scope

- Each other sonarjs rule that the recommended config leaves off.
