import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import Page, { metadata } from '@ks/app/screens/map-pin-count/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

// PIN-06. Data is synthetic.
it('shows the count marker at Example Farm, and a card of its five looks', async () => {
  render(await Page());

  const looks = screen.getByRole('region', { name: 'Count marker looks' });
  const markers = screen.getAllByRole('button', { name: '3 Pins' });

  expect(markers).toHaveLength(6);
  expect(screen.getAllByTestId('placed-at')[0].style.left).toBe('940px');
  expect(screen.getAllByTestId('placed-at')[0].style.top).toBe('400px');
  expect(
    within(looks)
      .getAllByRole('button', { name: '3 Pins' })
      .map(({ dataset }) => dataset.state)
  ).toEqual([undefined, 'hover', 'focus', 'active', undefined]);
  expect(within(looks).getAllByTestId('ring')).toHaveLength(1);
  screen.getByRole('complementary', { name: 'Layers and filters' });
  screen.getByText('8 of 214 shown on this date');
  screen.getByText('Larger when a date is less sure');
  expect(
    (
      within(
        screen.getByRole('radiogroup', { name: 'Event window' })
      ).getByRole('radio', { name: '5' }) as HTMLInputElement
    ).checked
  ).toBe(true);
});

it('titles the page', () => {
  expect(metadata.title).toBe('Pins, count marker');
});
