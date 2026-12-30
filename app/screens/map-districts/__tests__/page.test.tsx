import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { dateShown, phoneScreen } from '@ks/app/screens/__tests__/dev-screen';
import Page, { metadata } from '@ks/app/screens/map-districts/page';

// BND-11, MAP-05. Data is synthetic.
it('lists "Polities", "Districts" and "African polities", all on, and no Basemap group', async () => {
  render(await Page());

  for (const name of ['Polities', 'Districts', 'African polities']) {
    expect(screen.getByRole('checkbox', { name })).toBeChecked();
  }

  screen.getByText('15 districts on this date');
  expect(screen.queryByText('Basemap')).toBeNull();
  expect(screen.queryByRole('checkbox', { name: 'Rivers' })).toBeNull();
  expect(dateShown()).toBe('1901');
});

// MAP-05
it('names the boundary sources in the credits line on a desktop', async () => {
  render(await Page());

  expect(screen.getByRole('button', { name: 'Credits' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Attributions' })).toBeVisible();
});

// NFR-05
it('shows the Layers button and no panel on a phone', async () => {
  phoneScreen();
  render(await Page());

  expect(screen.queryByRole('checkbox', { name: 'Districts' })).toBeNull();
  expect(
    within(document.body).getByRole('button', { name: /Layers/ })
  ).toBeVisible();
});

it('titles the page', () => {
  expect(metadata.title).toBe('Map, districts');
});
