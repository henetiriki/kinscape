import { screen, within } from '@testing-library/react';
import { expect } from 'vitest';

/** Waits for the Save button of a save that runs, and checks that it is off, with a spinner. */
export const expectSaving = async () => {
  const button = await screen.findByRole('button', { name: 'Saving…' });

  expect(button).toHaveProperty('disabled', true);
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(
    within(button).getByRole('img', { hidden: true }).getAttribute('data-icon')
  ).toBe('spinner');
};
