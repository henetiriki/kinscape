import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { clickPopup, emptyPoint, goTo, slot } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

/** The "Add a pin here" button of the click popup. */
export const addHere = (page: Page) =>
  clickPopup(page).getByRole('button', { exact: true, name: 'Add a pin here' });

/** The text that a popup and the Coordinates field show for the map point under a page point. */
export const textAt = (page: Page, at: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const { lat, lng } = map.unproject([x - left, y - top]);

    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }, at);

/** How many Pin symbols the map draws within 12 px of a page point. */
export const pinsAt = async (page: Page, at: { x: number; y: number }) => {
  await settled(page);

  return page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();

    return map.queryRenderedFeatures(
      [
        [x - left - 12, y - top - 12],
        [x - left + 12, y - top + 12],
      ],
      { layers: ['pins'] }
    ).length;
  }, at);
};

/** Opens the map on `date` and gives an empty point `away` px from the corner, less 60 px for each worker slot. */
export const startAt = async (page: Page, date: string, away: number) => {
  await page.goto('/');
  await goTo(page, date);
  await page.waitForFunction(() => 'kinscapeMap' in window);

  return emptyPoint(page, { x: 0, y: 0 }, away - 60 * slot());
};

/** Clicks the empty map at a page point and chooses "Add a pin here" in the click popup. */
export const openPanelAt = async (page: Page, at: { x: number; y: number }) => {
  await page.mouse.click(at.x, at.y);
  await addHere(page).click();
};

/** Types the name in the Person field of the panel and picks the Person of that name. */
export const pickPerson = async (page: Page, family: string) => {
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
};

/** Fills the Person, a residence and the date, in the open "Add a pin" panel. */
export const fillPin = async (page: Page, family: string, date: string) => {
  await pickPerson(page, family);
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(date);
};

/** Chooses "Save" in the "Add a pin" panel and waits until the panel is gone. */
export const saveNewPin = async (page: Page) => {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toHaveCount(0);
};

/**
 * Types the address of the fake suggestion "Example Farm" in `form`, chooses Look up and picks the
 * one suggestion with Enter.
 */
export const lookUpFarm = async (form: Locator) => {
  const address = form.getByRole('combobox', { name: 'Address as recorded' });
  const list = form.page().getByRole('listbox', { name: 'Address matches' });

  await address.fill('Example Farm');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(list).toBeVisible();
  await expect(list.getByRole('option')).toHaveCount(1);
  await address.press('Enter');
};
