import { fireEvent, screen } from '@testing-library/react';

/** Sets the text of a field, as an edit does. */
export const type = (field: HTMLElement, text: string) =>
  fireEvent.change(field, { target: { value: text } });

/** Presses each key in the field, one after the other. */
export const pressKeys = (field: HTMLElement, ...keys: string[]) => {
  for (const key of keys) fireEvent.keyDown(field, { key });
};

/** The rows of the open list. */
export const rows = () => screen.queryAllByRole('option');
