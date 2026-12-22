import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import {
  clickPopup,
  dateField,
  drawnPolities,
  goTo,
  nearJohannesburg,
  typeDate,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// NFR-02, NFR-01, NFR-05: the "Loading the map" card shows while the first load holds the boundary
// file past 500 ms. A failed file shows a toast with "Try again" and no card.

const POLITIES = '**/map/polities.geojson*';
const card = (page: Page) => page.getByText('Loading the map');
const bar = (page: Page) => page.getByRole('progressbar');
const toast = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'The borders did not load.' });

/** Holds the boundary file until the returned function runs. */
const holdPolities = async (page: Page) => {
  let release = () => {};
  const held = new Promise<void>(resolve => {
    release = resolve;
  });

  await page.route(POLITIES, async route => {
    await held;
    await route.continue();
  });

  return release;
};

test('the card shows after 500 ms with a bar between 0 and 100, and goes with the boundaries', async ({
  page,
}) => {
  const release = await holdPolities(page);

  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await expect
    .poll(async () => Number(await bar(page).getAttribute('aria-valuenow')))
    .toBeGreaterThan(0);
  expect(Number(await bar(page).getAttribute('aria-valuenow'))).toBeLessThan(
    100
  );
  release();
  await expect(card(page)).toBeHidden();
  await settled(page);
  expect(await drawnPolities(page)).toBeGreaterThan(0);
});

test('a Map date that is set while the file is held shows the boundaries of that date', async ({
  page,
}) => {
  const release = await holdPolities(page);

  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await goTo(page, '1950');
  release();
  await expect(card(page)).toBeHidden();
  await settled(page);
  await expect(dateField(page)).toHaveValue(/1950/);
  expect(await drawnPolities(page)).toBeGreaterThan(0);
});

test('a map that is ready before the delay shows no card', async ({ page }) => {
  // The app waits 500 ms with a timer. The test holds that timer until the map is ready.
  await page.addInitScript(() => {
    const held: (() => void)[] = [];
    const original = window.setTimeout.bind(window);

    (window as unknown as { held500: (() => void)[] }).held500 = held;
    window.setTimeout = ((callback: () => void, delay?: number) => {
      if (delay === 500) {
        held.push(callback);

        return 0;
      }

      return original(callback, delay);
    }) as typeof window.setTimeout;
  });
  await page.goto('/');
  await settled(page);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { held500: unknown[] }).held500.length
      )
    )
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    for (const callback of (window as unknown as { held500: (() => void)[] })
      .held500) {
      callback();
    }
  });
  // The held callbacks set state. `settled` waits for the render that would show the card.
  await settled(page);
  await expect(card(page)).toHaveCount(0);
});

test('a Map date change and a visit to People show no card on a loaded map', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await typeDate(page, '1950');
  await expect(card(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: /^People/ }).click();
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  await page.getByRole('link', { name: 'Map' }).click();
  await expect(dateField(page)).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test('a failed boundary file shows no card and a toast; "Try again" loads the borders', async ({
  page,
}) => {
  let fail = true;

  await page.route(POLITIES, route =>
    fail ? route.abort() : route.continue()
  );
  await page.goto('/');
  await expect(toast(page)).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  fail = false;
  await toast(page).getByRole('button', { name: 'Try again' }).click();
  await expect(toast(page)).toBeHidden();
  await expect(card(page)).toHaveCount(0);
  await expect.poll(() => drawnPolities(page)).toBeGreaterThan(0);

  // The popup reads the reloaded file too (MAP-07).
  await goTo(page, '1950');

  const city = await nearJohannesburg(page);

  await page.mouse.click(city.x, city.y);
  await expect(clickPopup(page)).toContainText('Transvaal');
});

// NFR-05
test.describe('on a phone', () => {
  test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

  test('the card shows below the layers button', async ({ page }) => {
    const release = await holdPolities(page);

    await page.goto('/');
    await expect(card(page)).toBeVisible();

    const cardBox = await card(page).boundingBox();
    const layersBox = await page
      .getByRole('button', { name: 'Layers' })
      .boundingBox();

    expect(cardBox!.y).toBeGreaterThanOrEqual(layersBox!.y + layersBox!.height);
    release();
    await expect(card(page)).toBeHidden();
  });
});
