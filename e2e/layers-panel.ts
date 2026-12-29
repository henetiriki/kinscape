import type { Locator } from '@playwright/test';

// The parts of the Layers tab, in the desktop panel or the phone sheet that `panel` names.

export const politiesRow = (panel: Locator) =>
  panel
    .getByRole('group', { name: 'Boundaries' })
    .getByRole('checkbox', { exact: true, name: 'Polities' });

export const pinsRow = (panel: Locator) =>
  panel
    .getByRole('group', { name: 'Pins' })
    .getByRole('checkbox', { name: 'Pins' });

export const legendTitle = (panel: Locator) =>
  panel.getByRole('heading', { name: 'Reading the map' });
