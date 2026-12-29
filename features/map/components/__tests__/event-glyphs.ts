import { screen } from '@testing-library/react';

/** The Event glyphs on the page, in document order. */
export const eventGlyphs = () =>
  screen
    .getAllByRole('img', { hidden: true })
    .filter(glyph => glyph.dataset.event);
