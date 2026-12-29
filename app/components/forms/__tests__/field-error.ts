import { screen } from '@testing-library/react';
import { expect } from 'vitest';

/** Checks that a field shows its error in place of the helper, and that the control names the error. */
export const expectErrorForHelper = (
  control: HTMLElement,
  { error, helper }: { error: string; helper: string }
) => {
  const alert = screen.getByRole('alert');

  expect(alert.textContent).toBe(error);
  expect(screen.queryByText(helper)).toBeNull();
  expect(control.getAttribute('aria-invalid')).toBe('true');
  expect(control.getAttribute('aria-describedby')).toBe(alert.id);
};
