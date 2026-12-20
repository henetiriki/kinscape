import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// BND-05, MAP-04: one line for each border, none on the coast.

// The coast of Natal at Durban, where each Polity had a dashed outline before.
const DURBAN_COAST: [number, number] = [31.05, -29.87];

test.use({ viewport: { height: 900, width: 1440 } });

/** The `validFrom` of each border feature that the map draws in the view, sorted. */
const drawn = (page: Page, box?: [[number, number], [number, number]]) =>
  page.evaluate(
    area =>
      (window as unknown as TestWindow).kinscapeMap
        .queryRenderedFeatures(area, {
          layers: ['polity-borders', 'polity-borders-low'],
        })
        .map(feature => String(feature.properties.validFrom))
        .sort(),
    box
  );

const jumpTo = async (page: Page, at: [number, number], zoom: number) => {
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.evaluate(
    ([longitude, latitude, level]) => {
      const { kinscapeMap } = window as unknown as TestWindow;

      kinscapeMap.jumpTo({ center: [longitude, latitude], zoom: level });
    },
    [...at, zoom]
  );
  await settled(page);
};

test('draws no border line on the coast of Natal and draws one inland', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1910-07-01');
  await jumpTo(page, DURBAN_COAST, 10);

  const coast = await page.evaluate(([longitude, latitude]) => {
    const { kinscapeMap } = window as unknown as TestWindow;
    const { x, y } = kinscapeMap.project([longitude, latitude]);

    return kinscapeMap
      .queryRenderedFeatures(
        [
          [x - 8, y - 8],
          [x + 8, y + 8],
        ],
        { layers: ['polity-borders', 'polity-borders-low'] }
      )
      .map(feature => String(feature.properties.validFrom));
  }, DURBAN_COAST);

  expect(coast).toEqual([]);

  await jumpTo(page, [28, -28.5], 5);
  await expect.poll(() => drawn(page)).not.toHaveLength(0);
});

// MAP-04
test('changes the lines with the Map date and sends no request', async ({
  page,
}) => {
  const requests: string[] = [];

  page.on('request', request => {
    if (request.url().includes('/map/polities.geojson')) {
      requests.push(request.url());
    }
  });
  await page.goto('/');
  await goTo(page, '1994-04-26');
  await jumpTo(page, [28, -28.5], 5);

  const before = await drawn(page);
  const count = requests.length;

  await goTo(page, '1994-04-27');
  await settled(page);

  const after = await drawn(page);

  expect(before.length).toBeGreaterThan(0);
  expect(after.length).toBeGreaterThan(0);
  expect(after).not.toEqual(before);
  expect(requests).toHaveLength(count);
});

test('draws no border line with "Polities" off', async ({ page }) => {
  await page.goto('/');
  await goTo(page, '1910-07-01');
  await jumpTo(page, [28, -28.5], 5);
  await expect.poll(() => drawn(page)).not.toHaveLength(0);

  const panel = page.getByRole('complementary', { name: 'Layers and filters' });

  await panel.getByRole('checkbox', { name: 'Polities' }).click();
  await settled(page);
  expect(await drawn(page)).toEqual([]);
});
