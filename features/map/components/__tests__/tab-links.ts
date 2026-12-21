import { screen } from '@testing-library/react';
import { expect } from 'vitest';

// Each tab controls the one body of the sheet, and the tab panel is that body. It gives the `aria-controls` of each tab.
export const expectTabsShareBody = () => {
  const controls = screen
    .getAllByRole('tab')
    .map(tab => tab.getAttribute('aria-controls'));

  expect(controls[0]).toBeTruthy();
  expect(controls[1]).toBe(controls[0]);
  expect(screen.getByRole('tabpanel').id).toBe(controls[0]);

  return controls;
};
