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
// A synthetic Person with only Unmapped pins (PIN-10): a baptism in 1790 and a residence from 1820 to 1835.
const ANNA = {
  born: '1790',
  bornReading: '1790',
  deceased: true,
  died: '1850',
  diedReading: '1850',
  givenNames: 'Anna',
  id: '01900000-0000-7000-9000-0000000000a2',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};
const ANNA_PINS = [
  {
    date1: '1790',
    eventType: 'baptism',
    id: '01900000-0000-7000-b000-0000000000a2',
    personId: ANNA.id,
    qualifier: 'EXACT',
    span: { validFrom: toDay('1790-01-01'), validTo: toDay('1791-01-01') },
  },
  {
    date1: '1820',
    date2: '1835',
    eventType: 'residence',
    id: '01900000-0000-7000-b000-0000000000a3',
    personId: ANNA.id,
    qualifier: 'FROM',
    span: { validFrom: toDay('1820-01-01'), validTo: toDay('1836-01-01') },
  },
];
const DETAILS = {
  address: 'Farm Example, district Example',
  chain: [],
  eventType: 'birth',
  givenNames: 'Maria',
  placeNames: [],
  placeVersion: 1,
  precision: 'farm',
  surname: 'Rossouw',
};

const zoomOf = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).kinscapeMap.getZoom());

const panelOf = (page: Page) =>
  page.getByRole('complementary', { name: 'Person panel' });

// Serves the Persons, the Pins and the Pins of Maria and of Anna.
const start = async (page: Page, path = '/') => {
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [BIRTH], unmapped: ANNA_PINS } })
  );
  await page.route('**/data/people', route =>
    route.fulfill({ json: [MARIA, ANNA] })
  );
  await page.route(`**/data/people/${ANNA.id}/pins`, route =>
    route.fulfill({ json: { person: ANNA, pins: [], unmapped: ANNA_PINS } })
  );
  await page.route('**/data/places', route => route.fulfill({ json: [] }));
  await page.route('**/data/parent-links', route =>
    route.fulfill({ json: [] })
  );
  await page.route(`**/data/pins/${BIRTH.id}`, route =>
    route.fulfill({ json: DETAILS })
  );
  await page.route(`**/data/people/${MARIA.id}/pins`, route =>
    route.fulfill({
      json: {
        person: MARIA,
        pins: [{ ...BIRTH, chain: [] }],
        unmapped: [],
      },
    })
  );
  await page.goto(path);
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await settled(page);
};

const pickMaria = async (page: Page) => {
  const field = page.getByRole('combobox', {
    name: 'Search people and places',
  });

  await expect(field).toBeEnabled();
  await field.fill('Ross');
  await page.getByText('Rossouw, Maria').click();
};

