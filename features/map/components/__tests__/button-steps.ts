import { fireEvent, screen } from '@testing-library/react';

/** Clicks the button with this name. */
export const clickButton = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

/** Clicks "Clear filters" and gives the text of the Filters tab, which holds the badge. */
export const clearFilters = () => {
  clickButton('Clear filters');

  return screen.getByRole('tab', { name: 'Filters' }).textContent;
};
