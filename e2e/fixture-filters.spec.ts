import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, shownHalos } from '@ks/e2e/map-points';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Synthetic Pins. A Point event of 1797 shows from 1792 to 1802.
const pinOf = (
  index: number,
  eventType: string,
  where: { latitude: number; longitude: number }
) => ({
  date1: '1797',
  eventType,
  id: `01900000-0000-7000-b000-00000000010${index}`,
  placeId: `01900000-0000-7000-a000-00000000010${index}`,
  qualifier: 'EXACT',
  span: { validFrom: 53_000, validTo: null },
  ...where,
});

// One Pin of each Event type, each at its own position.
const EACH_TYPE = EVENT_TYPES.map((eventType, index) =>
  pinOf(index, eventType, {
    latitude: -33 + index * 0.6,
    longitude: 20 + index * 0.9,
  })
);

// Three Pins at one Place, one of them a Birth.
const HERE = { latitude: -30, longitude: 25 };
const SHARED = ['birth', 'death', 'marriage'].map((eventType, index) => ({
  ...pinOf(index, eventType, HERE),
  placeId: '01900000-0000-7000-a000-000000000200',
}));

const drawnPins = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: ['pins'] }
      ).length
  );

const haloCount = async (page: Page) => (await shownHalos(page)).length;

const openFilters = (page: Page) =>
  page.getByRole('tab', { name: /^Filters/ }).click();

const openLayers = (page: Page) =>
  page.getByRole('tab', { name: 'Layers' }).click();

const chip = (page: Page, name: string) =>
  page.getByRole('button', { exact: true, name });

const start = async (page: Page, pins: unknown[], date = '1800') => {
  await page.route('**/data/pins', route => route.fulfill({ json: pins }));
  await page.goto('/');
  await goTo(page, date);
};

test.describe('the Filters tab', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // EXP-03
  test('has each Event type chip on, no badge and no other field', async ({
    page,
  }) => {
    await start(page, EACH_TYPE);
    await openFilters(page);
    await expect(
      page.getByRole('tab', { exact: true, name: 'Filters' })
    ).toBeVisible();

    for (const type of EVENT_TYPES) {
      await expect(
        chip(page, `${type[0].toUpperCase()}${type.slice(1)}`)
      ).toHaveAttribute('aria-pressed', 'true');
    }

    await expect(page.getByLabel('Person')).toHaveCount(0);
    await expect(page.getByLabel('Surname')).toHaveCount(0);
    await expect(page.getByLabel('Branch')).toHaveCount(0);
  });

  // EXP-03
  test('hides the Pins of an Event type that its chip turns off', async ({
    page,
  }) => {
    await start(page, EACH_TYPE);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect(
      page.getByRole('tab', { name: 'Filters, 1 active' })
    ).toBeVisible();
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length - 1);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await expect(
      page.getByRole('tab', { exact: true, name: 'Filters' })
    ).toBeVisible();
  });

  // EXP-03
  test('hides the halo of a Pin that its chip turns off', async ({ page }) => {
    // A year date is uncertain and draws a halo, so each Pin here has a full date. Only the Birth is ABT.
    const full = { date1: '1797-03-14' };

    await start(page, [
      { ...EACH_TYPE[0], ...full, qualifier: 'ABT' },
      { ...EACH_TYPE[1], ...full },
    ]);
    await expect.poll(() => haloCount(page)).toBeGreaterThan(0);
    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect.poll(() => haloCount(page)).toBe(0);
    await expect.poll(() => drawnPins(page)).toBe(1);
  });

  // EXP-03
  test('turns a count marker of 3 into 2, then shows the last Pin alone', async ({
    page,
  }) => {
    await start(page, SHARED);
    await expect(page.getByRole('button', { name: '3 Pins' })).toHaveCount(1);
    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect(page.getByRole('button', { name: '2 Pins' })).toHaveCount(1);
    await chip(page, 'Death').click();
    await expect(page.getByRole('button', { name: /Pins$/ })).toHaveCount(0);
    await expect.poll(() => drawnPins(page)).toBe(1);
  });

  // EXP-03
  test('turns each chip on after a reload', async ({ page }) => {
    await start(page, EACH_TYPE);
    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect(chip(page, 'Birth')).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await openFilters(page);
    await expect(chip(page, 'Birth')).toHaveAttribute('aria-pressed', 'true');
  });

  // EXP-03, NFR-01
  test('sends no request when a chip or the Map date changes', async ({
    page,
  }) => {
    const requests: string[] = [];

    page.on('request', request => {
      if (request.url().includes('/data/pins')) requests.push(request.url());
    });
    await start(page, EACH_TYPE);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);

    const before = requests.length;

    await openFilters(page);
    await chip(page, 'Birth').click();
    await goTo(page, '1950');
    await goTo(page, '1800');
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length - 1);
    expect(requests).toHaveLength(before);
  });

  // EXP-03
  test('shows "No pins in {year}" and jumps to the nearest day that shows a Pin', async ({
    page,
  }) => {
    // The map has borders from 1910, so an earlier date would show the borders notice instead.
    await start(page, [EACH_TYPE[0]], '1950');
    await expect(page.getByText('No pins in 1950')).toBeVisible();
    await expect(
      page.getByText('Nobody in your tree is pinned to this date.')
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Clear filters' })
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Jump to 1802' }).click();
    await expect(page.getByText('No pins in 1950')).toHaveCount(0);
    await openLayers(page);
    await expect(page.getByText('1 of 1 shown on this date')).toBeVisible();
  });

  // EXP-03
  test('shows "Clear filters" in the notice when the filters hide each Pin', async ({
    page,
  }) => {
    // A birth of 1950 shows on 1950, and the map has borders then.
    await start(page, [{ ...EACH_TYPE[0], date1: '1950' }], '1950');
    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect(page.getByText('No pins in 1950')).toBeVisible();
    await expect(
      page.getByText('Nobody in your filters is pinned to this date.')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /^Jump to / })).toHaveCount(
      0
    );
    await page
      .getByRole('status')
      .getByRole('button', { name: 'Clear filters' })
      .click();
    await expect(page.getByText('No pins in 1950')).toHaveCount(0);
  });
});
