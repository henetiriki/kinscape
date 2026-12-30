import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { drawnPins, goTo } from '@ks/e2e/map-points';
import {
  BIRTH,
  expectOceanGroup,
  MARIA,
  pickMaria,
  RESEARCHER_STATE,
  routeMaria,
  zoomOf,
} from '@ks/e2e/maria-pin';
import { PHONE_VIEW } from '@ks/e2e/phone';
import { settled } from '@ks/e2e/settled';
import { cutChildren, wideNow } from '@ks/e2e/sideways';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

// A synthetic Person with only an Unmapped pin (PIN-10): a residence from 1840 to 1855.
const ANNA = {
  born: '1800',
  bornReading: '1800',
  deceased: true,
  died: '1870',
  diedReading: '1870',
  givenNames: 'Anna',
  id: '01900000-0000-7000-9000-0000000000a2',
  maidenName: '',
  surname: 'Botha',
  variants: [],
};
const ANNA_PIN = {
  date1: '1840',
  date2: '1855',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-0000000000a2',
  personId: ANNA.id,
  qualifier: 'FROM',
  span: { validFrom: toDay('1840-01-01'), validTo: toDay('1856-01-01') },
};
// A synthetic named Place: the Place of the birth Pin.
const PLACE = {
  id: BIRTH.placeId,
  latitude: BIRTH.latitude,
  longitude: BIRTH.longitude,
  names: [{ name: 'Rietfontein' }],
  precision: 'farm',
  version: 1,
};
// A synthetic Farm at Pretoria, where two claims hold the land from 1900-09-01 to 1902-05-30.
const PRETORIA_FARM = {
  id: '01900000-0000-7000-a000-0000000000c9',
  latitude: -25.7479,
  longitude: 28.2293,
  names: [{ name: 'Rossfontein' }],
  precision: 'farm',
  version: 1,
};
const CLAIMS_LINE = 'South African Republic / Transvaal Colony';
const DETAILS = {
  address: 'Farm Example, district Example',
  chain: [],
  eventType: 'birth',
  givenNames: 'Maria',
  placeNames: PLACE.names,
  placeVersion: PLACE.version,
  precision: 'farm',
  surname: 'Rossouw',
};

// Serves the Persons and the Pins. It returns the requests to the data routes after the first load.
const start = async (page: Page, places: unknown[] = [PLACE]) => {
  const requests: string[] = [];

  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [BIRTH], unmapped: [ANNA_PIN] } })
  );
  await page.route('**/data/people', route =>
    route.fulfill({ json: [MARIA, ANNA] })
  );
  await page.route('**/data/places', route => route.fulfill({ json: places }));
  await routeMaria(page, DETAILS, { placeName: '' });
  await page.route(`**/data/people/${ANNA.id}/pins`, route =>
    route.fulfill({ json: { person: ANNA, pins: [], unmapped: [ANNA_PIN] } })
  );
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await expect(
    page.getByRole('combobox', { name: 'Search people and places' })
  ).toBeEnabled();
  await settled(page);
  page.on('request', request => {
    if (request.url().includes('/data/')) requests.push(request.url());
  });

  return requests;
};

const pickPlace = async (page: Page) => {
  const field = page.getByRole('combobox', {
    name: 'Search people and places',
  });

  await expect(field).toBeEnabled();
  await field.fill('Riet');
  await page.getByText('Rietfontein', { exact: true }).click();

  return field;
};

// The search row of the Pretoria farm on 1 June 1901 on a phone `width` px wide, with the size.
const farmRowAt = async (page: Page, width: number) => {
  const size = { height: 640, width };

  await page.setViewportSize(size);
  await start(page, [PRETORIA_FARM]);
  await goTo(page, '1901-06-01');
  await page
    .getByRole('combobox', { name: 'Search people and places' })
    .fill('Ross');

  return { row: page.getByRole('option', { name: /Rossfontein/ }), size };
};

