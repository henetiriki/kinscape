import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  clickPopup,
  coordinates,
  emptyPoint,
  FIRST_DRAW,
  gapBelowPrecision,
  goTo,
  slot,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// PIN-01, PIN-02: the test saves its own Pin, then edits its date, its Person and its point. The
// Pin is on the empty map at a Map date of its own repeat.

type Point = { x: number; y: number };

// A name no other test uses, so the Person field lists one row for it.
const surname = () => `Synth${crypto.randomUUID().slice(0, 8)}`;

const createPerson = async (page: Page, family: string) => {
  await page.goto('/people/new');
  await settled(page);
  await page.getByLabel('Given names').fill('Ana');
  await page.getByLabel('Surname').fill(family);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(url => url.pathname === '/people');
};

/** The text that the field shows for the map point under a page point. */
const textAt = (page: Page, at: Point) =>
  page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const { lat, lng } = map.unproject([x - left, y - top]);

    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }, at);

/** How many Pin symbols the map draws within 12 px of a page point. */
const pinsAt = async (page: Page, at: Point) => {
  await settled(page);

  return page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();

    return map.queryRenderedFeatures(
      [
        [x - left - 12, y - top - 12],
        [x - left + 12, y - top + 12],
      ],
      { layers: ['pins'] }
    ).length;
  }, at);
};

const editForm = (page: Page) => page.getByRole('form', { name: 'Edit a pin' });

/** Clicks the Pin at a page point, and waits for its popup. */
const openPopup = async (page: Page, at: Point) => {
  const popup = page.getByRole('dialog', { name: 'Pin details' });

  // A click right after a Map date change can land before the layer has the Pin as a target.
  await expect(async () => {
    await page.mouse.click(at.x, at.y);
    await expect(popup.getByRole('heading')).toBeVisible({ timeout: 1500 });
  }).toPass();

  return popup;
};

/** Opens the popup of the Pin at a page point, and chooses "Edit". */
const startEdit = async (page: Page, at: Point) => {
  const popup = await openPopup(page, at);

  await popup.getByRole('button', { name: 'Edit' }).click();
  await expect(popup).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
};

/** Saves a Pin of a Person at a page point on the empty map, with a date such as `FROM 1940 TO 1960`. */
const addPin = async (page: Page, family: string, at: Point, date: string) => {
  await page.mouse.click(at.x, at.y);
  await clickPopup(page)
    .getByRole('button', { exact: true, name: 'Add a pin here' })
    .click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(date);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toHaveCount(0);
  await expect.poll(() => pinsAt(page, at)).toBeGreaterThan(0);
};

const saveEdit = async (page: Page) => {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(editForm(page)).toHaveCount(0);
};

/** A synthetic named Place, as `/data/places` sends it. */
const RIETFONTEIN = {
  id: '01900000-0000-7000-a000-0000000000c2',
  latitude: -30.55,
  longitude: 24.35,
  names: [{ name: 'Rietfontein' }],
  precision: 'farm',
  version: 1,
};

