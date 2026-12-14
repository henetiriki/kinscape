import { act } from '@testing-library/react';
import { vi } from 'vitest';

const desktop = window.matchMedia;

/** Puts back the `matchMedia` that the test setup gave. Run it in `afterEach`. */
export const restoreMedia = () => {
  window.matchMedia = desktop;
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

  window.matchMedia = media as unknown as typeof window.matchMedia;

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
