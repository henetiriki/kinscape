import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo, slot } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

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

/** The two numbers of "N of M shown on this date": the Pins that the map shows on the Map date, and all Pins. */
const counts = async (page: Page) => {
  const text = await page
    .getByText(/^\d+ of \d+ shown on this date$/)
    .textContent();
  const [shown, all] = text!.match(/\d+/g)!.map(Number);

  return { all, shown };
};

type ListedPin = {
  date1: string;
  date2?: string;
  id: string;
  qualifier: string;
};

/** The Pins that this test saved: the ids that the first load did not list, with its dates. */
const savedPins = async (
  page: Page,
  known: Set<string>,
  dates: { from: number; to: number }
) => {
  // The server can close a connection while it is idle, and the last call comes after a reload.
  // `maxRetries` makes Playwright retry a reset connection (`ECONNRESET`).
  const response = await page.request.get('/data/pins', { maxRetries: 3 });
  const { pins } = (await response.json()) as { pins: ListedPin[] };

  return pins.filter(
    pin =>
      !known.has(pin.id) &&
      pin.qualifier === 'FROM' &&
      pin.date1 === String(dates.from) &&
      pin.date2 === String(dates.to)
  ).length;
};

// PIN-01, PIN-02: the fake lookup answers "Example Farm" with one suggestion. A pick fills
// Coordinates and Precision, keeps the address and centres the map on the point at zoom 10.
test('looks up an address and picks the suggestion', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.getByRole('button', { name: 'Add a pin' }).click();

  const form = page.getByRole('form', { name: 'Add a pin' });
  const address = form.getByRole('combobox', { name: 'Address as recorded' });
  const lookUp = form.getByRole('button', { name: 'Look up' });

  await expect(lookUp).toBeDisabled();
  await address.fill('Example Farm');
  await lookUp.click();

  const list = page.getByRole('listbox', { name: 'Address matches' });

  await expect(list.getByRole('option')).toHaveCount(1);
  await expect(address).toBeFocused();
  await address.press('Enter');
  await expect(list).toHaveCount(0);
  await expect(form.getByLabel('Coordinates')).toHaveValue(
    '-32.100000, 24.300000'
  );
  await expect(form.getByLabel('Precision', { exact: true })).toHaveValue(
    'farm'
  );
  await expect(address).toHaveValue('Example Farm');
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as TestWindow).kinscapeMap.getZoom()
      )
    )
    .toBeCloseTo(10, 0);
});

// PIN-01 (GEO.5): an address that the fake does not know gives the "no match" line, and
// Coordinates stays enabled, so the user can click the map or type a point.
test('shows "No places match this address" for an unknown address', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.getByRole('button', { name: 'Add a pin' }).click();

  const form = page.getByRole('form', { name: 'Add a pin' });

  await form
    .getByRole('combobox', { name: 'Address as recorded' })
    .fill('Nowhere Road, Example');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(form.getByText('No places match this address')).toBeVisible();
  await expect(form.getByLabel('Coordinates')).toBeEnabled();
  await expect(form.getByRole('link', { name: 'OpenStreetMap' })).toHaveCount(
    0
  );
});

// NFR-08 (GEO.5): a list with rows ends with the credit line, and the arrow keys skip it.
test('ends the results list with the Photon credit line', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.getByRole('button', { name: 'Add a pin' }).click();

  const form = page.getByRole('form', { name: 'Add a pin' });
  const address = form.getByRole('combobox', { name: 'Address as recorded' });

  await address.fill('Graaff-Reinet');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Address matches' }).getByRole('option')
  ).toHaveCount(3);
  await expect(form.getByText('Search by Photon')).toBeVisible();
  await expect(
    form.getByRole('link', { name: 'OpenStreetMap' })
  ).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
});

// NFR-08 (GEO.5): the Tab order is the field, Look up, then the credit link. The list stays open
// through all three, and closes when the focus leaves the link.
test('reaches the credit link with Tab and keeps the list open', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);
  await page.getByRole('button', { name: 'Add a pin' }).click();

  const form = page.getByRole('form', { name: 'Add a pin' });
  const address = form.getByRole('combobox', { name: 'Address as recorded' });
  const list = page.getByRole('listbox', { name: 'Address matches' });

  await address.fill('Graaff-Reinet');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(list.getByRole('option')).toHaveCount(3);
  await expect(address).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(form.getByRole('button', { name: 'Look up' })).toBeFocused();
  await expect(list).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(form.getByRole('link', { name: 'OpenStreetMap' })).toBeFocused();
  await expect(list).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(list).toHaveCount(0);
});