test('edits the date, the Person and the point of a saved Pin', async ({
  page,
}) => {
  // Two Person saves, a Pin save, three edits and a reload, with 10,000 Pins in software WebGL,
  // take about 30 s.
  test.slow();

  const family = surname();
  const other = surname();

  // The edit form lists the Places of the Tree, and the Tree names none, so the test routes one.
  await page.route('**/data/places', route =>
    route.fulfill({ json: [RIETFONTEIN] })
  );
  await createPerson(page, family);
  await createPerson(page, other);

  // Each repeat has its own five years (1960 to 2009). A Pin that one repeat saves shows only in
  // its years, so a later repeat does not stack its Pin on it. The Boundary data covers these
  // years, so no "No borders are mapped" card shows. In `chromium` the base is 1960.
  const base = 1960 + 5 * test.info().repeatEachIndex;
  const year = (offset: number) => String(base + offset);

  await page.goto('/');
  await goTo(page, year(3));
  await page.waitForFunction(() => 'kinscapeMap' in window);

  // `map-click.spec.ts` and `pins.spec.ts` start at 800 px from the corner, and their Pins show at
  // 1950. A nearer start gives this test another point, so a Pin of a parallel test is not on it.
  // Each slot starts 60 px nearer, so copies of this test side by side use other points.
  const first = await emptyPoint(page, { x: 0, y: 0 }, 300 - 60 * slot());
  const added = `FROM ${year(0)} TO ${year(4)}`;

  await addPin(page, family, first, added);

  // The form shows the values of the Pin, the point with six decimals and the precision fixed.
  await startEdit(page, first);
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(added);
  await expect(coordinates(page)).toHaveValue(/^-?\d+\.\d{6}, -?\d+\.\d{6}$/);
  await expect(
    editForm(page).getByLabel('Precision', { exact: true })
  ).toBeDisabled();
  // The board puts the hint 8 px below the box.
  expect(
    await gapBelowPrecision(
      editForm(page),
      editForm(page).getByText('This is the precision of the Place.')
    )
  ).toBe(8);

  // A new date: the Pin shows at the second year of the repeat and hides at the fifth.
  await page
    .getByLabel('Date', { exact: true })
    .fill(`FROM ${year(1)} TO ${year(2)}`);
  await saveEdit(page);
  await goTo(page, year(1));
  await expect.poll(() => pinsAt(page, first)).toBeGreaterThan(0);
  await goTo(page, year(4));
  await expect.poll(() => pinsAt(page, first)).toBe(0);

  // A new Person: the popup shows it after a reload.
  await goTo(page, year(1));
  await startEdit(page, first);
  await page.getByRole('combobox', { name: 'Person' }).fill(other);
  await page.getByRole('option').filter({ hasText: other }).click();
  await saveEdit(page);
  await page.reload();
  await goTo(page, year(1));
  await expect.poll(() => pinsAt(page, first)).toBeGreaterThan(0);
  await page.mouse.click(first.x, first.y);
  await expect(
    page.getByRole('dialog', { name: 'Pin details' }).getByRole('heading')
  ).toContainText(other);
  await page.keyboard.press('Escape');

  // New coordinates: the Pin leaves the old point and shows on the new one.
  const second = await emptyPoint(page, first, 120);
  const target = await textAt(page, second);

  await startEdit(page, first);

  // EXP-04, M3.3.12: a pick of a named Place fixes its point and its precision, and an edit of the
  // text drops the pick. The test stops before Save: `actions.test.ts` proves the save.
  const placeName = editForm(page).getByLabel('Place name');

  await placeName.fill('Riet');
  await page
    .getByRole('listbox', { name: 'Places' })
    .getByRole('option')
    .click();
  await expect(placeName).toHaveValue('Rietfontein');
  await expect(coordinates(page)).toHaveValue('-30.550000, 24.350000');
  await expect(coordinates(page)).toBeDisabled();
  await placeName.fill('Rietfontei');
  await expect(coordinates(page)).toBeEnabled();

  await coordinates(page).fill(target);
  await expect(
    editForm(page).getByLabel('Precision', { exact: true })
  ).toBeEnabled();
  await expect(
    editForm(page).getByText('This is the precision of the Place.')
  ).toHaveCount(0);
  expect(
    await gapBelowPrecision(
      editForm(page),
      editForm(page).getByText('Sources', { exact: true })
    )
  ).toBe(12);
  await saveEdit(page);
  await expect.poll(() => pinsAt(page, second)).toBeGreaterThan(0);
  await expect.poll(() => pinsAt(page, first)).toBe(0);
});

