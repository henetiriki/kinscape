import { expect, test } from '@playwright/test';

// Throwaway: one chromium test and one perf test that fail, to make the `e2e` check of #1383 fail. Never merge.
test('red run: a chromium test that fails', () => {
  expect(1).toBe(2);
});

test('red run: a perf test that fails @perf', () => {
  expect(1).toBe(2);
});
