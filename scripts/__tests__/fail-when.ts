import type { Mock } from 'vitest';

import type { Gh } from '@ks/scripts/types.ts';

// Makes a fake `gh` throw `message` for each call that `fails` accepts, and answer as before
// for the others.
export const failWhen = (
  gh: Mock<Gh>,
  fails: (args: string[]) => boolean,
  message: string
) => {
  const base = gh.getMockImplementation()!;

  gh.mockImplementation((args, input) => {
    if (fails(args)) {
      throw new Error(message);
    }

    return base(args, input);
  });
};
