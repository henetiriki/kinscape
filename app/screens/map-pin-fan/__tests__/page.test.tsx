import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { phoneScreen } from '@ks/app/screens/__tests__/dev-screen';
import Page, { metadata } from '@ks/app/screens/map-pin-fan/page';

const NAMES = [
  'Marriage, in 1899',
  'Residence, from 1890 to 1905',
  'Birth, in 1901',
];

const fan = () => {
  const marker = screen.getByRole('button', { name: '3 Pins' });
  const placed = screen.getByTestId('placed-at');

  expect(placed.contains(marker)).toBe(true);

  return {
    left: placed.style.left,
    states: NAMES.map(
      name => screen.getByRole('button', { name }).dataset.state
    ),
  };
};

// PIN-06. Data is synthetic.
it('fans the three Pins of Example Farm out, with the pointer on Birth', async () => {
  render(await Page());

  const { left, states } = fan();

  expect(states).toEqual([undefined, undefined, 'hover']);
  expect(left).toBe('940px');
});

// NFR-05
it('fans them out at the phone point with no hover look on a phone', async () => {
  phoneScreen();
  render(await Page());

  const { left, states } = fan();

  expect(states).toEqual([undefined, undefined, undefined]);
  expect(left).toBe('264px');
  screen.getByRole('button', { name: 'Layers and filters' });
});

it('titles the page', () => {
  expect(metadata.title).toBe('Pins, fan-out');
});
