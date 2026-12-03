import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import Page, { metadata } from '@ks/app/screens/map-phone-landscape/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const desktop = window.matchMedia;

afterEach(() => {
  window.matchMedia = desktop;
});

// NFR-05, NFR-08
it('shows the credits text above the collapsed sheet in the dock on a phone', async () => {
  window.matchMedia = (() => ({
    addEventListener: () => {},
    matches: true,
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  render(await Page());

  const dock = screen.getByTestId('dock-slot');
  const credits = screen.getByText(/Made with Natural Earth/);
  const sheet = screen.getByRole('button', { name: 'Expand the sheet' });

  expect(dock.contains(credits)).toBe(true);
  expect(
    credits.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Credits' })).toBeNull();
});

// The board has no Attributions dialog, so the button opens nothing.
it('opens no dialog from Attributions', async () => {
  render(await Page());

  fireEvent.click(screen.getByRole('button', { name: 'Attributions' }));

  expect(screen.queryByRole('dialog')).toBeNull();
});

// NFR-08
it('puts a collapsible credits line in the credits slot on a desktop', async () => {
  render(await Page());

  const slot = screen.getByTestId('credits-slot');

  expect(slot.contains(screen.getByRole('button', { name: 'Credits' }))).toBe(
    true
  );
});

it('titles the page', () => {
  expect(metadata.title).toBe('Map, phone on its side');
});
