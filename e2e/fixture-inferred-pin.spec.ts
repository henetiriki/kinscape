import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, pickPin, pinPoint } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Synthetic: a birth about 1850 that gives its Place to a residence of 1901, at Johannesburg.
const AT = { latitude: -26.2, longitude: 28.05 };
const GIVER = {
  ...AT,
  date1: '1850',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000b1',
  personId: '01900000-0000-7000-9000-0000000000b1',
  placeId: '01900000-0000-7000-a000-0000000000b1',
  qualifier: 'ABT',
  span: { validFrom: toDay('1849-01-01'), validTo: toDay('1851-01-01') },
};
const INFERRED = {
  ...GIVER,
  date1: '1901',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-0000000000b2',
  inferredFrom: GIVER.id,
  qualifier: 'EXACT',
  span: { validFrom: toDay('1901-01-01'), validTo: toDay('1902-01-01') },
};
const DETAILS = {
  address: 'Farm Example, district Example',
  chain: [],
  eventType: 'residence',
  givenNames: 'Maria',
  placeNames: [],
  placeVersion: 1,
  precision: 'farm',
  surname: 'Rossouw',
};

/** The ids of the features that a map layer draws now. */
const drawn = (page: Page, layer: string) =>
  page.evaluate(
    id =>
      (window as unknown as TestWindow).kinscapeMap
        .queryRenderedFeatures(undefined, { layers: [id] })
        .map(feature => feature.properties.id),
    layer
  );

const start = async (page: Page) => {
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [GIVER, INFERRED], unmapped: [] } })
  );
  await page.route(`**/data/pins/${INFERRED.id}`, route =>
    route.fulfill({ json: DETAILS })
  );
  await page.goto('/');
  await goTo(page, '1901');
  await settled(page);
};

const openPopup = async (page: Page) => {
  // The jump puts the Pin right of the map centre, clear of the panel and the search bar.
  await page.evaluate(
    ({ latitude, longitude }) =>
      (window as unknown as TestWindow).kinscapeMap.jumpTo({
        center: [longitude - 1, latitude],
        zoom: 7,
      }),
    AT
  );

  const { x, y } = await pinPoint(page, INFERRED.id);

  await page.mouse.click(x, y);

  return page.getByRole('dialog', { name: 'Pin details' });
};

test.describe('a Pin with an inferred Place on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // PIN-10
  test('draws the dashed ring on the Pin, and none on a Pin of its own', async ({
    page,
  }) => {
    await start(page);
    await expect
      .poll(() => drawn(page, 'pins-inferred'))
      .toEqual([INFERRED.id]);
  });

  // PIN-10
  test('draws no ring outside the dates of the Pin', async ({ page }) => {
    await start(page);
    await goTo(page, '1950');
    await expect.poll(() => drawn(page, 'pins-inferred')).toEqual([]);
  });

  // PIN-05
  test('reads where the Place comes from, with no chain, add or edit, and "Give a place" opens the edit form', async ({
    page,
  }) => {
    await start(page);

    const popup = await openPopup(page);

    await expect(
      popup.getByText('Place inferred from Birth, about 1850')
    ).toBeVisible();
    await expect(
      popup.getByRole('button', { name: 'Add a pin here' })
    ).toHaveCount(0);
    await expect(popup.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await popup
      .getByRole('button', { name: 'Give a place, Residence, in 1901' })
      .click();
    await expect(popup).toBeHidden();
    await expect(page.getByRole('form')).toBeVisible();
  });

  // NFR-05
  test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

    test('shows the line as plain text, with no "Give a place"', async ({
      page,
    }) => {
      await start(page);

      const { x, y } = await pickPin(page);

      await page.touchscreen.tap(x, y);
      await expect(
        page.getByText('Place inferred from Birth, about 1850')
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: /Give a place/ })
      ).toHaveCount(0);
    });
  });

  // PIN-10
  test('lists "Inferred place" in the legend on any Map date', async ({
    page,
  }) => {
    await start(page);
    await expect(page.getByText('Inferred place')).toBeVisible();
    await expect(page.getByText('No known place')).toBeVisible();
    await goTo(page, '1950');
    await expect(page.getByText('Inferred place')).toBeVisible();
    await expect(page.getByText('No known place')).toBeVisible();
  });
});