type PointPin = {
  date1: string;
  latitude: number;
  longitude: number;
  placeId: string;
};

/** The Pins at the point of the fake suggestion "Example Farm". */
const pinsAtFarm = async (page: Page) => {
  const response = await page.request.get('/data/pins', { maxRetries: 3 });
  const { pins } = (await response.json()) as { pins: PointPin[] };

  return pins.filter(
    ({ latitude, longitude }) =>
      Math.abs(latitude + 32.1) < 1e-6 && Math.abs(longitude - 24.3) < 1e-6
  );
};

// PIN-01, PIN-02: a Look up pick sets the point, and Save makes one new Place there. The fixture
// Accounts are read-only, so this save runs on the synthetic Account. Each slot has its own year.
test('saves a Pin at the point of a Look up pick with one new Place', async ({
  page,
}) => {
  const year = String(1890 - slot());
  const family = surname();

  await createPerson(page, family);
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const known = new Set((await pinsAtFarm(page)).map(({ placeId }) => placeId));

  await page.getByRole('button', { name: 'Add a pin' }).click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(year);

  const form = page.getByRole('form', { name: 'Add a pin' });
  const address = form.getByRole('combobox', { name: 'Address as recorded' });

  await address.fill('Example Farm');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Address matches' })
  ).toBeVisible();
  await address.press('Enter');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect
    .poll(async () => {
      const saved = (await pinsAtFarm(page)).filter(
        ({ date1 }) => date1 === year
      );

      return saved.length === 1 && !known.has(saved[0]!.placeId);
    })
    .toBe(true);
});

type NamedPlace = {
  id: string;
  latitude: number;
  longitude: number;
  names: { name: string }[];
};

// EXP-04 (GEO.5): "Use this name" fills the Place name field, and Save gives the new Place that name
// with no dates, so Place search lists it. The name is the fake suggestion "Example Farm".
test('saves the new Place with the name that "Use this name" fills', async ({
  page,
}) => {
  // A year of its own: the test above counts the Pins that it saves at the same point.
  const year = String(1880 - slot());
  const family = surname();

  await createPerson(page, family);
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const named = async () => {
    const response = await page.request.get('/data/places', { maxRetries: 3 });

    return ((await response.json()) as NamedPlace[]).filter(({ names }) =>
      names.some(({ name }) => name === 'Example Farm')
    );
  };
  const known = new Set((await named()).map(({ id }) => id));

  await page.getByRole('button', { name: 'Add a pin' }).click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(year);

  const form = page.getByRole('form', { name: 'Add a pin' });
  const address = form.getByRole('combobox', { name: 'Address as recorded' });

  await address.fill('Example Farm');
  await form.getByRole('button', { name: 'Look up' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Address matches' })
  ).toBeVisible();
  await address.press('Enter');
  await form.getByRole('button', { name: 'Use this name' }).click();
  await expect(form.getByLabel('Place name')).toHaveValue('Example Farm');
  await expect(form.getByRole('button', { name: 'Use this name' })).toHaveCount(
    0
  );
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
  await expect
    .poll(async () => (await named()).some(({ id }) => !known.has(id)))
    .toBe(true);
});

type TreePin = {
  date1: string;
  id: string;
  inferredFrom?: string;
  latitude: number;
  longitude: number;
  qualifier: string;
};

// PIN-10 (GEO.8): a Pin saved with "Place not known" has no Place. The map shows it at the Place of
// the earlier Pin of the same Person. Each slot has its own years.
test('saves a Pin with no Place that shows at the Place of the earlier Pin', async ({
  page,
}) => {
  const first = String(1795 - slot());
  const second = String(1805 - slot());
  const family = surname();

  await createPerson(page, family);
  await page.goto('/');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  // The Pins of earlier runs and of other tests that use the same years.
  const before = await page.request.get('/data/pins', { maxRetries: 3 });
  const known = new Set(
    ((await before.json()) as { pins: ({ id: string } & TreePin)[] }).pins.map(
      ({ id }) => id
    )
  );
  const form = page.getByRole('form', { name: 'Add a pin' });
  const open = async (year: string) => {
    await page.getByRole('button', { name: 'Add a pin' }).click();
    await page.getByRole('combobox', { name: 'Person' }).fill(family);
    await page.getByRole('option').filter({ hasText: family }).click();
    await page.getByLabel('Event type').selectOption('residence');
    await page.getByLabel('Date', { exact: true }).fill(year);
  };

  await open(first);
  await form
    .getByRole('combobox', { name: 'Address as recorded' })
    .fill('Graaff-Reinet');
  await form.getByRole('button', { name: 'Look up' }).click();
  await page
    .getByRole('listbox', { name: 'Address matches' })
    .getByRole('option')
    .first()
    .click();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);

  await open(second);
  await form.getByRole('checkbox', { name: 'Place not known' }).check();
  await expect(form.getByLabel('Coordinates')).toHaveCount(0);
  await expect(form.getByLabel('Place name')).toHaveCount(0);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);

  const pinsOf = async () => {
    const response = await page.request.get('/data/pins', { maxRetries: 3 });

    return ((await response.json()) as { pins: TreePin[] }).pins.filter(
      pin =>
        !known.has(pin.id) &&
        pin.qualifier === 'EXACT' &&
        [first, second].includes(pin.date1)
    );
  };

  await expect.poll(async () => (await pinsOf()).length).toBe(2);

  const [early, late] = (await pinsOf()).toSorted((a, b) =>
    a.date1.localeCompare(b.date1)
  );

  expect(early!.inferredFrom).toBeUndefined();
  expect(late!.inferredFrom).toBe(early!.id);
  expect([late!.latitude, late!.longitude]).toEqual([
    early!.latitude,
    early!.longitude,
  ]);
});

