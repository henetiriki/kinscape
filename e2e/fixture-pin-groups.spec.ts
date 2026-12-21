import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, stubTree } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Pins that overlap show as one marker with a count, and a press zooms in (EXP-08).
// The tests set the zoom to ZOOM, where 1° of longitude is 91px: a pair of Pins on one latitude is
// `px` px apart when their longitudes differ by `px / PX_PER_DEGREE`.
const ZOOM = 6;
const PX_PER_DEGREE = (512 * 2 ** ZOOM) / 360;
const CENTRE = [25.2, -30] as [number, number];

// A synthetic Person. Each Pin is a Point event: 1797 shows from 1792 to 1802.
const PERSON = {
  born: '1750',
  bornReading: '1750',
  deceased: true,
  died: '1830',
  diedReading: '1830',
  givenNames: 'Jan',
  id: '01900000-0000-7000-9000-0000000000a1',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};

const pinOf = (
  index: number,
  where: { latitude: number; longitude: number },
  date1 = '1797',
  eventType = 'residence'
) => ({
  date1,
  eventType,
  id: `01900000-0000-7000-b000-00000000020${index}`,
  personId: PERSON.id,
  placeId: `01900000-0000-7000-a000-00000000020${index}`,
  qualifier: 'EXACT',
  span: { validFrom: 53_000, validTo: null },
  ...where,
});

// A second synthetic Person, for the surname filter.
const BOTHA = {
  ...PERSON,
  givenNames: 'Anna',
  id: '01900000-0000-7000-9000-0000000000a2',
  surname: 'Botha',
};

/** A Pin `px` px east of the centre of the map at ZOOM. */
const east = (index: number, px: number, date1?: string, eventType?: string) =>
  pinOf(
    index,
    { latitude: CENTRE[1], longitude: CENTRE[0] + px / PX_PER_DEGREE },
    date1,
    eventType
  );

const start = async (page: Page, pins: unknown[], date = '1800') => {
  await stubTree(page, { people: [PERSON, BOTHA], pins }, date);
  await atZoom(page, ZOOM);
};

/** Jumps to `zoom` over the Pins and waits for the groups to follow. */
const atZoom = async (page: Page, zoom: number) => {
  await page.evaluate(
    ([level, centre]) => {
      (window as unknown as TestWindow).kinscapeMap.jumpTo({
        center: centre,
        zoom: level,
      });
    },
    [zoom, CENTRE] as const
  );
  await settled(page);
};

const zoomOf = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).kinscapeMap.getZoom());

const drawnPins = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: ['pins'] }
      ).length
  );

const markers = (page: Page) => page.getByRole('button', { name: /^\d+ Pins/ });

