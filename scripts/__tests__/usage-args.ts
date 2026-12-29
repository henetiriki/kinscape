import type { Mock } from 'vitest';

import { expect, vi } from 'vitest';

import type { UsageRow } from '@ks/scripts/__tests__/types';
import type { Gh } from '@ks/scripts/types.ts';

// The arguments with no number, with 0 and with text after the number, each with a valid `env`.
export const badNumbers = (env: UsageRow[1]): UsageRow[] => [
  [[], env],
  [['0'], env],
  [['5x'], env],
];

// Runs a review script once for each row. Gives the exit codes, and how many errors it printed.
export const runRows = (
  run: (...args: [...UsageRow, gh: Gh, out: (text: string) => void]) => number,
  rows: UsageRow[]
) => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const codes = rows.map(([args, env]) => run(args, env, () => '', vi.fn()));

  return { codes, errors: error.mock.calls.length };
};

// Expects a rejected run to exit 1, print a usage message and not call `gh`.
export const expectUsage = (code: number, errors: string[], gh: Mock<Gh>) => {
  expect(code).toBe(1);
  expect(errors[0]).toMatch(/^Usage/);
  expect(gh).not.toHaveBeenCalled();
};
