import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  LOADING_LINE,
  LOADING_TITLE,
  LoadingNotice,
} from '@ks/features/map/components/LoadingNotice';

const BOARDS = ['Map', 'Map-phone-states'];

// NFR-02
describe('LoadingNotice', () => {
  it('draws the title, the line and a bar at the percent', () => {
    render(<LoadingNotice percent={45} phone={false} />);
    screen.getByText('Loading the map');
    screen.getByText(
      'Every border loads once, up front, so the slider never has to wait.'
    );
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '45'
    );
  });

  it('has the phone form on a phone', () => {
    render(<LoadingNotice percent={10} phone />);
    expect(
      screen.getByRole('status').getAttribute('data-phone')
    ).not.toBeNull();
  });

  it.each(BOARDS)('holds the same text as the board %s', name => {
    const read = (file: string) =>
      readFileSync(`design/canvas/project/${file}`, 'utf8');

    // The board draws the notice of `board-helpers.js`, which holds the text.
    expect(read(`${name}.dc.html`)).toMatch(/\bmapNotice\(/);
    // A boolean, so a failure does not print the whole file.
    expect(
      read('board-helpers.js').includes(
        `title: '${LOADING_TITLE}' }, '${LOADING_LINE}'`
      )
    ).toBe(true);
  });
});