// PIN-10 (GEO.8): turning "Place not known" on in the edit form takes the Place from the Pin. A
// Person with one Pin has no Place to infer, so the Pin leaves the map.
test('takes the Place from a saved Pin with "Place not known"', async ({
  page,
}) => {
  test.slow();

  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own five years, apart from the years of the other tests.
  const base = 1700 + 5 * test.info().repeatEachIndex;
  const range = `FROM ${base} TO ${base + 4}`;

  await page.goto('/');
  await goTo(page, String(base + 2));
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const at = await emptyPoint(page, { x: 0, y: 0 }, 360 - 60 * slot());

  await addPin(page, family, at, range);
  await startEdit(page, at);
  await expect(
    editForm(page).getByRole('checkbox', { name: 'Place not known' })
  ).not.toBeChecked();
  await editForm(page)
    .getByRole('checkbox', { name: 'Place not known' })
    .check();
  await expect(coordinates(page)).toHaveCount(0);
  await saveEdit(page);
  await expect.poll(() => pinsAt(page, at)).toBe(0);
});

// PIN-10 (GEO.8): a Pin with no Place shows at the Place of the earlier Pin of its Person. "Give a
// place" on it opens the form, which turns "Place not known" off and gives it a point of its own.
test('gives a Place to a Pin that shows at an inferred Place', async ({
  page,
}) => {
  // A Person save, two Pin saves and two edits.
  test.slow();

  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own five years, apart from the years of the other tests.
  const base = 1750 + 5 * test.info().repeatEachIndex;
  const later = String(base + 3);

  await page.goto('/');
  await goTo(page, String(base));
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const first = await emptyPoint(page, { x: 0, y: 0 }, 420 - 60 * slot());

  await addPin(page, family, first, `FROM ${base} TO ${base + 1}`);
  await goTo(page, later);

  // Below the first point, so the click popup of the second point stays in the viewport.
  const second = await emptyPoint(
    page,
    { x: first.x, y: first.y + 160 },
    0,
    100
  );
  const target = await textAt(page, second);

  await addPin(page, family, second, `FROM ${later} TO ${base + 4}`);
  await startEdit(page, second);
  await editForm(page)
    .getByRole('checkbox', { name: 'Place not known' })
    .check();
  await saveEdit(page);
  await expect.poll(() => pinsAt(page, second)).toBe(0);
  await expect.poll(() => pinsAt(page, first)).toBeGreaterThan(0);

  // Only the later Pin shows at this date, so the popup at the first point is its popup.
  const inferred = await openPopup(page, first);

  await inferred.getByRole('button', { name: /^Give a place/ }).click();
  await expect(inferred).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
  await expect(
    editForm(page).getByText(/^Shown at the place of your Residence of /)
  ).toBeVisible();
  await editForm(page)
    .getByRole('checkbox', { name: 'Place not known' })
    .uncheck();
  await coordinates(page).fill(target);
  await saveEdit(page);
  await expect.poll(() => pinsAt(page, second)).toBeGreaterThan(0);
  await expect.poll(() => pinsAt(page, first)).toBe(0);
});

// PIN-01: a Pin that the Viewer saves while the first Pins load is in flight shows after the load.
test('shows a Pin that is saved while the first Pins load is held', async ({
  page,
}) => {
  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own year (1930 to 1939), apart from the years of the other tests. A second
  // page, which holds nothing back, picks the empty point: the held page cannot read its Pins. A
  // start that differs from the other tests gives this test a point of its own.
  const year = String(1930 + test.info().repeatEachIndex);
  const scout = await page.context().newPage();

  await scout.goto('/');
  await goTo(scout, year);

  const at = await emptyPoint(scout, { x: 0, y: 0 }, 400 - 60 * slot());

  await scout.close();

  let release = () => {};
  const held = new Promise<void>(resolve => {
    release = resolve;
  });
  let first = true;

  await page.route('**/data/pins', async route => {
    // The server answers at once, so the held response predates the save.
    const hold = first;

    first = false;

    const response = await route.fetch();

    if (hold) {
      await held;
    }

    await route.fulfill({ response });
  });
  await page.goto('/');
  await goTo(page, year);
  await page.mouse.click(at.x, at.y);
  await clickPopup(page)
    .getByRole('button', { exact: true, name: 'Add a pin here' })
    .click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(year);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toHaveCount(0);

  release();
  await expect
    .poll(() => pinsAt(page, at), { timeout: FIRST_DRAW })
    .toBeGreaterThan(0);
});

