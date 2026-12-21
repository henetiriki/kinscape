import { screen } from '@testing-library/react';
import { expect } from 'vitest';

/** A popup of a Pin with an inferred Place, or one that is loading, has no "Add a pin here" and no "Edit". */
export const expectNoAddOrEdit = () => {
  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
};
