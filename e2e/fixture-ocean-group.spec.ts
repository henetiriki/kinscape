import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo } from '@ks/e2e/map-points';
import { BIRTH, RESIDENCE, startOcean } from '@ks/e2e/ocean-pins';
import { PHONE } from '@ks/e2e/phone';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

const group = (page: Page, name: string) =>
  page.getByRole('button', { exact: true, name });

test.describe('the ocean group on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });
  // CI draws WebGL in software with three workers, so the map loads slowly.
  test.slow();

  // PIN-10, EXP-01, EXP-03
  test('counts the Unmapped pins on the Map date, and goes when none shows', async ({
    page,
  }) => {
    await startOcean(page, [RESIDENCE, BIRTH]);
    await expect(group(page, 'No known place · 2 Pins')).toBeVisible();
    await goTo(page, '1860');
    await expect(page.getByText(/^No known place · \d$/)).toHaveCount(0);
  });

  // MAP-04
  test('changes its count with the Map date, with no request for the Pins', async ({
    page,
  }) => {
    const requests = await startOcean(page, [RESIDENCE, BIRTH]);

    await goTo(page, '1844');
    await expect(group(page, 'No known place · 1 Pin')).toBeVisible();
    await goTo(page, '1900');
    await expect(page.getByText(/^No known place · \d$/)).toHaveCount(0);
    expect(requests).toHaveLength(1);
  });

  // PIN-10
  test('stays at its point when the map zooms and pans', async ({ page }) => {
    await startOcean(page, [RESIDENCE]);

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
    await startOcean(page, [RESIDENCE]);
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
    await startOcean(page, [RESIDENCE]);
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
    await startOcean(page, []);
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
    test.use(PHONE);

    test('shows the group with its count after a pan to its point', async ({
      page,
    }) => {
      await startOcean(page, [RESIDENCE, BIRTH]);
      await expect(group(page, 'No known place · 2 Pins')).toBeVisible();
    });
  });
});