test.describe('the person search on the researcher Tree', () => {
  test.use({ storageState: RESEARCHER_STATE });

  // EXP-04
  test('shows the search bar on the desktop map', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('search')).toBeVisible();
  });

  // PIN-10, EXP-04
  test('a pick of a Person with only Unmapped pins opens the panel and centres the map on the ocean group at zoom 6', async ({
    page,
  }) => {
    await start(page);

    const field = page.getByRole('combobox', {
      name: 'Search people and places',
    });

    await field.fill('Bot');
    await page.getByText('Botha, Anna').click();
    await expect(
      page.getByRole('complementary', { name: 'Person panel' })
    ).toBeVisible();
    await expectOceanGroup(page);
  });

  // EXP-04, EXP-05, NFR-01
  test('a pick centres the map at zoom 10, opens the popup and the panel, and sends no request but the details and the Pins of the Person', async ({
    page,
  }) => {
    const requests = await start(page);
    const field = await pickMaria(page);

    await expect(field).toHaveValue('Maria Rossouw');
    await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    await expect(
      page.getByText('Farm Example, district Example')
    ).toBeVisible();
    await expect(
      page.getByRole('complementary', { name: 'Person panel' })
    ).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests.some(url => url.includes(`/data/pins/${BIRTH.id}`))).toBe(
      true
    );
    expect(
      requests.some(url => url.includes(`/data/people/${MARIA.id}/pins`))
    ).toBe(true);
  });

  // EXP-04
  test('a Place pick centres the map, offers "Jump to", and the jump closes the message', async ({
    page,
  }) => {
    await start(page);

    const field = await pickPlace(page);
    // The "No pins in {year}" notice also has the role `status`, and a "Jump to" button.
    const message = page
      .getByRole('status')
      .filter({ hasText: 'No pins at Rietfontein' });

    await expect(field).toHaveValue('Rietfontein');
    await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    await expect(message).toContainText(
      `No pins at Rietfontein in ${new Date().getFullYear()}.`
    );

    await message.getByRole('button', { name: 'Jump to 1855' }).click();
    await expect(message).toBeHidden();
    await expect(field).toHaveValue('Rietfontein');
    // The jump lands on a day when the Pin of the Place shows.
    await expect.poll(() => drawnPins(page)).toBe(1);
  });

  // BND-04, EXP-04
  test('the row of a Place in a contested area names both claims on the Map date', async ({
    page,
  }) => {
    await start(page, [PRETORIA_FARM]);
    await goTo(page, '1901-06-01');
    await page
      .getByRole('combobox', { name: 'Search people and places' })
      .fill('Ross');
    await expect(
      page.getByRole('option', { name: /Rossfontein/ })
    ).toContainText(CLAIMS_LINE);
  });

  test.describe('on a phone', () => {
    test.use(PHONE_VIEW);

    const pill = (page: Page) =>
      page.getByRole('combobox', { name: 'Search people and places' });
    const grabber = (page: Page) =>
      page.getByRole('button', { name: /(Expand|Fold) the sheet/ });

    // EXP-04, NFR-05
    test('lists a Person, and a Place under "Places"', async ({ page }) => {
      await start(page);
      await pill(page).fill('Ross');
      await expect(
        page.getByRole('option', { name: /Rossouw, Maria/ })
      ).toBeVisible();
      await pill(page).fill('Riet');
      await expect(page.getByRole('listbox').getByText('Places')).toBeVisible();
      await expect(
        page.getByRole('option', { name: /Rietfontein/ })
      ).toBeVisible();
    });

    // BND-04, NFR-05: the line wraps, so no text is cut and nothing scrolls sideways at 320px.
    test('the row of a Place in a contested area shows both names at 320px, with no sideways scroll', async ({
      page,
    }) => {
      const { row, size } = await farmRowAt(page, 320);

      await expect(row).toContainText(CLAIMS_LINE);
      expect(await cutChildren(row)).toBe(0);
      expect(await wideNow(page, size)).toEqual([]);
    });

    // MAP-07, NFR-05: a routed file adds a district around the farm, so the line reads the district, then both claims.
    test('the place line of a district in a contested area wraps at 392px, with no sideways scroll', async ({
      page,
    }) => {
      const { latitude, longitude } = PRETORIA_FARM;
      const ring = [
        [longitude - 0.01, latitude - 0.01],
        [longitude + 0.01, latitude - 0.01],
        [longitude + 0.01, latitude + 0.01],
        [longitude - 0.01, latitude + 0.01],
        [longitude - 0.01, latitude - 0.01],
      ];
      const validFrom = toDay('1800-01-01');

      await page.route('**/map/polities.geojson*', async route => {
        const response = await route.fetch();
        const file = (await response.json()) as {
          features: unknown[];
          names: unknown[];
          types: unknown[];
        };

        file.features.push({
          geometry: { coordinates: [[ring]], type: 'MultiPolygon' },
          properties: {
            contested: false,
            kind: 'district',
            polity: 'e2e-district',
            validFrom,
            validTo: null,
          },
          type: 'Feature',
        });
        file.names.push({
          name: 'Zeerust Example District',
          polity: 'e2e-district',
          validFrom,
          validTo: null,
        });
        file.types.push({
          polity: 'e2e-district',
          type: 'district',
          validFrom,
          validTo: null,
        });
        await route.fulfill({ json: file, response });
      });
      const { row, size } = await farmRowAt(page, 392);

      await expect(row).toContainText(
        `Zeerust Example District, ${CLAIMS_LINE}`
      );
      expect(await cutChildren(row)).toBe(0);
      expect(await wideNow(page, size)).toEqual([]);
    });

    // EXP-04, D3
    test('a Person pick opens the Person sheet, closes the keyboard, and the next tap selects the name', async ({
      page,
    }) => {
      await start(page);
      await pickMaria(page);
      await expect(pill(page)).toHaveValue('Maria Rossouw');
      await expect(
        page.getByRole('dialog', { name: 'Maria Rossouw' })
      ).toBeVisible();
      await expect(
        page.getByRole('status').filter({ hasText: /^Your filters hide/ })
      ).toHaveCount(0);
      await page
        .getByRole('dialog', { name: 'Maria Rossouw' })
        .getByRole('button', { name: 'Close' })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(pill(page)).not.toBeFocused();
      await pill(page).click();
      await expect
        .poll(() =>
          pill(page).evaluate(
            (input: HTMLInputElement) =>
              input.selectionEnd! - input.selectionStart!
          )
        )
        .toBe('Maria Rossouw'.length);
    });

    // EXP-04
    test('a Place pick shows the toast with "Jump to"', async ({ page }) => {
      await start(page);
      await pickPlace(page);
      await expect(
        page
          .getByRole('status')
          .filter({
            hasText: `No pins at Rietfontein in ${new Date().getFullYear()}.`,
          })
          .getByRole('button', { name: 'Jump to 1855' })
      ).toBeVisible();
    });

    // D2, D5
    test('the list shows over an open sheet, and a message folds the sheet', async ({
      page,
    }) => {
      await start(page);
      await grabber(page).click();
      await expect(grabber(page)).toHaveAttribute('aria-expanded', 'true');
      await pill(page).fill('Riet');

      const option = page.getByRole('option', { name: /Rietfontein/ });
      const box = (await option.boundingBox())!;

      // The list is the top element at its own centre, so the sheet does not cover it.
      expect(
        await page.evaluate(
          ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('[role="listbox"]') !==
            null,
          { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        )
      ).toBe(true);
      await option.click();
      await expect(grabber(page)).toHaveAttribute('aria-expanded', 'false');
    });

    // D6
    test('a Person row puts its dates at the right padding, and the name has the rest', async ({
      page,
    }) => {
      await start(page);
      await pill(page).fill('Ross');

      const row = (await page
        .getByRole('option', { name: /Rossouw, Maria/ })
        .boundingBox())!;
      const dates = (await page.getByText('1850 – 1910').boundingBox())!;
      const name = (await page.getByText('Rossouw, Maria').boundingBox())!;

      expect(row.x + row.width - (dates.x + dates.width)).toBeLessThan(32);
      expect(name.width).toBeGreaterThan(120);
    });

    test.describe('with a short viewport', () => {
      test.use({ viewport: { height: 400, width: 392 } });

      // D4
      test('the list ends at the bottom of the viewport, and its last row scrolls into view', async ({
        page,
      }) => {
        await start(page);
        await pill(page).fill('R');

        const list = page.getByRole('listbox').locator('..');
        const last = page.getByRole('option').last();

        await last.scrollIntoViewIfNeeded();

        const listBox = (await list.boundingBox())!;
        const lastBox = (await last.boundingBox())!;

        expect(listBox.y + listBox.height).toBeLessThanOrEqual(400);
        expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(400);
      });
    });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    // EXP-04
    test('a Place pick moves the map at once', async ({ page }) => {
      await start(page);
      await pickPlace(page);
      await expect
        .poll(() => zoomOf(page), { timeout: 500 })
        .toBeCloseTo(10, 1);
    });

    // EXP-04
    test('a pick moves the map at once', async ({ page }) => {
      await start(page);
      await pickMaria(page);
      await expect(
        page.getByText('Farm Example, district Example')
      ).toBeVisible();
      expect(await zoomOf(page)).toBeCloseTo(10, 1);
    });
  });
});
