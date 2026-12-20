import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Synthetic: a residence from 1840 to 1855 with no Place, and a birth in 1850 with no Place.
const RESIDENCE = {
  date1: '1840',
  date2: '1855',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-0000000000c1',
  personId: '01900000-0000-7000-9000-0000000000c1',
  qualifier: 'FROM',
  span: { validFrom: toDay('1840-01-01'), validTo: toDay('1856-01-01') },
};
const BIRTH = {
  date1: '1850',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000c2',
  personId: '01900000-0000-7000-9000-0000000000c2',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1850-01-01'), validTo: toDay('1851-01-01') },
};

const group = (page: Page, name: string) =>
  page.getByRole('button', { exact: true, name });

/** Loads the map with these Unmapped pins, and counts the requests for `/data/pins`. */
const start = async (page: Page, unmapped: unknown[]) => {
  const requests: string[] = [];

  page.on('request', request => {
    if (new URL(request.url()).pathname === '/data/pins') {
      requests.push(request.url());
    }
  });
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [], unmapped } })
  );
  await page.goto('/');
  await goTo(page, '1850');
  await settled(page);
  // The group sits west of the first view: centre the map on it.
  await page.evaluate(
    ([longitude, latitude]) =>
      (window as unknown as TestWindow).kinscapeMap.jumpTo({
        center: [longitude + 1, latitude],
        zoom: 7,
      }),
    OCEAN_POINT
  );

  return requests;
};

test.describe('the ocean group on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // PIN-10, EXP-01, EXP-03
  test('counts the Unmapped pins on the Map date, and goes when none shows', async ({
    page,
  }) => {
    await start(page, [RESIDENCE, BIRTH]);
    await expect(group(page, 'No known place · 2 Pins')).toBeVisible();
    await goTo(page, '1860');
    await expect(page.getByText(/^No known place · \d$/)).toHaveCount(0);
  });

  // MAP-04
  test('changes its count with the Map date, with no request for the Pins', async ({
    page,
  }) => {
    const requests = await start(page, [RESIDENCE, BIRTH]);

    await goTo(page, '1844');
    await expect(group(page, 'No known place · 1 Pin')).toBeVisible();
    await goTo(page, '1900');
    await expect(page.getByText(/^No known place · \d$/)).toHaveCount(0);
    expect(requests).toHaveLength(1);
  });

  // PIN-10
  test('stays at its point when the map zooms and pans', async ({ page }) => {
    await start(page, [RESIDENCE]);

    const marker = group(page, 'No known place · 1 Pin');
    const before = (await marker.boundingBox())!;

    await page.evaluate(
      ([longitude, latitude]) =>
        (window as unknown as TestWindow).kinscapeMap.jumpTo({
          center: [longitude + 0.3, latitude],
          zoom: 8,
        }),
      OCEAN_POINT
    );
    await expect
      .poll(async () => (await marker.boundingBox())!.x)
      .not.toBe(before.x);
    await expect(marker).toBeVisible();
  });

  // PIN-10
  test('is a button, and the "Pins" row hides it and counts it', async ({
    page,
  }) => {
    await start(page, [RESIDENCE]);
    await expect(
      page.getByRole('button', { name: /No known place/ })
    ).toHaveCount(1);
    await expect(
      page.getByText('1 of 1 shown on this date', { exact: true })
    ).toBeVisible();
    await expect(group(page, 'No known place · 1 Pin')).toBeVisible();
    await page.getByRole('checkbox', { exact: true, name: 'Pins' }).uncheck();
    await expect(group(page, 'No known place · 1 Pin')).toHaveCount(0);
  });

  // PIN-10
  test('shows no notice with only the group, and "Jump to" goes to a day with the group', async ({
    page,
  }) => {
    await start(page, [RESIDENCE]);
    await expect(page.getByText('No pins in 1850')).toHaveCount(0);
    await goTo(page, '1950');
    await expect(page.getByText('No pins in 1950')).toBeVisible();
    await page.getByRole('button', { name: 'Jump to 1855' }).click();
    await expect(group(page, 'No known place · 1 Pin')).toBeVisible();
  });

  // PIN-10
  test('lists "No known place" in the legend on any Map date', async ({
    page,
  }) => {
    await start(page, []);
    await expect(
      page.getByText('No known place', { exact: true })
    ).toBeVisible();
    await goTo(page, '1950');
    await expect(
      page.getByText('No known place', { exact: true })
    ).toBeVisible();
  });

  // NFR-05
  test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

    test('shows the group with its count after a pan to its point', async ({
      page,
    }) => {
      await start(page, [RESIDENCE, BIRTH]);
      await expect(group(page, 'No known place · 2 Pins')).toBeVisible();
    });
  });
});
