import { screen } from '@testing-library/react';
import { expect } from 'vitest';

/** Checks that a row draws one `type="button"` button, and gives it. */
export const onlyButton = () => {
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('button').getAttribute('type')).toBe('button');

  return screen.getByRole('button');
};
