import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  centreOn,
  clickPopup,
  emptyPoint,
  hideSeededPins,
  openMapAt,
  redrawTimes,
} from '@ks/e2e/map-points';
import { PHONE_VIEW } from '@ks/e2e/phone';
import { settled } from '@ks/e2e/settled';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

// BND-05, BND-11, MAP-05: the "Districts" row counts the districts and draws their lines.

const LINES = ['district-lines', 'district-lines-low'];
const SHARED = ['district-lines-shared', 'district-lines-shared-low'];

const row = (page: Page, name = 'Districts') =>
  page.getByRole('checkbox', { exact: true, name });

/** How many features the map draws now in `layer`. */
const drawnIn = async (page: Page, layer: string) => {
  await page.waitForFunction(() => 'kinscapeMap' in window);

  return page.evaluate(
    id =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: [id] }
      ).length,
    layer
  );
};

/** The `visibility` of each layer of `ids`. */
const visibility = (page: Page, ids: string[]) =>
  page.evaluate(
    layers =>
      layers.map(id =>
        (window as unknown as TestWindow).kinscapeMap.getLayoutProperty(
          id,
          'visibility'
        )
      ),
    ids
  );

/** The JSON of the filter of the layer `id`. */
const filterOf = (page: Page, id: string) =>
  page.evaluate(
    layer =>
      JSON.stringify(
        (window as unknown as TestWindow).kinscapeMap.getFilter(layer)
      ),
    id
  );

// MAP-05
test('at the start "Districts" is off, the other rows are on, and the map draws no district line', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  await expect(row(page)).not.toBeChecked();
  await expect(row(page, 'Polities')).toBeChecked();
  await expect(row(page, 'African polities')).toBeChecked();
  expect(await visibility(page, [...LINES, ...SHARED])).toEqual([
    'none',
    'none',
    'none',
    'none',
  ]);
});

// BND-11
for (const [date, text] of [
  ['1800-01-01', '4 districts on this date'],
  ['1685-07-15', 'No districts on this date'],
] as const) {
  test(`on ${date} the row reads "${text}", on and off`, async ({ page }) => {
    await openMapAt(page, date);
    await settled(page);

    await expect(row(page)).toHaveAccessibleDescription(text);
    await row(page).check();
    await expect(row(page)).toHaveAccessibleDescription(text);
  });
}

// BND-05, NFR-06
test('on 1800-01-01 the lines are solid for high confidence and dashed for low', async ({
  page,
}) => {
  await hideSeededPins(page);
  await openMapAt(page, '1800-01-01');
  await row(page).check();
  await settled(page);

  expect(await visibility(page, LINES)).toEqual(['visible', 'visible']);

  const dashes = await page.evaluate(
    ids =>
      ids.map(id =>
        (window as unknown as TestWindow).kinscapeMap.getPaintProperty(
          id,
          'line-dasharray'
        )
      ),
    LINES
  );

  expect(dashes[0]).toBeUndefined();
  expect(dashes[1]).toBeDefined();
  await expect
    .poll(
      async () =>
        (await drawnIn(page, LINES[0])) + (await drawnIn(page, LINES[1]))
    )
    .toBeGreaterThan(0);
});

/** Opens the map with "Districts" on and the precision on Day, and gives the Map date slider. */
const openOnDayWithRow = async (page: Page) => {
  await page.goto('/');
  await settled(page);
  await row(page).check();
  await page.getByRole('radio', { name: 'Day' }).click();

  return page.getByRole('slider', { name: 'Map date' });
};

// MAP-04: the filter follows the slider while it moves, with no release.
test('a drag from 1804-07-10 to 1804-07-11 changes the district lines with no release', async ({
  page,
}) => {
  const slider = await openOnDayWithRow(page);

  await slider.fill(String(toDay('1804-07-10')));
  await expect
    .poll(() => filterOf(page, LINES[0]))
    .toContain(String(toDay('1804-07-10')));

  const before = await filterOf(page, LINES[0]);

  await slider.fill(String(toDay('1804-07-11')));
  await expect.poll(() => filterOf(page, LINES[0])).not.toBe(before);
});

