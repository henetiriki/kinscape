import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { goTo } from '@ks/e2e/map-points';
import { BIRTH, RESIDENCE, startOcean } from '@ks/e2e/ocean-pins';
import { PHONE } from '@ks/e2e/phone';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

const group = (page: Page) =>
  page.getByRole('button', { name: /^No known place · \d+ Pins?$/ });
const close = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Close' });
const give = (page: Page) =>
  page.getByRole('button', { name: /^Give a place/ });

/** The list is gone and the group has the focus. */
const expectClosed = async (page: Page) => {
  await expect(give(page)).toHaveCount(0);
  await expect(group(page)).toBeFocused();
};

test.describe('the ocean list on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });
  // CI draws WebGL in software with three workers, so the map loads slowly.
  test.slow();

  // PIN-10
  test('a press on the group opens the list, with no request for the Pins', async ({
    page,
  }) => {
    const requests = await startOcean(page, [RESIDENCE, BIRTH]);

    await group(page).click();
    await expect(give(page)).toHaveCount(2);
    expect(requests).toHaveLength(1);
  });

  // PIN-10
  test('Close and Esc close the list and return the focus to the group', async ({
    page,
  }) => {
    await startOcean(page, [RESIDENCE, BIRTH]);
    await group(page).click();
    await close(page).click();
    await expectClosed(page);
    await group(page).click();
    // Esc acts in the list, so the list must have the focus first.
    await expect(close(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expectClosed(page);
  });

  // PIN-10
  test('"Give a place" opens the Pin form, and the list stays with no links', async ({
    page,
  }) => {
    await startOcean(page, [RESIDENCE, BIRTH]);
    await group(page).click();
    await give(page).first().click();
    await expect(page.getByRole('form', { name: 'Edit a pin' })).toBeVisible();
    await expect(give(page)).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  // PIN-10
  test('the list follows the Map date', async ({ page }) => {
    await startOcean(page, [RESIDENCE, BIRTH]);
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
      await startOcean(page, [RESIDENCE, BIRTH]);
      await group(page).click();
      await expect(give(page)).toHaveCount(2);

      const pill = (await group(page).boundingBox())!;
      const box = (await page.getByRole('dialog').boundingBox())!;

      expect(box.x).toBeGreaterThan(pill.x + pill.width);
    });

    test('a tall list moves up before its rows scroll', async ({ page }) => {
      const second = { ...BIRTH, id: '01900000-0000-7000-b000-0000000000c3' };

      await startOcean(page, [RESIDENCE, BIRTH, second]);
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
    test.use(PHONE);

    test('a tap on the group shows the list in a sheet', async ({ page }) => {
      await startOcean(page, [RESIDENCE, BIRTH]);
      await group(page).tap();
      await expect(page.getByText(/^Look-up only on a phone/)).toBeVisible();
      await expect(give(page)).toHaveCount(0);
    });
  });

  // PIN-10
  test.describe('on a tablet', () => {
    test.use({ viewport: { height: 1180, width: 820 } });

    test('the list stays inside the window', async ({ page }) => {
      await startOcean(page, [RESIDENCE, BIRTH]);
      await group(page).click();
      await expect(give(page).first()).toBeInViewport();
    });
  });
});
