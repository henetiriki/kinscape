import { render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import NoBoundary, {
  metadata as noBoundary,
} from '@ks/app/screens/pin-click-chain/no-boundary/page';
import Page, { metadata } from '@ks/app/screens/pin-click-chain/page';
import SavedToast, {
  metadata as savedToast,
} from '@ks/app/screens/pin-click-chain/saved-toast/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const desktop = window.matchMedia;

const phoneScreen = () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
};

afterEach(() => {
  window.matchMedia = desktop;
});

// MAP-07. Data is synthetic.
it('shows the chain rows in the click popup, on 1950-01-01', async () => {
  render(await Page());

  const popup = screen.getByRole('dialog', { name: 'Add a pin here' });

  expect(popup.parentElement?.style.getPropertyValue('--x')).toBe('760px');
  expect(popup.parentElement?.style.getPropertyValue('--y')).toBe('330px');
  within(popup).getByText('-26.204100, 28.047300');
  expect(within(popup).getByText('Transvaal').textContent).toBe('Transvaal');
  within(popup).getByRole('button', { name: 'Add a pin here' });
  expect(
    (screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement)
      .value
  ).toBe('1950');
});

it('says that no boundary is known at the point in the sea', async () => {
  render(await NoBoundary());

  const popup = screen.getByRole('dialog', { name: 'Add a pin here' });

  within(popup).getByText('-34.500000, 17.000000');
  expect(
    within(popup).getByText('No boundary known on this date').textContent
  ).toBe('No boundary known on this date');
  within(popup).getByRole('button', { name: 'Add a pin here' });
});

// PIN-05
it('shows the save toast over the map on 1950-01-01, with no popup', async () => {
  render(await SavedToast());

  expect(screen.getByText('Pin saved. Transvaal').textContent).toBe(
    'Pin saved. Transvaal'
  );
  screen.getByRole('button', { name: 'Add a pin' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(
    (screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement)
      .value
  ).toBe('1950');
});

// NFR-05
it('places the save toast above the date sheet on a phone', async () => {
  phoneScreen();
  render(await SavedToast());

  expect(screen.getByRole('status').hasAttribute('data-placed')).toBe(true);
});

// NFR-05
it('puts the point, the rows and the note in the date sheet on a phone, with no popup', async () => {
  phoneScreen();
  render(await Page());

  const details = within(
    screen.getByRole('region', { name: 'Map date' })
  ).getByRole('group', { name: 'Point details' });

  within(details).getByText('Point on the map');
  within(details).getByText('-26.204100, 28.047300');
  within(details).getByText('Transvaal');
  within(details).getByRole('button', { name: 'Close' });
  screen.getByText(
    'Look-up only on a phone. Add people and pins on a tablet or computer.'
  );
  expect(screen.queryByRole('button', { name: 'Add a pin here' })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('titles each page', () => {
  expect([metadata.title, noBoundary.title, savedToast.title]).toEqual([
    'Click popup, chain',
    'Click popup, no boundary',
    'Pin saved, toast',
  ]);
});