test.describe('Pins that overlap', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // EXP-08
  test('show as one marker at 39px and as two Pins at 40px', async ({
    page,
  }) => {
    await start(page, [east(0, 0), east(1, 39)]);
    await expect(
      page.getByRole('button', { name: '2 Pins, zoom in' })
    ).toHaveCount(1);
    await expect.poll(() => drawnPins(page)).toBe(0);

    await page.unrouteAll();
    await start(page, [east(0, 0), east(1, 40)]);
    await expect(markers(page)).toHaveCount(0);
    await expect.poll(() => drawnPins(page)).toBe(2);
  });

  // EXP-08
  test('zoom in on a press until both Pins show', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 30)]);
    await page.getByRole('button', { name: '2 Pins, zoom in' }).click();
    await expect.poll(() => drawnPins(page)).toBe(2);
    await expect(markers(page)).toHaveCount(0);
    expect(await zoomOf(page)).toBeGreaterThan(ZOOM);
  });

  // EXP-08
  test('go to the new zoom with no animation under reduced motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await start(page, [east(0, 0), east(1, 30)]);
    await page.getByRole('button', { name: '2 Pins, zoom in' }).click();
    // Two frames after the press, an animated move is half way; a move with no animation is done.
    await page.evaluate(
      () =>
        new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        })
    );

    const early = await zoomOf(page);

    await settled(page);
    expect(early).toBeGreaterThan(ZOOM);
    expect(early).toBeCloseTo(await zoomOf(page), 5);
  });

  // EXP-08
  test('stop where one Pin and a marker of 2 show', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 4), east(2, 35)]);
    await page.getByRole('button', { name: '3 Pins, zoom in' }).click();
    await expect(
      page.getByRole('button', { name: '2 Pins, zoom in' })
    ).toHaveCount(1);
    await expect.poll(() => drawnPins(page)).toBe(1);
  });

  // EXP-08
  test('fan out only at the closest zoom, after one press to reach it', async ({
    page,
  }) => {
    await start(page, [east(0, 0), east(1, 0.001)]);
    await page.getByRole('button', { name: '2 Pins, zoom in' }).click();
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(9.99);
    await page.getByRole('button', { name: '2 Pins' }).click();
    await expect(page.getByRole('button', { name: /^Residence/ })).toHaveCount(
      2
    );
  });

  // PIN-06, EXP-08
  test('fan out Pins of one Place on hover with no zoom', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 0), east(2, 0)]);

    const marker = page.getByRole('button', { name: '3 Pins' });

    await expect(marker).toHaveCount(1);
    await marker.hover();
    await expect(page.getByRole('button', { name: /^Residence/ })).toHaveCount(
      3
    );
    expect(await zoomOf(page)).toBeCloseTo(ZOOM, 5);
  });

  // EXP-08
  test('fan out no Pin on hover of a group that zooms in', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 20), east(2, 30)]);
    await page.getByRole('button', { name: '3 Pins, zoom in' }).hover();
    await expect(page.getByRole('button', { name: /^Residence/ })).toHaveCount(
      0
    );
  });

  // MAP-04
  test('count the Pins that the Map date shows', async ({ page }) => {
    // Births show for 5 years either side of their date: 1797 to 1802, and 1800 to 1805.
    await start(page, [
      east(0, 0, '1797', 'birth'),
      east(1, 20, '1800', 'birth'),
      east(2, 30, '1800', 'birth'),
    ]);
    await expect(
      page.getByRole('button', { name: '3 Pins, zoom in' })
    ).toHaveCount(1);
    await goTo(page, '1803');
    await expect(
      page.getByRole('button', { name: '2 Pins, zoom in' })
    ).toHaveCount(1);
    await goTo(page, '1806');
    await expect(markers(page)).toHaveCount(0);
  });

  // EXP-03, EXP-08
  test('count the Pins that a surname filter keeps', async ({ page }) => {
    await start(page, [
      east(0, 0),
      east(1, 20),
      { ...east(2, 30), personId: BOTHA.id },
    ]);
    await expect(
      page.getByRole('button', { name: '3 Pins, zoom in' })
    ).toHaveCount(1);
    await page.getByRole('tab', { name: /^Filters/ }).click();
    await page.getByLabel('Surname').fill('Rossouw');
    await page.getByLabel('Surname').press('Enter');
    await expect(
      page.getByRole('button', { name: '2 Pins, zoom in' })
    ).toHaveCount(1);
    await page.getByRole('button', { name: 'Remove Rossouw' }).click();
    await page.getByLabel('Surname').fill('Botha');
    await page.getByLabel('Surname').press('Enter');
    await expect(markers(page)).toHaveCount(0);
    await expect.poll(() => drawnPins(page)).toBe(1);
  });

  // EXP-08
  test('zoom in on Enter and put the focus on the map', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 30)]);
    await page.getByRole('button', { name: '2 Pins, zoom in' }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(ZOOM);
    await expect(page.locator('canvas.maplibregl-canvas')).toBeFocused();
  });

  // EXP-08, PIN-02
  test('keep the selection ring and the popup when the open Pin goes into a group', async ({
    page,
  }) => {
    await start(page, [east(0, 0), east(1, 39)]);
    await atZoom(page, ZOOM + 1);
    await expect(markers(page)).toHaveCount(0);

    const point = await page.evaluate(() => {
      const { kinscapeMap: map } = window as unknown as TestWindow;
      const { left, top } = map.getContainer().getBoundingClientRect();
      const [feature] = map.queryRenderedFeatures(undefined, {
        layers: ['pins'],
      });
      const { x, y } = map.project(feature.geometry.coordinates);

      return { x: left + x, y: top + y };
    });

    await page.mouse.click(point.x, point.y);
    await expect(
      page.getByRole('dialog', { name: 'Pin details' })
    ).toBeVisible();
    await atZoom(page, ZOOM);
    await expect(page.getByTestId('ring')).toHaveCount(1);
    await expect(
      page.getByRole('dialog', { name: 'Pin details' })
    ).toBeVisible();
  });
});

test.describe('Pins that overlap on a phone', () => {
  test.use({
    hasTouch: true,
    storageState: fixtureStateFor(researcher.email),
    viewport: { height: 844, width: 392 },
  });

  // NFR-05
  test('zoom in on a tap', async ({ page }) => {
    await start(page, [east(0, 0), east(1, 30)]);
    await page.getByRole('button', { name: '2 Pins, zoom in' }).tap();
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(ZOOM);
  });
});