// PIN-01 (GEO.5 item 8): the edit form has Look up. A pick empties the Place name field, and Save
// moves the Pin to the point of the suggestion, with one new Place. "Use this name" gives that Place
// a name, so `/data/places` lists it. Other tests save named Places at the same point, so the test
// follows the Place of its own Pin.
test('looks up an address in the edit form, picks the suggestion and saves', async ({
  page,
}) => {
  test.slow();

  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own year (1910 to 1919), apart from the years of the other tests.
  const year = String(1910 + test.info().repeatEachIndex);

  await page.goto('/');
  await goTo(page, year);
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const at = await emptyPoint(page, { x: 0, y: 0 }, 600 - 60 * slot());

  // The Pins at the fake point with this year: an earlier run can have left some.
  const atFarm = async () => {
    const response = await page.request.get('/data/pins', { maxRetries: 3 });
    const { pins } = (await response.json()) as {
      pins: {
        date1: string;
        id: string;
        latitude: number;
        longitude: number;
        placeId: string;
      }[];
    };

    return pins.filter(
      pin =>
        pin.date1 === year &&
        Math.abs(pin.latitude + 32.1) < 1e-6 &&
        Math.abs(pin.longitude - 24.3) < 1e-6
    );
  };
  // The ids of the Places that have a name.
  const placeIds = async () => {
    const response = await page.request.get('/data/places', { maxRetries: 3 });

    return ((await response.json()) as { id: string }[]).map(({ id }) => id);
  };
  const known = new Set((await atFarm()).map(({ id }) => id));
  const knownPlaces = new Set(await placeIds());

  await addPin(page, family, at, year);
  await startEdit(page, at);

  const form = editForm(page);
  const address = form.getByRole('combobox', { name: 'Address as recorded' });

  await address.fill('Example Farm');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Address matches' }).getByRole('option')
  ).toHaveCount(1);
  await address.press('Enter');
  await expect(form.getByLabel('Place name')).toHaveValue('');
  await expect(coordinates(page)).toHaveValue('-32.100000, 24.300000');
  await form.getByRole('button', { name: 'Use this name' }).click();
  await expect(form.getByLabel('Place name')).toHaveValue('Example Farm');
  await saveEdit(page);

  const moved = () =>
    atFarm().then(pins => pins.filter(({ id }) => !known.has(id)));

  await expect.poll(async () => (await moved()).length).toBe(1);

  // The Pin's Place is new: it was not in the Tree before the save, and the Tree lists it once.
  const [pin] = await moved();

  expect(knownPlaces.has(pin!.placeId)).toBe(false);
  await expect
    .poll(async () => (await placeIds()).filter(id => id === pin!.placeId))
    .toHaveLength(1);
});

// EXP-05, PIN-02: "Edit" on a row of the Person panel opens the form. Cancel, Esc and Save show
// the panel again with the focus on "Edit" of the row, or on Close when the row left the panel.
test('edits a Pin from a row of the Person panel and gets the focus back', async ({
  page,
}) => {
  test.slow();

  const family = surname();
  const other = surname();

  await createPerson(page, family);
  await createPerson(page, other);

  // Each repeat has its own year (1890 to 1899), apart from the years of the other tests.
  const year = String(1890 + test.info().repeatEachIndex);

  await page.goto('/');
  await goTo(page, year);
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const at = await emptyPoint(page, { x: 0, y: 0 }, 700 - 60 * slot());

  await addPin(page, family, at, year);

  const panel = page.getByRole('complementary', { name: 'Person panel' });
  const rowEdit = panel.getByRole('button', { name: /^Edit/ });

  // The name of the popup opens the panel. "Edit" on the row then closes the popup.
  const popup = await openPopup(page, at);

  await popup.getByRole('button', { name: `Ana ${family}` }).click();
  await expect(rowEdit).toHaveCount(1);
  await rowEdit.click();
  await expect(popup).toHaveCount(0);
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(year);

  // Cancel, then Esc: the panel shows again with the focus on "Edit" of the row.
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(rowEdit).toBeFocused();
  await expect(rowEdit).toBeInViewport();
  await rowEdit.click();
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
  await page.keyboard.press('Escape');
  await expect(rowEdit).toBeFocused();

  // A reload with the form open shows the panel of the same Person.
  await rowEdit.click();
  await page.getByRole('combobox', { name: 'Person' }).waitFor();
  await page.reload();
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(family);

  // Save with another Person: the row leaves the panel, and the focus goes to Close.
  await expect(rowEdit).toHaveCount(1);
  await rowEdit.click();
  await page.getByRole('combobox', { name: 'Person' }).fill(other);
  await page.getByRole('option').filter({ hasText: other }).click();
  await saveEdit(page);
  await expect(rowEdit).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Close' })).toBeFocused();
});