// PIN-01, PIN-02: a new Person shows in the Person field, and a residence FROM 1840 TO 1855 shows at
// 1850, hides at 1860 and stays after a reload. Each slot shifts the dates 30 years earlier, so
// copies of this test side by side do not count each other's Pins.
test('saves a Pin for a new Person that shows inside its dates', async ({
  page,
}) => {
  // Two Person saves, a Pin save and a reload, with 10,000 Pins in software WebGL, take about 21 s.
  test.slow();

  const shift = 30 * slot();
  const dates = { from: 1840 - shift, to: 1855 - shift };
  const inside = String(1850 - shift);
  const outside = String(1860 - shift);
  const family = surname();

  await createPerson(page, family);

  // Until the Pins arrive, the caption reads "0 of 0", so the first count waits for them.
  const pinsLoaded = page.waitForResponse(
    response => new URL(response.url()).pathname === '/data/pins'
  );

  await page.goto('/');

  const { pins: listed, unmapped } = (await (await pinsLoaded).json()) as {
    pins: ListedPin[];
    unmapped: unknown[];
  };
  // The total also counts the Unmapped pins that other tests leave in the Tree (PIN-10).
  const loaded = listed.length + unmapped.length;
  const known = new Set(listed.map(({ id }) => id));

  await page.waitForFunction(() => 'kinscapeMap' in window);
  await expect.poll(async () => (await counts(page)).all).toBe(loaded);
  await goTo(page, inside);

  const before = await counts(page);

  await goTo(page, outside);

  const beforeLater = await counts(page);

  await page.getByRole('button', { name: 'Add a pin' }).click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page
    .getByLabel('Date', { exact: true })
    .fill(`FROM ${dates.from} TO ${dates.to}`);
  await page.getByLabel('Coordinates').fill('-33.93, 18.42');

  // The reload after the save waits until the test releases it. The save writes its Pin to the cache
  // first, so the caption counts it before the reload answers. No timer decides this, so a slow
  // runner cannot end the wait early. `page.request` does not use this route.
  let reloadAnswered = false;
  let release!: () => void;
  const held = new Promise<void>(resolve => {
    release = resolve;
  });

  await page.route(
    url => url.pathname === '/data/pins',
    async route => {
      await held;
      reloadAnswered = true;
      await route.continue();
    }
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toHaveCount(0);
  // PIN-05: the toast names the polities of the Place over the span, whichever data holds them.
  await expect(page.getByText(/^Pin saved\. \S/)).toBeVisible();

  // The Pins list holds 10,000 Pins at most. The seed leaves room for 50 more Pins. The save tests
  // of other specs add Pins to the same Tree while this test runs, so the total is not exact. The
  // saved Pins of this test are exact, and the Pins of the other specs do not show in its window.
  await expect.poll(async () => savedPins(page, known, dates)).toBe(1);
  await expect
    .poll(async () => (await counts(page)).shown)
    .toBe(beforeLater.shown);
  await goTo(page, inside);
  await expect
    .poll(async () => (await counts(page)).shown)
    .toBe(before.shown + 1);
  expect(reloadAnswered).toBe(false);

  // The route stays on so that the handler's `route.continue()` runs after `release()`. A
  // `page.unroute` here makes it throw "Route is already handled!".
  release();
  await page.reload();
  await goTo(page, inside);
  await expect
    .poll(async () => (await counts(page)).shown)
    .toBe(before.shown + 1);
  expect(await savedPins(page, known, dates)).toBe(1);
});
