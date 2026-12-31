import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  clickNearJohannesburg,
  clickPopup,
  dateField,
  drawnPolities,
  goTo,
  typeDate,
} from '@ks/e2e/map-points';
import { PHONE } from '@ks/e2e/phone';
import { settled } from '@ks/e2e/settled';
import { EARLY_FILES } from '@ks/lib/domain/map/early.mts';

// NFR-02, NFR-01, NFR-05: the "Loading the map" card shows while the first load holds the boundary
// file past 500 ms. A failed file shows a toast with "Try again" and no card. NFR-02 also has the
// `first-load` measure of MapView.

const POLITIES = '**/map/polities.geojson*';
const card = (page: Page) => page.getByText('Loading the map');
const bar = (page: Page) => page.getByRole('progressbar');
const toast = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'The borders did not load.' });

/** On the People page, presses "Map" and waits for the map. */
const pressMap = async (page: Page) => {
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  await page.getByRole('link', { name: 'Map' }).click();
  await expect(dateField(page)).toBeVisible();
};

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
  await pressMap(page);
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
  await clickNearJohannesburg(page);
  await expect(clickPopup(page)).toContainText('Transvaal');
});

/** Records each request of a file that the page asks for early, in the list that it returns. */
const earlyRequests = (page: Page) => {
  const requested: string[] = [];

  page.on('request', request => {
    const path = decodeURIComponent(new URL(request.url()).pathname);

    if (EARLY_FILES.includes(path)) requested.push(path);
  });

  return requested;
};

// NFR-02: the page asks for the boundary file and the label font before its scripts run.
test('the <head> of the map page preloads the boundary file and the label font', async ({
  page,
}) => {
  const html = await (await page.request.get('/')).text();
  const preloads = html
    .slice(0, html.indexOf('</head>'))
    .split('<link ')
    .map(tag => tag.slice(0, tag.indexOf('>')))
    .filter(tag => tag.includes('rel="preload"') && tag.includes('as="fetch"'));

  expect(preloads).toHaveLength(EARLY_FILES.length);

  for (const file of EARLY_FILES) {
    expect(preloads).toContainEqual(expect.stringContaining(`href="${file}"`));
  }
});

for (const cache of ['on', 'off']) {
  // NFR-02: the early request serves the map, so the browser asks for each file once.
  test(`a direct open of / requests each early file once, with the browser cache ${cache}`, async ({
    page,
  }) => {
    const requested = earlyRequests(page);

    if (cache === 'off') {
      const devtools = await page.context().newCDPSession(page);

      await devtools.send('Network.enable');
      await devtools.send('Network.setCacheDisabled', { cacheDisabled: true });
    }

    await page.goto('/');
    await settled(page);
    await nextIdle(page);
    expect(requested.toSorted()).toEqual(EARLY_FILES.toSorted());
  });
}

// NFR-02: only the map page asks for the map files early, and the map still loads after another page.
test('a first page of /people requests no early file, and the map then shows the boundaries', async ({
  page,
}) => {
  const requested = earlyRequests(page);

  await page.goto('/people');
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  expect(requested).toEqual([]);
  await pressMap(page);
  await settled(page);
  await expect.poll(() => drawnPolities(page)).toBeGreaterThan(0);
});

// NFR-02: the `first-load` measure of MapView.
const firstLoad = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByName('first-load')
      .map(({ duration, startTime }) => ({ duration, startTime }))
  );

/** Draws a frame and waits for the `idle` after it. The `'ready'` listener of MapView runs before it. */
const nextIdle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>(resolve => {
        const map = (window as unknown as TestWindow).kinscapeMap;

        map.once('idle', () => resolve());
        map.triggerRepaint();
      })
  );

const expectNoFirstLoad = async (page: Page) => {
  await settled(page);
  await nextIdle(page);
  expect(await firstLoad(page)).toHaveLength(0);
};

test('a direct open of / records one first-load entry from 0, and a Map date change adds none', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await expect.poll(() => firstLoad(page)).toHaveLength(1);

  const [entry] = await firstLoad(page);

  expect(entry.startTime).toBe(0);
  expect(entry.duration).toBeGreaterThan(0);
  await typeDate(page, '1950');
  await settled(page);
  expect(await firstLoad(page)).toHaveLength(1);
});

test('a failed boundary file, and a first page of /people, record no first-load entry', async ({
  page,
}) => {
  await page.route(POLITIES, route => route.abort());
  await page.goto('/');
  await expect(toast(page)).toBeVisible();
  await expectNoFirstLoad(page);
  await page.unroute(POLITIES);
  await page.goto('/people');
  await pressMap(page);
  await expectNoFirstLoad(page);
});

// NFR-05
test.describe('on a phone', () => {
  test.use(PHONE);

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
