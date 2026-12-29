import { expect, it } from 'vitest';

/** Tests that `check` gives invalid for the whole input of each row, with no field errors. */
export const itGivesInvalid = (
  check: (input: unknown) => unknown,
  rows: [what: string, input: unknown][]
) => {
  it.each(rows)('gives invalid for %s', (_what, input) => {
    expect(check(input)).toEqual({ error: 'invalid', ok: false });
  });
};
