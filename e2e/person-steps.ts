import type { Page } from '@playwright/test';

import { settled } from '@ks/e2e/settled';

/** A name no other test uses, so a list holds one row for it. */
export const surname = () => `Synth${crypto.randomUUID().slice(0, 8)}`;

/** Saves a new Person on the form of `/people/new` and waits for the People page. */
export const createPerson = async (
  page: Page,
  family: string,
  given = 'Ana'
) => {
  await page.goto('/people/new');
  await settled(page);
  await page.getByLabel('Given names').fill(given);
  await page.getByLabel('Surname').fill(family);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(url => url.pathname === '/people');
};
