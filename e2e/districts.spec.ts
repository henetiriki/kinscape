import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { map } from '@ks/design/tokens.generated.ts';
import {
  centreOn,
  clickPopup,
  emptyPoint,
  hideSeededPins,
  openMapAt,
  redrawTimes,
  shownProperty,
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
  ['1685-07-15', '1 district on this date'],
  ['1682-08-30', 'No districts on this date'],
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
  expect(dashes[1]).toEqual([map.border['dash-on'], map.border['dash-off']]);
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

/** Moves the slider with an `input` event alone, as a drag does before the user lets go. */
const dragTo = (slider: Locator, day: number) =>
  slider.evaluate((input, value) => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;

    set?.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, day);

/** The first and last day of each district line that the map draws now. */
const drawnSpans = (page: Page) =>
  page.evaluate(
    layers =>
      (window as unknown as TestWindow).kinscapeMap
        .queryRenderedFeatures(undefined, { layers })
        .map(({ properties }) => [
          Number(properties.validFrom),
          properties.validTo === null ? null : Number(properties.validTo),
        ]),
    [...LINES, ...SHARED]
  );

// MAP-04: the lines follow the input of the slider, with no release. Stellenbosch gives a smaller shape on 1804-07-11.
test('a drag from 1804-07-10 to 1804-07-11 changes the lines of Stellenbosch with no release', async ({
  page,
}) => {
  const slider = await openOnDayWithRow(page);
  const change = toDay('1804-07-11');

  await dragTo(slider, toDay('1804-07-10'));
  await expect
    .poll(async () => (await drawnSpans(page)).some(([, to]) => to === change))
    .toBe(true);
  await dragTo(slider, change);
  await expect
    .poll(async () =>
      (await drawnSpans(page)).some(([from]) => from === change)
    )
    .toBe(true);
  expect((await drawnSpans(page)).some(([, to]) => to === change)).toBe(false);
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

const GRAAFF_REINET: [number, number] = [24.55, -32.25];

/** The names that the map draws now in `layer`. MapLibre gives only the symbols it placed. */
const namesIn = (page: Page, layer: string) =>
  shownProperty(page, layer, 'name');

/** Opens the map at `date` with "Districts" on and the map centred on `centre` at `zoom`. */
const openOnNames = async (
  page: Page,
  date: string,
  centre: [number, number],
  zoom: number
) => {
  await hideSeededPins(page);
  await openMapAt(page, date);
  await row(page).check();
  await centreOn(page, centre, zoom);
  await settled(page);
};

// MAP-06
test('from zoom 6 the map shows "Graaff-Reinet", and at zoom 5.9 no district name', async ({
  page,
}) => {
  await openOnNames(page, '1800-01-01', GRAAFF_REINET, 6);
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Graaff-Reinet');
  await centreOn(page, GRAAFF_REINET, 5.9);
  await expect.poll(() => namesIn(page, 'district-labels')).toEqual([]);
});

// MAP-05
test('with the row off no district name shows, and "Polities" off keeps the names', async ({
  page,
}) => {
  await openOnNames(page, '1800-01-01', GRAAFF_REINET, 7);
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Graaff-Reinet');
  await row(page, 'Polities').uncheck();
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Graaff-Reinet');
  await row(page).uncheck();
  await expect.poll(() => namesIn(page, 'district-labels')).toEqual([]);
});

// MAP-04: the name follows the input of the slider, with no release.
test('a drag from 1786-07-18 to 1786-07-19 keeps the name of Graaff-Reinet', async ({
  page,
}) => {
  const slider = await openOnDayWithRow(page);

  await centreOn(page, GRAAFF_REINET, 6);
  await dragTo(slider, toDay('1786-07-18'));
  await dragTo(slider, toDay('1786-07-19'));
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Graaff-Reinet');
});

// MAP-06
test('on 1836-08-10 the colony name hides "Graaff-Reinet" at zoom 6', async ({
  page,
}) => {
  await openOnNames(page, '1836-08-10', GRAAFF_REINET, 6);
  await expect
    .poll(() => namesIn(page, 'polity-labels'))
    .toContain('Cape Colony (British)');
  expect(await namesIn(page, 'district-labels')).not.toContain('Graaff-Reinet');
});

// MAP-06
test('on 1800-01-01 at zoom 7 each area name stays with "Districts" on', async ({
  page,
}) => {
  await hideSeededPins(page);
  await openMapAt(page, '1800-01-01');
  await centreOn(page, [26.5, -31.5], 7);
  await settled(page);

  const before = await namesIn(page, 'area-labels');

  await row(page).check();
  await settled(page);
  expect(before.length).toBeGreaterThan(0);
  await expect
    .poll(() => namesIn(page, 'area-labels'))
    .toEqual(expect.arrayContaining(before));
});

// MAP-06
test('on 1700-01-01 at zoom 8 on Stellenbosch the map shows "VOC Cape" and "Stellenbosch"', async ({
  page,
}) => {
  await openOnNames(page, '1700-01-01', [18.86, -33.93], 8);
  await expect.poll(() => namesIn(page, 'polity-labels')).toContain('VOC Cape');
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Stellenbosch');
});

// MAP-07
test('a click on the name "Graaff-Reinet" shows the district in the popup', async ({
  page,
}) => {
  await openOnNames(page, '1800-01-01', GRAAFF_REINET, 8);
  await expect
    .poll(() => namesIn(page, 'district-labels'))
    .toContain('Graaff-Reinet');

  const at = await page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const name = map
      .queryRenderedFeatures(undefined, { layers: ['district-labels'] })
      .find(({ properties }) => properties.name === 'Graaff-Reinet');

    if (!name) throw new Error('The map draws no name "Graaff-Reinet".');

    const { x, y } = map.project(
      (name.geometry as unknown as { coordinates: [number, number] })
        .coordinates
    );
    const { left, top } = map.getContainer().getBoundingClientRect();

    return { x: left + x, y: top + y };
  });

  await page.mouse.click(at.x, at.y);
  await expect(clickPopup(page)).toContainText('Graaff-Reinet');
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

  // MAP-06
  test('the map shows "Graaff-Reinet" at zoom 6', async ({ page }) => {
    await hideSeededPins(page);
    await openMapAt(page, '1800-01-01');
    await page.getByRole('button', { name: 'Layers and filters' }).click();

    const dialog = page.getByRole('dialog', { name: 'Layers and filters' });

    await dialog
      .getByRole('checkbox', { exact: true, name: 'Districts' })
      .check();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await centreOn(page, GRAAFF_REINET, 6);
    await settled(page);
    await expect
      .poll(() => namesIn(page, 'district-labels'))
      .toContain('Graaff-Reinet');
  });
});

/** The redraw times of 20 steps from `start`, with the row on. */
const redrawsFrom = async (page: Page, start: string) => {
  await openOnDayWithRow(page);
  await centreOn(page, GRAAFF_REINET, 7);

  const first = toDay(start);

  return redrawTimes(
    page,
    Array.from({ length: 20 }, (_, step) => first + step)
  );
};

// NFR-01: 20 steps across 1804-07-11 with the row on.
test(
  'each redraw across 1804-07-11 with the row on stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    const times = await redrawsFrom(page, '1804-07-01');

    expect(times.filter(time => time >= 2500)).toEqual([]);
  }
);

// NFR-01: 20 steps across 1994-04-27, when each district takes a new province.
test(
  'each redraw across 1994-04-27 with the row on stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    const times = await redrawsFrom(page, '1994-04-17');

    expect(times.filter(time => time >= 2500)).toEqual([]);
  }
);
