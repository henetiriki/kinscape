import { within } from '@testing-library/react';

/** The names of the icons in an element. A screen reader does not see an icon, so the query takes hidden ones. */
export const iconNames = (element: HTMLElement) =>
  within(element)
    .getAllByRole('img', { hidden: true })
    .map(icon => icon.dataset.icon);
