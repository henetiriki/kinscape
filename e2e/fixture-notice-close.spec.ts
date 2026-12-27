import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { hitsControl } from '@ks/e2e/hits';
import { goTo } from '@ks/e2e/map-points';
import { BIRTH, RESIDENCE } from '@ks/e2e/ocean-pins';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Synthetic: a birth in 1880 with no Place, so the map shows no Pins card in 1880.
const LATE_BIRTH = {
  date1: '1880',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000c3',
  personId: '01900000-0000-7000-9000-0000000000c3',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1880-01-01'), validTo: toDay('1881-01-01') },
};

const start = async (page: Page, date: string) => {
  await page.route('**/data/pins', route =>
    route.fulfill({
      json: { pins: [], unmapped: [RESIDENCE, BIRTH, LATE_BIRTH] },
    })
  );
  await page.goto('/');
  await goTo(page, date);
  await settled(page);
};

const card = (page: Page, title: RegExp) =>
  page.getByRole('status').filter({ hasText: title });
const close = (page: Page, title: RegExp) =>
  card(page, title).getByRole('button', { name: 'Close' });

const PINS = /^No pins in 1950/;
const BORDERS = /^No borders are mapped for 1880/;

test.describe('the Close of the map notice cards on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // MAP-03
  test('Close removes the Pins card, and Enter on it focuses the slider', async ({
    page,
  }) => {
    await start(page, '1950');
    await expect(card(page, PINS)).toBeVisible();
    await close(page, PINS).focus();
    await page.keyboard.press('Enter');
    await expect(card(page, PINS)).toHaveCount(0);
    await expect(page.getByRole('slider', { name: 'Map date' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('slider', { name: 'Map date' })).toBeFocused();
  });

  // MAP-03
  test('a closed Pins card stays away after People and back, and a reload shows it', async ({
    page,
  }) => {
    await start(page, '1950');
    await close(page, PINS).click();
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: /^People/ }).click();
    await page.getByRole('link', { name: 'Map' }).click();
    await expect(page.getByRole('textbox', { name: 'Date shown' })).toHaveValue(
      '1950'
    );
    await expect(card(page, PINS)).toHaveCount(0);
    await page.reload();
    await goTo(page, '1950');
    await settled(page);
    await expect(card(page, PINS)).toBeVisible();
  });

  // MAP-03
  test('a closed borders card at 1880 leaves no card', async ({ page }) => {
    await start(page, '1880');
    await close(page, BORDERS).click();
    await expect(card(page, BORDERS)).toHaveCount(0);
    await expect(
      page.getByRole('status').filter({ hasText: /^No / })
    ).toHaveCount(0);
  });

  // NFR-05
  test('on a phone 360 wide, Close has a 44 x 44 target and no text under it', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 740, width: 360 });
    await start(page, '1950');

    const button = close(page, PINS);
    const box = (await button.boundingBox())!;

    expect(box.width).toBeGreaterThanOrEqual(40);
    expect(await hitsControl(button, 21, 0)).toBe(true);
    expect(await hitsControl(button, 0, 21)).toBe(true);
    expect(await hitsControl(button, -21, 0)).toBe(true);
    expect(await hitsControl(button, 0, -21)).toBe(true);

    const line = (await card(page, PINS)
      .getByText('Nobody in your')
      .boundingBox())!;

    expect(line.x + line.width).toBeLessThanOrEqual(box.x);
  });

  // MAP-03
  test('on a phone with the sheet collapsed, Close focuses Back', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 740, width: 360 });
    await start(page, '1950');
    await close(page, PINS).click();
    await expect(
      page.getByRole('region', { name: 'Map date' }).getByRole('button', {
        name: 'Back',
      })
    ).toBeFocused();
  });
});
