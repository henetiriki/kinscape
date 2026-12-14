import { renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { mockMedia, restoreMedia } from '@ks/__tests__/mock-media';
import { PHONE, usePhone } from '@ks/app/components/foundation/usePhone';

afterEach(restoreMedia);

it('listens to the phone query for change events and stops on unmount', () => {
  const { add, media, remove } = mockMedia(true);

  const { result, unmount } = renderHook(() => usePhone());

  expect(result.current).toBe(true);
  expect(media).toHaveBeenCalledWith(PHONE);
  expect(add).toHaveBeenCalledWith('change', expect.any(Function));
  expect(remove).not.toHaveBeenCalled();

  unmount();

  expect(remove).toHaveBeenCalledWith('change', add.mock.calls[0][1]);
});