// EXP-05, PIN-02: Save from the panel shows the save toast. The panel shows again with the changed
// Pin in its new place in the date order, and the focus on "Edit" of that row.
test('saves a Pin from the Person panel into its new place in the date order', async ({
  page,
}) => {
  test.slow();

  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own year (1870 to 1879), apart from the years of the other tests. Both
  // Pins start on the first day of the year, so the last day orders them.
  const year = 1870 + test.info().repeatEachIndex;
  const span = (end: number) => `FROM ${year} TO ${year + end}`;

  await page.goto('/');
  await goTo(page, String(year));
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const first = await emptyPoint(page, { x: 0, y: 0 }, 800 - 60 * slot());

  await addPin(page, family, first, span(1));

  // A point nearer the corner than the first, so the popup of the second fits in the window.
  const second = await emptyPoint(page, { x: 0, y: 0 }, 500 - 60 * slot());

  await addPin(page, family, second, span(2));

  const panel = page.getByRole('complementary', { name: 'Person panel' });
  const rows = panel.locator('[data-density="dense"] > *');
  const dates = rows.getByText(/^FROM \d{4} TO \d{4}$/);

  const popup = await openPopup(page, first);

  await popup.getByRole('button', { name: `Ana ${family}` }).click();
  await expect(dates).toHaveText([span(1), span(2)]);

  // A later last day moves the first Pin below the second.
  await rows.nth(0).getByRole('button', { name: /^Edit/ }).click();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(span(1));
  await page.getByLabel('Date', { exact: true }).fill(span(3));
  await saveEdit(page);
  await expect(page.getByText(/^Pin saved\./)).toBeVisible();
  await expect(dates).toHaveText([span(2), span(3)]);
  await expect(
    rows.nth(1).getByRole('button', { name: /^Edit/ })
  ).toBeFocused();
});

test('sends no request for the fields of a Pin or the Persons before "Edit"', async ({
  page,
}) => {
  const family = surname();

  await createPerson(page, family);

  // Each repeat has its own year (1920 to 1929), apart from the years of the first test and of
  // `pins.spec.ts`. A Pin that one repeat saves shows only in its year. The Boundary data covers
  // these years. In `chromium` the year is 1920.
  const year = String(1920 + test.info().repeatEachIndex);

  await page.goto('/');
  await goTo(page, year);
  await page.waitForFunction(() => 'kinscapeMap' in window);

  // A start that differs from the other tests of this file, so each one gets its own point. Each
  // slot starts 60 px nearer, so copies of this test side by side do not save on one Place.
  const at = await emptyPoint(page, { x: 0, y: 0 }, 500 - 60 * slot());

  await addPin(page, family, at, year);

  // The add form has loaded the Persons. From here on, only "Edit" may ask for them.
  const asked: string[] = [];

  page.on('request', request => {
    const { pathname } = new URL(request.url());

    if (pathname.endsWith('/edit') || pathname === '/data/people') {
      asked.push(pathname);
    }
  });
  const popup = await openPopup(page, at);

  await expect(popup.getByRole('button', { name: 'Edit' })).toBeVisible();
  expect(asked).toEqual([]);
});
