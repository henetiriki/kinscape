import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

/** Opens the Sources dialog from the Attributions button of the map, and gives it. */
export const openSources = async (page: Page) => {
  await page.getByRole('button', { name: 'Attributions' }).click();

  const dialog = page.getByRole('dialog', { name: 'Sources and attributions' });

  await expect(dialog).toBeVisible();

  return dialog;
};
