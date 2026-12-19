import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

import {
  EVENT_ORDER,
  EVENT_PATHS,
  EventGlyph,
  eventLabel,
  fanPinName,
} from '@ks/lib/ui/EventGlyph';

const css = readFileSync(
  join(import.meta.dirname, '../EventGlyph.module.css'),
  'utf8'
);

// NFR-06
it.each(EVENT_ORDER)(
  'draws the %s glyph as one currentColor path in a 24 by 24 box, hidden from assistive tech',
  event => {
    const { container } = render(<EventGlyph event={event} />);
    const svg = screen.getByRole('img', { hidden: true });

    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.dataset.event).toBe(event);
    // eslint-disable-next-line testing-library/no-node-access -- the path is inside an aria-hidden svg; no query reaches it
    expect(svg.querySelectorAll('path')).toHaveLength(1);
    // eslint-disable-next-line testing-library/no-node-access -- the path is inside an aria-hidden svg; no query reaches it
    expect(svg.querySelector('path')!.getAttribute('d')).toBe(
      EVENT_PATHS[event]
    );
    expect(container.textContent).toBe('');
  }
);

it('lists every Event type once, in the order the design draws them', () => {
  expect(EVENT_ORDER).toEqual([
    'birth',
    'baptism',
    'residence',
    'marriage',
    'divorce',
    'death',
    'burial',
    'land',
    'occupation',
    'other',
  ]);
  expect([...EVENT_ORDER].sort()).toEqual(Object.keys(EVENT_PATHS).sort());
});

it('names an Event type with a capital first letter', () => {
  expect(eventLabel('residence')).toBe('Residence');
  expect(eventLabel('land')).toBe('Land');
});

// PIN-06
it('names a Pin with its event type and the reading of its date (#863 D6)', () => {
  expect(fanPinName({ event: 'residence', reading: 'From 1890 to 1905' })).toBe(
    'Residence, from 1890 to 1905'
  );
  expect(fanPinName({ event: 'birth', reading: 'About 1850' })).toBe(
    'Birth, about 1850'
  );
  expect(fanPinName({ event: 'marriage', reading: 'In 1899' })).toBe(
    'Marriage, in 1899'
  );
});

it('sizes a glyph 1em square in --pin, so it follows the text around it', () => {
  const rule = css.slice(css.indexOf('.glyph'));

  expect(rule).toContain('color: var(--pin)');
  expect(rule).toContain('--glyph: 1em; /* local: shape */');
  expect(rule).toContain('height: var(--glyph)');
  expect(rule).toContain('width: var(--glyph)');
  render(<EventGlyph event='birth' />);

  expect(screen.getByRole('img', { hidden: true }).classList).toContain(
    'glyph'
  );
});
