import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { phoneScreen } from '@ks/app/screens/__tests__/dev-screen';
import Page, { metadata } from '@ks/app/screens/map-account-menu/page';
import { accountInitial } from '@ks/lib/domain/auth/initial.mts';

const open = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));

it('puts the menu in the account slot on desktop, with no Layers button', async () => {
  render(await Page());

  const account = screen.getByTestId('account-slot');

  expect(
    account.contains(screen.getByRole('button', { name: 'Account menu' }))
  ).toBe(true);
  expect(
    screen.queryByRole('button', { name: 'Layers and filters' })
  ).toBeNull();
  expect(screen.getByRole('button', { name: 'Account menu' }).textContent).toBe(
    accountInitial('researcher@example.com')
  );
  open();
  expect(screen.getByText('Signed in as').parentElement?.textContent).toContain(
    'researcher@example.com'
  );
  expect(screen.getAllByRole('menuitem')).toHaveLength(4);
  // The items do nothing on this sample screen but close the menu.
  fireEvent.click(
    screen.getByRole('menuitem', { name: 'Sources and attributions' })
  );
  expect(screen.queryByRole('menu')).toBeNull();
  open();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
  expect(screen.queryByRole('menu')).toBeNull();
});

it('puts the menu in the search pill on a phone, with the Layers button', async () => {
  phoneScreen();

  render(await Page());

  const search = screen.getByTestId('search-slot');
  const layers = screen.getByTestId('layers-slot');

  expect(search.contains(screen.getByRole('search'))).toBe(true);

  expect(
    layers.contains(screen.getByRole('button', { name: 'Layers and filters' }))
  ).toBe(true);
});

it('titles the page', () => {
  expect(metadata.title).toBe('Account menu');
});
