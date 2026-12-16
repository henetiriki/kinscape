import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const family = FIXTURES.find(({ email }) => email === 'r.family@example.com')!;

test.use({ storageState: fixtureStateFor(family.email) });

const addButton = (page: Page) =>
  page.getByRole('button', { name: 'Add a pin' });

const panel = (page: Page) => page.getByRole('form', { name: 'Add a pin' });

// PIN-01
test('opens the panel from the button, and Cancel and Esc close it', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(addButton(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(panel(page)).toHaveCount(0);

  await addButton(page).click();
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(addButton(page)).toBeVisible();
});

// EXP-03, NFR-01: the map loads the Persons once, and the panel reads the same list.
test('asks for /data/people once, with the map', async ({ page }) => {
  const asked: string[] = [];

  page.on('request', request => {
    if (new URL(request.url()).pathname === '/data/people') {
      asked.push(request.url());
    }
  });
  await page.goto('/');
  await expect(addButton(page)).toBeVisible();
  await settled(page);
  expect(asked).toHaveLength(1);
  await addButton(page).click();
  await expect(page.getByRole('combobox', { name: 'Person' })).toBeVisible();
  await settled(page);
  expect(asked).toHaveLength(1);
});

// PIN-01: each field shows its error, and nothing is saved.
test('shows the field errors and saves nothing when the fields are empty', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Choose a person.')).toBeVisible();
  await expect(page.getByText('Choose an event type.')).toBeVisible();
  await expect(page.getByText('Enter a date.')).toBeVisible();
  await expect(page.getByText('Enter the coordinates.')).toBeVisible();
  await expect(panel(page)).toBeVisible();
});

// PIN-01: the list of the Person field paints above the date dock.
test('draws the Person list above the date dock', async ({ page }) => {
  await page.setViewportSize({ height: 560, width: 1280 });
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await page.getByRole('combobox', { name: 'Person' }).fill('a');

  const list = page.getByRole('listbox', { name: 'People' });

  await expect(list).toBeVisible();

  const box = (await list.boundingBox())!;
  const dock = (await page
    .getByRole('region', { name: 'Map date' })
    .boundingBox())!;
  const left = Math.max(box.x, dock.x);
  const right = Math.min(box.x + box.width, dock.x + dock.width);
  const top = Math.max(box.y, dock.y);
  const bottom = Math.min(box.y + box.height, dock.y + dock.height);

  // The list crosses the dock, so the point below lies in both.
  expect(right).toBeGreaterThan(left);
  expect(bottom).toBeGreaterThan(top);

  const topmost = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('[role="listbox"]') != null,
    { x: (left + right) / 2, y: (top + bottom) / 2 }
  );

  expect(topmost).toBe(true);
});

// PIN-01: an Esc that closes the Person list leaves the panel open, and the next Esc closes it.
test('closes only the Person list on the first Esc', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await page.getByRole('combobox', { name: 'Person' }).fill('Maria');

  const list = page.getByRole('listbox', { name: 'People' });

  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

// PIN-01: the date field of the dock owns its Esc, which undoes an edit.
test('keeps the panel open on an Esc in the date field of the dock', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await expect(panel(page)).toBeVisible();
  await page.getByRole('textbox', { name: 'Date shown' }).fill('1900');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeVisible();
});

// PIN-01: a scroll of the panel body closes the Person list.
test('closes the Person list when the panel body scrolls', async ({ page }) => {
  await page.setViewportSize({ height: 500, width: 1280 });
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await page.getByRole('combobox', { name: 'Person' }).fill('a');
  await expect(page.getByRole('listbox', { name: 'People' })).toBeVisible();
  await panel(page)
    .locator('> div')
    .nth(1)
    .evaluate(body => {
      body.scrollTop = 40;
    });
  await expect(page.getByRole('listbox', { name: 'People' })).toHaveCount(0);
});

/** A synthetic named Place, as `/data/places` sends it. */
const place = (
  id: string,
  names: unknown[],
  at: [number, number]
): Record<string, unknown> => ({
  id,
  latitude: at[0],
  longitude: at[1],
  names,
  precision: 'farm',
  version: 1,
});

const RIETFONTEIN = place(
  '01900000-0000-7000-a000-0000000000c2',
  [{ name: 'Rietfontein' }],
  [-30.55, 24.35]
);

