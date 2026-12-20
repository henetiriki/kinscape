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

// Synthetic: a residence and a birth with no Place.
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

const group = (page: Page) =>
  page.getByRole('button', { name: /^No known place · \d+ Pins?$/ });
const give = (page: Page) =>
  page.getByRole('button', { name: /^Give a place/ });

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

test.describe('the ocean list on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // PIN-10
  test('a press on the group opens the list, with no request for the Pins', async ({
    page,
  }) => {
    const requests = await start(page, [RESIDENCE, BIRTH]);

    await group(page).click();
    await expect(give(page)).toHaveCount(2);
    expect(requests).toHaveLength(1);
  });

  // PIN-10
  test('Close and Esc close the list and return the focus to the group', async ({
    page,
  }) => {
    await start(page, [RESIDENCE, BIRTH]);
    await group(page).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(give(page)).toHaveCount(0);
    await expect(group(page)).toBeFocused();
    await group(page).click();
    // Esc acts in the list, so the list must have the focus first.
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(give(page)).toHaveCount(0);
    await expect(group(page)).toBeFocused();
  });

  // PIN-10
  test('"Give a place" opens the Pin form, and the list stays with no links', async ({
    page,
  }) => {
    await start(page, [RESIDENCE, BIRTH]);
    await group(page).click();
    await give(page).first().click();
    await expect(page.getByRole('form', { name: 'Edit a pin' })).toBeVisible();
    await expect(give(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  // PIN-10
  test('the list follows the Map date', async ({ page }) => {
    await start(page, [RESIDENCE, BIRTH]);
    await group(page).click();
    await expect(give(page)).toHaveCount(2);
    await goTo(page, '1844');
    await expect(give(page)).toHaveCount(1);
  });

  // PIN-10
  test.describe('on a desktop', () => {
    test.use({ viewport: { height: 900, width: 1440 } });

    test('the list starts right of the group and covers none of it', async ({
      page,
    }) => {
      await start(page, [RESIDENCE, BIRTH]);
      await group(page).click();
      await expect(give(page)).toHaveCount(2);

      const pill = (await group(page).boundingBox())!;
      const box = (await page.getByRole('dialog').boundingBox())!;

      expect(box.x).toBeGreaterThan(pill.x + pill.width);
    });

    test('a tall list moves up before its rows scroll', async ({ page }) => {
      const second = { ...BIRTH, id: '01900000-0000-7000-b000-0000000000c3' };

      await start(page, [RESIDENCE, BIRTH, second]);
      await group(page).click();
      await expect(give(page)).toHaveCount(3);

      const list = page.getByRole('dialog');
      const point = (await group(page).boundingBox())!;
      const box = (await list.boundingBox())!;

      // The popup puts its point 92px down its edge. A higher top means that the list moved up.
      expect(box.y).toBeLessThan(point.y + point.height / 2 - 93);
      expect(
        await list
          .getByRole('list')
          .evaluate(rows => rows.scrollHeight - rows.clientHeight)
      ).toBe(0);
    });
  });

  // NFR-05
  test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

    test('a tap on the group shows the list in a sheet', async ({ page }) => {
      await start(page, [RESIDENCE, BIRTH]);
      await group(page).tap();
      await expect(page.getByText(/^Look-up only on a phone/)).toBeVisible();
      await expect(give(page)).toHaveCount(0);
    });
  });

  // PIN-10
  test.describe('on a tablet', () => {
    test.use({ viewport: { height: 1180, width: 820 } });

    test('the list stays inside the window', async ({ page }) => {
      await start(page, [RESIDENCE, BIRTH]);
      await group(page).click();
      await expect(give(page).first()).toBeInViewport();
    });
  });
});
