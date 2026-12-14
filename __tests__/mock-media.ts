import { act } from '@testing-library/react';
import { vi } from 'vitest';

import { stubMedia } from '@ks/__tests__/dom-stand-ins';

let restores: (() => void)[] = [];

/** Puts back the `matchMedia` from before each `mockMedia` call. Run it in `afterEach`. */
export const restoreMedia = () => {
  for (const restore of restores.reverse()) {
    restore();
  }

  restores = [];
};

/**
 * A phone query that the test can flip. `add` and `remove` record each call that adds or removes a
 * listener, and `media` records each query that the code asks for.
 */
export const mockMedia = (matches: boolean) => {
  let listener = () => {};
  const add = vi.fn((_: string, next: () => void) => {
    listener = next;
  });
  const remove = vi.fn();
  const query = {
    addEventListener: add,
    matches,
    removeEventListener: remove,
  };
  const media = vi.fn<(media: string) => typeof query>(() => query);

  restores.push(stubMedia(media as unknown as Window['matchMedia']));

  return {
    add,
    flip: (next: boolean) => {
      query.matches = next;
      act(() => listener());
    },
    media,
    remove,
  };
};