/** Answers `/data/places` with `places`, and opens the panel with the Place name field enabled. */
const openWithPlaces = async (page: Page, places: unknown[]) => {
  await page.route('**/data/places', route => route.fulfill({ json: places }));
  await page.goto('/');
  await settled(page);
  await addButton(page).click();
  await expect(panel(page).getByLabel('Place name')).toBeEnabled();
};

// EXP-04, PIN-01: a pick sets the point and the precision of the Place, and fixes both.
test('lists a named Place under the field and fixes Coordinates and Precision on a pick', async ({
  page,
}) => {
  await openWithPlaces(page, [RIETFONTEIN]);
  await panel(page).getByLabel('Place name').fill('Riet');

  const list = page.getByRole('listbox', { name: 'Places' });

  await expect(list.getByRole('option')).toHaveCount(1);
  await list.getByRole('option').click();
  await expect(list).toHaveCount(0);
  await expect(panel(page).getByLabel('Place name')).toHaveValue('Rietfontein');

  const coordinates = panel(page).getByLabel('Coordinates');

  await expect(coordinates).toHaveValue('-30.550000, 24.350000');
  await expect(coordinates).toBeDisabled();
  await expect(
    panel(page).getByLabel('Precision', { exact: true })
  ).toBeDisabled();

  // An edit of the text drops the pick, and the fields come free.
  await panel(page).getByLabel('Place name').fill('Rietfontei');
  await expect(coordinates).toBeEnabled();
  await expect(
    panel(page).getByText('A new Place named Rietfontei')
  ).toBeVisible();
});

// EXP-04: the first Esc closes the list and leaves the panel open.
test('closes only the Places list on the first Esc', async ({ page }) => {
  await openWithPlaces(page, [RIETFONTEIN]);
  await panel(page).getByLabel('Place name').fill('Riet');

  const list = page.getByRole('listbox', { name: 'Places' });

  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

// EXP-04, M3.3.12 D4: the row shows the name on the Map date.
test('lists the name of the Place on the Map date', async ({ page }) => {
  await openWithPlaces(page, [
    place(
      '01900000-0000-7000-a000-0000000000c4',
      [
        { name: 'Port Elizabeth', to: { date1: '2021' } },
        { from: { date1: '2021' }, name: 'Gqeberha' },
      ],
      [-33.96, 25.6]
    ),
  ]);
  await panel(page).getByLabel('Place name').fill('Gqe');
  await expect(
    page.getByRole('listbox', { name: 'Places' }).getByRole('option')
  ).toContainText('Gqeberha');
});

type ListedPin = { latitude: number; longitude: number; placeId: string };

/** The Places that hold a Pin at the point of the fake suggestion "Example Farm". */
const placesAt = async (page: Page) => {
  const response = await page.request.get('/data/pins', { maxRetries: 3 });
  const pins = (await response.json()) as ListedPin[];

  return new Set(
    pins
      .filter(
        ({ latitude, longitude }) =>
          Math.abs(latitude + 32.1) < 1e-6 && Math.abs(longitude - 24.3) < 1e-6
      )
      .map(({ placeId }) => placeId)
  ).size;
};

// PIN-01, PIN-02: a Look up pick sets the point, and Save makes one new Place there.
test('saves a Pin at the point of a Look up pick with one new Place', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  const before = await placesAt(page);

  await addButton(page).click();
  await page.getByRole('combobox', { name: 'Person' }).fill('Maria Magdalena');
  await page
    .getByRole('option')
    .filter({ hasText: 'Maria Magdalena' })
    .first()
    .click();
  await panel(page).getByLabel('Event type').selectOption('residence');
  await panel(page).getByLabel('Date', { exact: true }).fill('1890');

  const address = panel(page).getByRole('combobox', {
    name: 'Address as recorded',
  });

  await address.fill('Example Farm');
  await panel(page).getByRole('button', { name: 'Look up' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Address matches' })
  ).toBeVisible();
  await address.press('Enter');
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect.poll(() => placesAt(page)).toBe(before + 1);
});

// NFR-05
test('shows no button and no panel on a phone', async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 392 });
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await expect(addButton(page)).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
});
