import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import {
  centreOn,
  clickPopup,
  clickToOpen,
  emptyPoint,
  hideSeededPins,
  openMapAt,
} from '@ks/e2e/map-points';
import { PHONE } from '@ks/e2e/phone';

// BND-04, MAP-07: a click or a tap in a contested area shows both claims, each with the mark.

const PRETORIA = [28.2293, -25.7479] as [number, number];
const BARBERTON = [31.0517, -25.7886] as [number, number];
const BLOEMFONTEIN = [26.2, -29.12] as [number, number];

const REPUBLIC = /South African Republic\s*Republic · contested claim/;
const COLONY = /Transvaal Colony\s*Colony · contested claim/;

/** Opens the map on 1901-06-01 and centres it on `centre`. Gives the page point of the centre. */
const openAt = async (page: Page, centre: [number, number]) => {
  await hideSeededPins(page);
  await openMapAt(page, '1901-06-01');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  return centreOn(page, centre, 10);
};

test('a click at Pretoria shows both claims with the mark, the first claim first', async ({
  page,
}) => {
  const city = await openAt(page, PRETORIA);

  await clickToOpen(
    page,
    await emptyPoint(page, city, 0, 60),
    clickPopup(page)
  );
  await expect(clickPopup(page)).toContainText(
    new RegExp(`${REPUBLIC.source}\\s*${COLONY.source}`)
  );
});

test('a click at Barberton shows both claims', async ({ page }) => {
  const town = await openAt(page, BARBERTON);

  await clickToOpen(
    page,
    await emptyPoint(page, town, 0, 60),
    clickPopup(page)
  );
  await expect(clickPopup(page)).toContainText(REPUBLIC);
  await expect(clickPopup(page)).toContainText(COLONY);
});

test('a click at Pretoria on 1 June 1902 shows one row, with no mark', async ({
  page,
}) => {
  await hideSeededPins(page);
  await openMapAt(page, '1902-06-01');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const city = await centreOn(page, PRETORIA, 10);

  await clickToOpen(
    page,
    await emptyPoint(page, city, 0, 60),
    clickPopup(page)
  );
  await expect(clickPopup(page)).toContainText('Transvaal Colony');
  await expect(clickPopup(page)).not.toContainText('contested claim');
});

// NFR-05
test.describe('on a phone', () => {
  test.use(PHONE);

  test('a tap at Bloemfontein shows both claims in the Map date sheet', async ({
    page,
  }) => {
    const city = await openAt(page, BLOEMFONTEIN);
    const away = await emptyPoint(page, city, 0, 60);

    await page.touchscreen.tap(away.x, away.y);

    const details = page
      .getByRole('region', { name: 'Map date' })
      .getByRole('group', { name: 'Point details' });

    await expect(details).toContainText(
      /Orange Free State\s*Republic · contested claim\s*Orange River Colony\s*Colony · contested claim/
    );
  });
});