// MAP-05
test('"Polities" on hides the shared lines, and "Polities" off shows them', async ({
  page,
}) => {
  await openMapAt(page, '1800-01-01');
  await row(page).check();
  await settled(page);

  expect(await visibility(page, SHARED)).toEqual(['none', 'none']);

  await row(page, 'Polities').uncheck();
  await expect
    .poll(() => visibility(page, SHARED))
    .toEqual(['visible', 'visible']);
  await expect
    .poll(() => visibility(page, LINES))
    .toEqual(['visible', 'visible']);

  await row(page).uncheck();
  await expect.poll(() => visibility(page, SHARED)).toEqual(['none', 'none']);
});

// MAP-05
test('with "Polities" and "African polities" off, "Districts" on brings the boundary credits back', async ({
  page,
}) => {
  await openMapAt(page, '1800-01-01');
  await settled(page);

  // Only a source of the layer "Polities" names this credit. Natural Earth also credits the basemap.
  const card = page.locator('p', {
    hasText: 'afrith/historical-boundary-data',
  });
  // A press outside closes the card, so each step opens it again.
  const openCredits = async () => {
    await page.getByRole('button', { name: 'Credits' }).click();
  };

  await openCredits();
  await expect(card).toBeVisible();
  await row(page, 'Polities').uncheck();
  await row(page, 'African polities').uncheck();
  await openCredits();
  await expect(card).toHaveCount(0);
  await row(page).check();
  await openCredits();
  await expect(card).toBeVisible();
});

// MAP-07
test('a click in Graaff-Reinet names the district with "Districts" off', async ({
  page,
}) => {
  await hideSeededPins(page);
  await openMapAt(page, '1800-01-01');

  const centre = await centreOn(page, [24.55, -32.25], 8);

  await settled(page);

  const at = await emptyPoint(page, centre, 0, 60);

  await expect(row(page)).not.toBeChecked();
  await page.mouse.click(at.x, at.y);
  await expect(clickPopup(page)).toContainText('Graaff-Reinet');
});

// NFR-06
test('Space on the row shows the lines', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  await row(page).focus();
  await page.keyboard.press('Space');
  await expect(row(page)).toBeChecked();
  await expect
    .poll(() => visibility(page, LINES))
    .toEqual(['visible', 'visible']);
});

// MAP-05
test('with the row off, no district layer draws', async ({ page }) => {
  await openMapAt(page, '1800-01-01');
  await settled(page);

  for (const layer of [...LINES, ...SHARED]) {
    expect(await drawnIn(page, layer)).toBe(0);
  }
});

test.describe('on a phone, 392 px wide', () => {
  test.use(PHONE_VIEW);

  test('the Layers sheet shows the row and its text in full, and the row switches the lines', async ({
    page,
  }) => {
    await openMapAt(page, '1800-01-01');
    await settled(page);
    await page.getByRole('button', { name: 'Layers and filters' }).click();

    const dialog = page.getByRole('dialog', { name: 'Layers and filters' });
    const districts = dialog.getByRole('checkbox', {
      exact: true,
      name: 'Districts',
    });

    await expect(districts).toBeVisible();
    await expect(dialog.getByText('4 districts on this date')).toBeVisible();

    const text = await dialog
      .getByText('4 districts on this date')
      .boundingBox();

    expect(text!.x + text!.width).toBeLessThanOrEqual(392);
    await districts.check();
    await expect
      .poll(() => visibility(page, LINES))
      .toEqual(['visible', 'visible']);
  });
});

// NFR-01: 20 steps across 1804-07-11 with the row on.
test(
  'each redraw across 1804-07-11 with the row on stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    await openOnDayWithRow(page);

    const first = toDay('1804-07-01');
    const times = await redrawTimes(
      page,
      Array.from({ length: 20 }, (_, step) => first + step)
    );

    expect(times.filter(time => time >= 2500)).toEqual([]);
  }
);
