import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { phoneScreen } from '@ks/app/screens/__tests__/dev-screen';
import Page, { metadata } from '@ks/app/screens/map-phone-landscape/page';

// NFR-05, NFR-08
it('shows the collapsed credits line above the collapsed sheet in the dock on a phone', async () => {
  phoneScreen();
  render(await Page());

  const dock = screen.getByTestId('dock-slot');
  const credits = screen.getByRole('button', { name: 'Credits' });
  const sheet = screen.getByRole('button', { name: 'Expand the sheet' });

  expect(dock.contains(credits)).toBe(true);
  expect(
    credits.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
  expect(credits.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByText(/Made with Natural Earth/)).toBeNull();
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
