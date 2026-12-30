import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import {
  dateSheetDetails,
  dateShown,
  phoneScreen,
  popupPoint,
  titlesOf,
} from '@ks/app/screens/__tests__/dev-screen';
import Page, { metadata } from '@ks/app/screens/map-contested/page';
import SearchPage, {
  metadata as search,
} from '@ks/app/screens/map-contested/search/page';

const CLAIMS = [
  'South African RepublicRepublic · contested claim',
  'Transvaal ColonyColony · contested claim',
];

// BND-04, MAP-07. Data is synthetic.
it('shows both claims in the click popup at Pretoria, on 14 June 1901', async () => {
  render(await Page());

  const popup = screen.getByRole('dialog', { name: 'Add a pin here' });

  expect(popupPoint(popup).x).toBe('832px');
  expect(
    within(popup)
      .getAllByRole('listitem')
      .map(row => row.textContent)
  ).toEqual(CLAIMS);
  expect(dateShown()).toBe('1901');
  expect(screen.getByRole('tab', { name: /Filters/ }).textContent).toBe(
    'Filters2'
  );
});

// NFR-05
it('shows both claims in the date sheet on a phone, with no popup', async () => {
  phoneScreen();
  render(await Page());

  expect(
    within(dateSheetDetails())
      .getAllByText(/contested claim/)
      .map(row => row.parentElement?.textContent)
  ).toEqual(CLAIMS);
  expect(screen.queryByRole('dialog')).toBeNull();
});

// MAP-08, BND-04
it('shows both names in the Place row of the search list, with the list open', async () => {
  render(await SearchPage());

  expect(
    screen.getByRole('combobox', { name: 'Search people and places' })
  ).toHaveValue('Ross');
  expect(
    within(screen.getByRole('option', { name: /Rossfontein/ })).getByText(
      'Farm · South African Republic / Transvaal Colony'
    ).textContent
  ).toBe('Farm · South African Republic / Transvaal Colony');
});

it('titles each page', () => {
  expect(titlesOf(metadata, search)).toEqual([
    'Map, contested claims',
    'Map, contested claims, search',
  ]);
});
