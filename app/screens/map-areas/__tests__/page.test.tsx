import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { phoneScreen } from '@ks/app/screens/__tests__/dev-screen';
import LayersPage, {
  metadata as layers,
} from '@ks/app/screens/map-areas/layers/page';
import Page, { metadata } from '@ks/app/screens/map-areas/page';

const rows = (popup: HTMLElement) =>
  within(popup)
    .getAllByRole('listitem')
    .map(row => row.textContent);

// MAP-07. Data is synthetic.
it('shows the colony and the area of the point in the click popup, on 1820-06-01', async () => {
  render(await Page());

  const popup = screen.getByRole('dialog', { name: 'Add a pin here' });

  expect(popup.parentElement?.style.getPropertyValue('--x')).toBe('1157px');
  expect(rows(popup)).toEqual([
    'Cape Colony (British)Colony',
    'NgqikaApproximate area',
  ]);
  expect(
    (screen.getByRole('textbox', { name: 'Date shown' }) as HTMLInputElement)
      .value
  ).toBe('1820');
});

// MAP-05, BND-10
it('lists the two Boundaries rows and the "Approximate area" legend row in the panel', async () => {
  render(await Page());

  screen.getByRole('checkbox', { name: 'Polities' });
  screen.getByRole('checkbox', { name: 'African polities' });
  screen.getByText('3 of 214 shown on this date');
  // The popup row and the Legend row.
  expect(screen.getAllByText('Approximate area')).toHaveLength(2);
});

// NFR-05
it('puts the point and its rows in the date sheet on a phone, with no popup', async () => {
  phoneScreen();
  render(await Page());

  const details = within(
    screen.getByRole('region', { name: 'Map date' })
  ).getByRole('group', { name: 'Point details' });

  within(details).getByText('Ngqika');
  expect(screen.queryByRole('dialog')).toBeNull();
});

// NFR-05
it('opens the Layers sheet on a phone, with 2 filters', async () => {
  phoneScreen();
  render(await LayersPage());

  const sheet = within(screen.getByRole('dialog'));

  sheet.getByRole('checkbox', { name: 'African polities' });
  expect(sheet.getByRole('tab', { name: /Filters/ }).textContent).toBe(
    'Filters2'
  );
});

it('titles each page', () => {
  expect([metadata.title, layers.title]).toEqual([
    'Map, African areas',
    'Map, African areas, Layers',
  ]);
});
