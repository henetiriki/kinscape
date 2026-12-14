import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { PHONE, usePhone } from '@ks/app/components/foundation/usePhone';

const matchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = matchMedia;
});

it('listens to the phone query for change events and stops on unmount', () => {
  const add = vi.fn();
  const remove = vi.fn();
  const query = {
    addEventListener: add,
    matches: true,
    removeEventListener: remove,
  };
  const media = vi.fn(() => query);

  window.matchMedia = media as unknown as typeof window.matchMedia;

  const { result, unmount } = renderHook(() => usePhone());

  expect(result.current).toBe(true);
  expect(media).toHaveBeenCalledWith(PHONE);
  expect(add).toHaveBeenCalledWith('change', expect.any(Function));
  expect(remove).not.toHaveBeenCalled();

  unmount();

  expect(remove).toHaveBeenCalledWith('change', add.mock.calls[0][1]);
});
