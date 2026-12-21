import type { Mock } from 'vitest';

import { fireEvent, screen } from '@testing-library/react';

// Esc dismisses the toast once. Its action then runs and dismisses it again.
// It gives the calls of `onDismiss` after Esc, of `onAction`, and of `onDismiss` after the action.
export const pressEscThenAction = (
  toast: HTMLElement,
  onAction: Mock,
  onDismiss: Mock
) => {
  fireEvent.keyDown(toast, { key: 'Escape' });

  const afterEsc = onDismiss.mock.calls.length;

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  return [afterEsc, onAction.mock.calls.length, onDismiss.mock.calls.length];
};
