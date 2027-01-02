import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, openMapAt, trackPolityRequests } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// BND-05, MAP-04: one line for each border, none on the coast.

// The coast of Natal at Durban, which has no border line.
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
  await openMapAt(page, '1910-07-01');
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
  const requests = trackPolityRequests(page);

  await openMapAt(page, '1994-04-26');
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

const turnPolitiesOff = async (page: Page) => {
  const panel = page.getByRole('complementary', { name: 'Layers and filters' });

  await panel.getByRole('checkbox', { exact: true, name: 'Polities' }).click();
  await settled(page);
};

/**
 * What the map draws now of the contested areas: the polities of the hatch, the two names of each
 * label with a second line, and the count of tints.
 */
const contestedDrawn = (page: Page) =>
  page.evaluate(() => {
    const { kinscapeMap } = window as unknown as TestWindow;
    const drawnIn = (layer: string) =>
      kinscapeMap
        .queryRenderedFeatures(undefined, { layers: [layer] })
        .map(feature => feature.properties);
    const sorted = (values: string[]) => [...new Set(values)].sort();

    return {
      hatch: sorted(drawnIn('polity-hatch').map(row => String(row.polity))),
      labels: sorted(
        drawnIn('polity-labels').flatMap(row =>
          row.other ? [`${row.name} / ${row.other}`] : []
        )
      ),
      tints: drawnIn('polity-fills').length,
    };
  });

// BND-04, MAP-04, NFR-01
test('hatches the two contested areas on 1901-06-01, hides them with "Polities" off and sends no request', async ({
  page,
}) => {
  const requests = trackPolityRequests(page);

  await openMapAt(page, '1901-06-01');
  await jumpTo(page, [27, -27.5], 5);
  await expect
    .poll(async () => (await contestedDrawn(page)).hatch)
    .toEqual(['orange-free-state-republic', 'south-african-republic']);
  await expect
    .poll(async () => (await contestedDrawn(page)).labels)
    .toEqual([
      'Orange Free State / Orange River Colony',
      'South African Republic / Transvaal Colony',
    ]);

  const count = requests.length;
  const before = await contestedDrawn(page);

  expect(before.tints).toBeGreaterThan(0);

  await goTo(page, '1902-06-01');
  await settled(page);

  // MapLibre drops a hidden label from its placement index on the next frame.
  await expect
    .poll(() => contestedDrawn(page))
    .toEqual({ hatch: [], labels: [], tints: expect.any(Number) });

  await goTo(page, '1901-06-01');
  await settled(page);
  expect((await contestedDrawn(page)).hatch).toHaveLength(2);

  await turnPolitiesOff(page);
  await expect
    .poll(() => contestedDrawn(page))
    .toEqual({ hatch: [], labels: [], tints: 0 });
  expect(requests).toHaveLength(count);
});

// MAP-05: the data has no African area on 1901-06-01 (M4.5.9), so a date with areas proves it.
test('keeps the African areas with "Polities" off', async ({ page }) => {
  const areasDrawn = () =>
    page.evaluate(
      () =>
        (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
          undefined,
          { layers: ['area-fills'] }
        ).length
    );

  await openMapAt(page, '1820-06-01');
  await jumpTo(page, [28, -28.5], 5);
  await expect.poll(areasDrawn).toBeGreaterThan(0);

  const before = await areasDrawn();

  await turnPolitiesOff(page);
  expect(await areasDrawn()).toBe(before);
});

test('draws no border line with "Polities" off', async ({ page }) => {
  await openMapAt(page, '1910-07-01');
  await jumpTo(page, [28, -28.5], 5);
  await expect.poll(() => drawn(page)).not.toHaveLength(0);

  await turnPolitiesOff(page);
  expect(await drawn(page)).toEqual([]);
});

/** The layers that draw a border at `at`, in a box of 12 px around it: the solid one and the dashed one. */
const layersAt = (page: Page, at: [number, number]) =>
  page.evaluate(([longitude, latitude]) => {
    const { kinscapeMap } = window as unknown as TestWindow;
    const { x, y } = kinscapeMap.project([longitude, latitude]);
    const box: [[number, number], [number, number]] = [
      [x - 6, y - 6],
      [x + 6, y + 6],
    ];
    const found = (layer: string) =>
      kinscapeMap.queryRenderedFeatures(box, { layers: [layer] }).length > 0;

    return {
      dashed: found('polity-borders-low'),
      solid: found('polity-borders'),
    };
  }, at);

// A vertex that two Polities share, from the committed data.
const LESOTHO_FREE_STATE: [number, number] = [27.613, -29.1338];
const ESWATINI_TRANSVAAL: [number, number] = [30.8364, -26.8051];
const CAPE_FREE_STATE: [number, number] = [26.1394, -30.4937];
const GAUTENG_NORTH_WEST: [number, number] = [27.4659, -26.2005];
const FREE_STATE_NORTHERN_CAPE: [number, number] = [24.5216, -29.8124];

/** Opens the map on `date` and gives the layers that draw the border at each of `places`, once a border draws there. */
const layersOn = async (
  page: Page,
  date: string,
  places: readonly [number, number][]
) => {
  await openMapAt(page, date);

  const found = [];

  for (const at of places) {
    await jumpTo(page, at, 8);
    await expect
      .poll(() => layersAt(page, at))
      .not.toEqual({ dashed: false, solid: false });
    found.push(await layersAt(page, at));
  }

  return found;
};

const SOLID = { dashed: false, solid: true };
const DASHED = { dashed: true, solid: false };

// BND-05
test('draws the borders of Lesotho and eSwatini solid, and that of the Cape and the Orange Free State dashed, on 1950-01-01', async ({
  page,
}) => {
  expect(
    await layersOn(page, '1950-01-01', [
      LESOTHO_FREE_STATE,
      ESWATINI_TRANSVAAL,
      CAPE_FREE_STATE,
    ])
  ).toEqual([SOLID, SOLID, DASHED]);
});

// BND-05
test('draws the border of Gauteng and North West dashed, and each other province border solid, on 2007-01-01', async ({
  page,
}) => {
  expect(
    await layersOn(page, '2007-01-01', [
      GAUTENG_NORTH_WEST,
      LESOTHO_FREE_STATE,
      FREE_STATE_NORTHERN_CAPE,
    ])
  ).toEqual([DASHED, SOLID, SOLID]);
});
