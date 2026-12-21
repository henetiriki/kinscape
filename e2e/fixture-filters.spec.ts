import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, shownHalos } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;

// Synthetic Persons. The first three Pins belong to Rossouw, the others to Botha.
const person = (id: string, givenNames: string, surname: string) => ({
  born: '1850',
  bornReading: '1850',
  deceased: true,
  died: '1910',
  diedReading: '1910',
  givenNames,
  id,
  maidenName: '',
  surname,
  variants: [],
});
const ROSSOUW = person(
  '01900000-0000-7000-9000-0000000000a1',
  'Jan',
  'Rossouw'
);
const BOTHA = person('01900000-0000-7000-9000-0000000000a2', 'Anna', 'Botha');

// Synthetic Pins. A Point event of 1797 shows from 1792 to 1802.
const pinOf = (
  index: number,
  eventType: string,
  where: { latitude: number; longitude: number }
) => ({
  date1: '1797',
  eventType,
  id: `01900000-0000-7000-b000-00000000010${index}`,
  personId: index < 3 ? ROSSOUW.id : BOTHA.id,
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

// Three Pins far enough apart that a phone map draws each alone (EXP-08: Pins closer than 40px group).
const FAR_APART = ['birth', 'death', 'marriage'].map((eventType, index) =>
  pinOf(index, eventType, {
    latitude: -33 + index * 3,
    longitude: 19 + index * 4,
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

// The second field of Branch. A label match alone also finds the Branch field.
const branchPerson = (page: Page, label: 'Ancestors of' | 'Descendants of') =>
  page.getByRole('combobox', { exact: true, name: label });

// Rossouw is the parent of Botha.
const LINKS = [{ childId: BOTHA.id, parentId: ROSSOUW.id }];

const start = async (page: Page, pins: unknown[], date = '1800') => {
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins, unmapped: [] } })
  );
  await page.route('**/data/people', route =>
    route.fulfill({ json: [ROSSOUW, BOTHA] })
  );
  await page.route('**/data/parent-links', route =>
    route.fulfill({ json: LINKS })
  );
  await page.goto('/');
  await goTo(page, date);
};

test.describe('the Filters tab', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // EXP-03
  test('has each Event type chip on, no badge, Person, Surname and Branch', async ({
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

    await expect(page.getByLabel('Person')).toBeEnabled();
    await expect(page.getByLabel('Surname')).toBeEnabled();
    await expect(page.getByLabel('Branch')).toBeEnabled();
    await expect(
      page.getByRole('combobox', { name: 'Branch' }).getByRole('option')
    ).toHaveText(['Everyone', 'Ancestors of…', 'Descendants of…']);
    await expect(
      page.getByText('Matches spelling variants too', { exact: true })
    ).toBeVisible();
  });

  // EXP-03, PPL-02
  test('shows only the Pins of the descendants or the ancestors of the picked Person', async ({
    page,
  }) => {
    await start(page, EACH_TYPE);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await openFilters(page);
    await page.getByLabel('Branch').selectOption({ label: 'Descendants of…' });
    // No Person is chosen: every Pin shows, and the badge does not count Branch.
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await expect(
      page.getByRole('tab', { exact: true, name: 'Filters' })
    ).toBeVisible();
    await branchPerson(page, 'Descendants of').selectOption({
      label: 'Botha, Anna (1850–1910)',
    });
    await expect(
      page.getByRole('tab', { name: 'Filters, 1 active' })
    ).toBeVisible();
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length - 3);
    // A change of direction keeps the Person: the ancestors of Botha are Botha and Rossouw.
    await page.getByLabel('Branch').selectOption({ label: 'Ancestors of…' });
    await expect(branchPerson(page, 'Ancestors of')).toHaveValue(BOTHA.id);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await branchPerson(page, 'Ancestors of').selectOption({
      label: 'Rossouw, Jan (1850–1910)',
    });
    await expect.poll(() => drawnPins(page)).toBe(3);
    await page.getByLabel('Branch').selectOption({ label: 'Everyone' });
    await expect(branchPerson(page, 'Ancestors of')).toHaveCount(0);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
  });

  // EXP-03
  test('puts Branch back to Everyone with "Clear filters"', async ({
    page,
  }) => {
    await start(page, EACH_TYPE);
    await openFilters(page);
    await page.getByLabel('Branch').selectOption({ label: 'Ancestors of…' });
    await branchPerson(page, 'Ancestors of').selectOption({
      label: 'Rossouw, Jan (1850–1910)',
    });
    await expect.poll(() => drawnPins(page)).toBe(3);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByLabel('Branch')).toHaveValue('');
    await expect(branchPerson(page, 'Ancestors of')).toHaveCount(0);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
  });

  // EXP-03
  test('shows only the Pins of the picked Person', async ({ page }) => {
    await start(page, EACH_TYPE);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await openFilters(page);
    await expect(
      page.getByLabel('Person').getByRole('option', {
        name: 'Rossouw, Jan (1850–1910)',
      })
    ).toHaveCount(1);
    await page
      .getByLabel('Person')
      .selectOption({ label: 'Rossouw, Jan (1850–1910)' });
    await expect(
      page.getByRole('tab', { name: 'Filters, 1 active' })
    ).toBeVisible();
    await expect.poll(() => drawnPins(page)).toBe(3);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
  });

  // EXP-03
  test('shows the Pins of each surname token, and lists the spellings', async ({
    page,
  }) => {
    await start(page, EACH_TYPE);
    await openFilters(page);
    await page.getByLabel('Surname').fill('rossouw');
    await page.getByLabel('Surname').press('Enter');
    await expect.poll(() => drawnPins(page)).toBe(3);
    await expect(
      page.getByText('Matches spelling variants too (Rossouw)')
    ).toBeVisible();
    await page.getByLabel('Surname').fill('Botha');
    await page.getByLabel('Surname').press('Enter');
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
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
    await settled(page);
    await openFilters(page);
    await expect(chip(page, 'Birth')).toHaveAttribute('aria-pressed', 'true');
  });

  // EXP-03, NFR-01
  test('sends no request when a filter or the Map date changes', async ({
    page,
  }) => {
    const requests: string[] = [];

    page.on('request', request => {
      if (/\/data\/(pins|people|parent-links)/.test(request.url())) {
        requests.push(request.url());
      }
    });
    await start(page, EACH_TYPE);
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);

    const before = requests.length;

    await openFilters(page);
    await page.getByLabel('Surname').fill('Rossouw');
    await page.getByLabel('Surname').press('Enter');
    await page.getByLabel('Person').selectOption({ label: 'Anyone' });
    await page.getByRole('button', { name: 'Remove Rossouw' }).click();
    await page.getByLabel('Branch').selectOption({ label: 'Ancestors of…' });
    await branchPerson(page, 'Ancestors of').selectOption({
      label: 'Botha, Anna (1850–1910)',
    });
    await page.getByLabel('Branch').selectOption({ label: 'Everyone' });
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

test.describe('the Filters tab on a phone', () => {
  test.use({
    hasTouch: true,
    storageState: fixtureStateFor(researcher.email),
    viewport: { height: 844, width: 392 },
  });

  // EXP-03
  test('hides the Birth Pin, keeps it hidden after a close and reopens on Filters', async ({
    page,
  }) => {
    await start(page, FAR_APART);
    await expect.poll(() => drawnPins(page)).toBe(FAR_APART.length);
    await page.getByRole('button', { name: 'Layers and filters' }).click();

    const dialog = page.getByRole('dialog', { name: 'Layers and filters' });

    await openFilters(page);
    await chip(page, 'Birth').click();
    await expect(
      dialog.getByRole('tab', { name: 'Filters, 1 active' })
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => drawnPins(page)).toBe(FAR_APART.length - 1);
    await page.getByRole('button', { name: 'Layers and filters' }).click();
    await expect(
      dialog.getByRole('tab', { name: 'Filters, 1 active' })
    ).toHaveAttribute('aria-selected', 'true');
  });
});
