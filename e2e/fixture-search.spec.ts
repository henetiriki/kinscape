import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// A synthetic Person with one Pin: a birth on 1 March 1850 at a point in the Western Cape.
const MARIA = {
  born: '1850',
  bornReading: '1850',
  deceased: true,
  died: '1910',
  diedReading: '1910',
  givenNames: 'Maria',
  id: '01900000-0000-7000-9000-0000000000a1',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};
const BIRTH = {
  date1: '1850-03-01',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000a1',
  latitude: -33.9,
  longitude: 18.4,
  personId: MARIA.id,
  placeId: '01900000-0000-7000-a000-0000000000a1',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1850-03-01'), validTo: toDay('1850-03-02') },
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
const DETAILS = {
  address: 'Farm Example, district Example',
  chain: [],
  eventType: 'birth',
  givenNames: 'Maria',
  precision: 'farm',
  surname: 'Rossouw',
};

const zoomOf = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).kinscapeMap.getZoom());

/** The count of Pin symbols that the map draws now. */
const drawnPins = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: ['pins'] }
      ).length
  );

// Serves the Persons and the Pins. It returns the requests to the data routes after the first load.
const start = async (page: Page) => {
  const requests: string[] = [];

  await page.route('**/data/pins', route => route.fulfill({ json: [BIRTH] }));
  await page.route('**/data/people', route => route.fulfill({ json: [MARIA] }));
  await page.route('**/data/places', route => route.fulfill({ json: [PLACE] }));
  await page.route('**/data/parent-links', route =>
    route.fulfill({ json: [] })
  );
  await page.route(`**/data/pins/${BIRTH.id}`, route =>
    route.fulfill({ json: DETAILS })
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

const pickMaria = async (page: Page) => {
  const field = page.getByRole('combobox', {
    name: 'Search people and places',
  });

  await expect(field).toBeEnabled();
  await field.fill('Ross');
  await page.getByText('Rossouw, Maria').click();

  return field;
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

test.describe('the person search on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // EXP-04
  test('shows the search bar on the desktop map', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('search')).toBeVisible();
  });

  // EXP-04, NFR-01
  test('a pick centres the map at zoom 10, opens the popup and sends no request but the details', async ({
    page,
  }) => {
    const requests = await start(page);
    const field = await pickMaria(page);

    await expect(field).toHaveValue('Maria Rossouw');
    await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    await expect(
      page.getByText('Farm Example, district Example')
    ).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain(`/data/pins/${BIRTH.id}`);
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
