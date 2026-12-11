import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import Page, { metadata } from '@ks/app/screens/map-phone-sheet/page';

vi.mock('@ks/server/auth/current.mts', () => ({ requireDevPage: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));

const desktop = window.matchMedia;

afterEach(() => {
  window.matchMedia = desktop;
});

const sheet = () => screen.getByRole('dialog', { name: 'Layers and filters' });

// EXP-03
it('opens the sheet on Layers, with the groups, the legend and the badge 2', async () => {
  render(await Page());

  expect(
    within(sheet()).getByRole('group', { name: 'Boundaries' })
  ).toBeVisible();
  within(sheet()).getByRole('heading', { name: 'Reading the map' });
  within(sheet()).getByRole('tab', { name: 'Filters, 2 active' });
});

// EXP-03
it('shows the filters of the board on the tab Filters', async () => {
  render(await Page());
  fireEvent.click(within(sheet()).getByRole('tab', { name: /^Filters/ }));

  expect(
    (within(sheet()).getByLabelText('Surname') as HTMLInputElement).disabled
  ).toBe(false);
  within(sheet()).getByRole('button', { name: 'Remove Rossouw' });
  expect(
    (within(sheet()).getByLabelText('Branch') as HTMLSelectElement).value
  ).toBe('descendants');
  within(sheet()).getByLabelText('Descendants of');
  within(sheet()).getByRole('button', { name: 'Clear filters' });
});

it('stays open after Close, as a board shows it', async () => {
  render(await Page());
  fireEvent.click(within(sheet()).getByRole('button', { name: 'Close' }));
  expect(sheet()).toBeVisible();
});

it('titles the page', () => {
  expect(metadata.title).toBe('Map, phone sheet');
});
