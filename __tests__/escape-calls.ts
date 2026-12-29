import type { Mock } from 'vitest';

import { fireEvent } from '@testing-library/react';

/** Presses "a", then Esc. Gives how often `handler` was called after each. */
export const escapeCalls = (handler: Mock): number[] =>
  ['a', 'Escape'].map(key => {
    fireEvent.keyDown(document, { key });

    return handler.mock.calls.length;
  });
