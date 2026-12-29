import { afterEach } from 'vitest';

import type { MakeStore } from '@ks/server/auth/__tests__/types.ts';

export const START = new Date('2030-01-01T00:00:00Z');

/**
 * For a store contract, inside its `describe`. The function that it returns opens a store with a fake
 * clock at `START`; `at` sets the clock to `n` times `unit`, and `seconds`, after `START`. The store
 * closes after each test.
 */
export const openWithClock = <Store>(make: MakeStore<Store>, unit: number) => {
  let close: (() => Promise<void>) | undefined;

  afterEach(async () => {
    await close?.();
    close = undefined;
  });

  return async () => {
    const made = await make();
    let time = START.getTime();

    close = made.close;

    return {
      at: (n: number, seconds = 0) => {
        time = START.getTime() + n * unit + seconds * 1000;
      },
      now: () => new Date(time),
      store: made.store,
    };
  };
};
