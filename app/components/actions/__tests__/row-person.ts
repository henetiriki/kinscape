import { screen } from '@testing-library/react';
import { expect } from 'vitest';

/** The synthetic Person that each row of a Person shows. */
export const HENDRIK = {
  born: '1832',
  bornReading: 'In 1832',
  died: '1899',
  diedReading: 'In 1899',
  givenNames: 'Hendrik Willem',
  surname: 'Botha',
};

/** Checks that a screen reader skips the line of the dates of Hendrik and reads the words. */
export const expectDatesRead = () => {
  expect(screen.getByText('1832 – 1899').getAttribute('aria-hidden')).toBe(
    'true'
  );
  expect(screen.getByText('Born in 1832, died in 1899').className).toMatch(
    /hidden/
  );
};
