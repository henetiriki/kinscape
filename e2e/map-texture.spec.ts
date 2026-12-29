import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, openMapAt } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { JOHANNESBURG } from '@ks/lib/design/samples.mts';

// MAP-02: the land has the paper texture and the sea has none.

const IMAGE = '**/map/land-texture.png';
// The Indian Ocean off Durban.
const SEA: [number, number] = [32, -30];

test.use({ viewport: { height: 900, width: 1440 } });

// A synthetic Pin at Johannesburg that shows on 1910-07-01. The test serves it, so it needs no seed.
const PIN = {
  date1: '1910',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-000000000000',
  latitude: JOHANNESBURG.latitude,
  longitude: JOHANNESBURG.longitude,
  qualifier: 'EXACT',
  span: { validFrom: 53_000, validTo: null },
};

const jumpTo = async (page: Page, at: [number, number]) => {
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.evaluate(([longitude, latitude]) => {
    const { kinscapeMap } = window as unknown as TestWindow;

    kinscapeMap.jumpTo({ center: [longitude, latitude], zoom: 7 });
  }, at);
  await settled(page);
};

/** A border draws in one of these layers, as its confidence says. */
const BORDERS = ['polity-borders', 'polity-borders-low'];

/** The number of features of `layers` that the map draws in the view. */
const drawn = (page: Page, layers: string[]) =>
  page.evaluate(
    ids =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: ids }
      ).length,
    layers
  );

// The number of texture features that the map draws at the centre of the view after a jump to `at`.
const texturesAt = async (page: Page, at: [number, number]) => {
  await jumpTo(page, at);

  return page.evaluate(([longitude, latitude]) => {
    const { kinscapeMap } = window as unknown as TestWindow;
    const point = kinscapeMap.project([longitude, latitude]);

    return kinscapeMap.queryRenderedFeatures(point, {
      layers: ['land-texture'],
    }).length;
  }, at);
};

const imageLoaded = async (page: Page) => {
  await page.waitForFunction(() => 'kinscapeMap' in window);

  return page.evaluate(() =>
    (window as unknown as TestWindow).kinscapeMap.hasImage('land-texture')
  );
};

/** Waits for the texture image, and gives the texture features at Johannesburg. */
const texturesOnLand = async (page: Page) => {
  await expect.poll(() => imageLoaded(page)).toBe(true);

  return texturesAt(page, [JOHANNESBURG.longitude, JOHANNESBURG.latitude]);
};

test('draws the texture on the land at 1910-07-01 and not on the sea', async ({
  page,
}) => {
  await openMapAt(page, '1910-07-01');

  expect(await texturesOnLand(page)).toBeGreaterThan(0);
  expect(await texturesAt(page, SEA)).toBe(0);
});

test('keeps the texture with "Polities" off and gives it no panel row', async ({
  page,
}) => {
  await page.goto('/');

  const panel = page.getByRole('complementary', { name: 'Layers and filters' });

  await panel.getByRole('checkbox', { exact: true, name: 'Polities' }).click();
  await expect(
    panel.getByRole('checkbox', { exact: true, name: 'Polities' })
  ).not.toBeChecked();
  expect(await texturesOnLand(page)).toBeGreaterThan(0);
  await expect(panel.getByRole('checkbox', { name: /texture/i })).toHaveCount(
    0
  );
  await expect(panel.getByText(/texture/i)).toHaveCount(0);
});

test('shows the map with no message when the image request fails', async ({
  page,
}) => {
  await page.route(IMAGE, route => route.abort());
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [PIN], unmapped: [] } })
  );
  await openMapAt(page, '1910-07-01');
  await jumpTo(page, [JOHANNESBURG.longitude, JOHANNESBURG.latitude]);

  expect(await imageLoaded(page)).toBe(false);

  for (const layers of [['land'], BORDERS, ['pins']]) {
    await expect
      .poll(() => drawn(page, layers), layers.join())
      .toBeGreaterThan(0);
  }

  // The route announcer of Next is an empty alert, so match an alert with text.
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(
    0
  );
  await expect(page.getByRole('textbox', { name: 'Date shown' })).toBeVisible();
});

// NFR-01
test('sends no new request for the image when the Map date moves', async ({
  page,
}) => {
  const requests: string[] = [];

  page.on('request', request => {
    if (request.url().endsWith('/map/land-texture.png')) {
      requests.push(request.url());
    }
  });
  await page.goto('/');
  await expect.poll(() => imageLoaded(page)).toBe(true);
  await goTo(page, '1910-07-01');
  await settled(page);
  await goTo(page, '1950-01-01');
  await settled(page);
  expect(requests).toHaveLength(1);
});