test.describe('the Person panel on the researcher Tree', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // EXP-05, EXP-04
  test('a pick opens the panel with the id in the URL and the popup of the first Pin', async ({
    page,
  }) => {
    await start(page);
    await pickMaria(page);
    await expect(panelOf(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`person=${MARIA.id}`));
    await expect(
      panelOf(page).getByRole('heading', { name: 'Maria Rossouw' })
    ).toBeVisible();
    await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    await expect(
      page.getByText('Farm Example, district Example')
    ).toBeVisible();
  });

  // EXP-05, MAP-10
  test('a name press opens the panel, puts the id in the URL, keeps the popup, and a reload keeps the panel', async ({
    page,
  }) => {
    await start(page);
    await pickMaria(page);
    // The pick opened the panel: close it, so the name press opens it again.
    await panelOf(page).getByRole('button', { name: 'Close' }).click();
    await expect(panelOf(page)).toBeHidden();
    await page.getByRole('button', { name: 'Maria Rossouw' }).click();
    await expect(panelOf(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`person=${MARIA.id}`));
    await expect(
      page.getByText('Farm Example, district Example')
    ).toBeVisible();

    await page.reload();
    await page.waitForFunction(() => 'kinscapeMap' in window);
    await expect(panelOf(page)).toBeVisible();
    await expect(
      panelOf(page).getByRole('heading', { name: 'Maria Rossouw' })
    ).toBeVisible();
  });

  // EXP-05
  test('the URL opens the panel, and a click on a row moves the map to the Pin and opens its popup', async ({
    page,
  }) => {
    await start(page, `/?person=${MARIA.id}`);
    await expect(panelOf(page)).toBeVisible();
    // The name of the row starts with "Birth". The name of its "Edit" button starts with "Edit".
    await panelOf(page)
      .getByRole('button', { name: /^birth/i })
      .click();
    await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    await expect(
      page.getByText('Farm Example, district Example')
    ).toBeVisible();
    await expect(panelOf(page)).toBeVisible();
  });

  // PIN-10, EXP-05
  test('a row of an Unmapped pin centres the map on the ocean group at zoom 6, with no popup', async ({
    page,
  }) => {
    await start(page, `/?person=${ANNA.id}`);
    await expect(
      panelOf(page).getByText('No known place: shown off the coast')
    ).toHaveCount(2);
    await panelOf(page)
      .getByRole('button', { name: /^residence/i })
      .first()
      .click();
    await expect.poll(() => zoomOf(page)).toBeCloseTo(6, 1);
    await expect(
      page.getByRole('button', { exact: true, name: 'No known place · 1 Pin' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Give a place/ })
    ).toHaveCount(1);
    await expect(page.getByText('Farm Example, district Example')).toHaveCount(
      0
    );
  });

  // EXP-05
  test('Close removes the param and brings the tabs back with the focus on the tab', async ({
    page,
  }) => {
    await start(page, `/?person=${MARIA.id}`);
    await panelOf(page).getByRole('button', { name: 'Close' }).click();
    await expect(panelOf(page)).toBeHidden();
    await expect(page).not.toHaveURL(/person=/);
    await expect(page.getByRole('tab', { name: 'Layers' })).toBeFocused();
  });

  // EXP-05
  test('an id of no Person shows the unknown view', async ({ page }) => {
    await start(page, '/?person=nope');
    await expect(
      panelOf(page).getByText("This person isn't in the tree.")
    ).toBeVisible();
  });

  // EXP-05, NFR-05 (M3.4.10)
  test.describe('on a phone', () => {
    test.use({ viewport: { height: 844, width: 392 } });

    const sheetOf = (page: Page) => page.getByRole('dialog').last();

    test('the URL opens the sheet with the name, the life dates and no "Edit"', async ({
      page,
    }) => {
      await start(page, `/?person=${MARIA.id}`);
      await expect(
        sheetOf(page).getByRole('heading', { name: 'Maria Rossouw' })
      ).toBeVisible();
      await expect(sheetOf(page).getByText('1850 – 1910')).toBeVisible();
      await expect(
        sheetOf(page).getByRole('button', { name: /^Edit/ })
      ).toHaveCount(0);
    });

    test('the URL opens the sheet, and a row tap closes it and moves the map', async ({
      page,
    }) => {
      await start(page, `/?person=${MARIA.id}`);
      await sheetOf(page)
        .getByRole('button', { name: /^birth/i })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page).not.toHaveURL(/person=/);
      await expect.poll(() => zoomOf(page)).toBeCloseTo(10, 1);
    });

    // PIN-10, NFR-05
    test('a tap on the row of an Unmapped pin closes the sheet and shows the ocean group', async ({
      page,
    }) => {
      await start(page, `/?person=${ANNA.id}`);
      await sheetOf(page)
        .getByRole('button', { name: /^residence/i })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect.poll(() => zoomOf(page)).toBeCloseTo(6, 1);
      await expect(
        page.getByRole('button', {
          exact: true,
          name: 'No known place · 1 Pin',
        })
      ).toBeVisible();
    });

    test('Close, the scrim and Esc remove the param', async ({ page }) => {
      await start(page, `/?person=${MARIA.id}`);
      await sheetOf(page).getByRole('button', { name: 'Close' }).click();
      await expect(page).not.toHaveURL(/person=/);

      // A tap on the map above the sheet hits the backdrop of the dialog: the scrim.
      await page.goto(`/?person=${MARIA.id}`);
      await expect(sheetOf(page)).toBeVisible();
      await page.mouse.click(196, 40);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page).not.toHaveURL(/person=/);

      await page.goto(`/?person=${MARIA.id}`);
      await expect(sheetOf(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page).not.toHaveURL(/person=/);
    });

    test('a row tap of a Pin that the filters hide folds the date sheet and shows the toast above it', async ({
      page,
    }) => {
      const grabber = page.getByRole('button', {
        name: /(Expand|Fold) the sheet/,
      });
      const layers = page.getByRole('dialog', { name: 'Layers and filters' });

      await start(page);
      await page.getByRole('button', { name: 'Layers and filters' }).click();
      await layers.getByRole('tab', { name: /^Filters/ }).click();
      await layers.getByRole('button', { exact: true, name: 'Birth' }).click();
      await layers.getByRole('button', { name: 'Close' }).click();
      await expect(layers).toBeHidden();
      await grabber.click();
      await expect(grabber).toHaveAttribute('aria-expanded', 'true');

      // The Branch field of the Filters tab holds an <option> of the same text, so pick by role.
      await page
        .getByRole('combobox', { name: 'Search people and places' })
        .fill('Ross');
      await page.getByRole('option', { name: /Rossouw, Maria/ }).click();
      await sheetOf(page)
        .getByRole('button', { name: /^birth/i })
        .click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(grabber).toHaveAttribute('aria-expanded', 'false');

      const toast = page
        .getByRole('status')
        .filter({ hasText: 'Your filters hide the pins of Maria Rossouw.' });

      await expect(toast).toBeVisible();
      await expect(
        toast.getByRole('button', { name: 'Clear filters' })
      ).toBeVisible();

      // The toast is the top element at its own centre, so the folded sheet does not cover it.
      const box = (await toast.boundingBox())!;

      expect(
        await page.evaluate(
          ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('[role="status"]') !==
            null,
          { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        )
      ).toBe(true);
    });

    test('an id of no Person shows the title "Person" and the unknown line', async ({
      page,
    }) => {
      await start(page, '/?person=nope');
      await expect(
        sheetOf(page).getByRole('heading', { name: 'Person' })
      ).toBeVisible();
      await expect(
        sheetOf(page).getByText("This person isn't in the tree.")
      ).toBeVisible();
    });
  });
});
