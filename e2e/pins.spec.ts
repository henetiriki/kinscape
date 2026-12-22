import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

import type { TestWindow } from '@ks/e2e/types';

import { breakpointPx } from '@ks/design/tokens.generated.ts';
import {
  clickPopup,
  coordinates,
  emptyPoint,
  FIRST_DRAW,
  gapBelowPrecision,
  goTo,
  lngLatAt,
  panMap,
  pickPin,
  pinPoint,
  PLACES_ZOOM,
  shownHalos,
  shownTypes,
  slot,
  waitForPins,
  zoomMapIn,
  zoomPinsTo,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';

// The seed (scripts/seed-ci.mts) adds 9,950 Pins to the SYNTHETIC Tree of the Postgres that the
// CI `e2e-shard` and `e2e-perf` jobs and `npm run e2e:seeded` (fix and build runs) use. The memory adapters hold none,
// so playwright.config.ts leaves this file out there.

const SEEDED = 9_950;
// The save tests of pin-form.spec.ts, pin-edit.spec.ts, map-click.spec.ts and this file add one Pin
// each to the same Tree, and a repeat run adds one for each copy. After they run, a count reads up
// to 49 more. The seed leaves room for 50 more Pins.
const ALL = `(?:${Array.from({ length: 50 }, (_, n) => SEEDED + n).join('|')})`;

/** Opens the map at `date` and waits for the first draw of the Pins. */
const openWithPins = async (page: Page, date = '1950') => {
  await page.goto('/');
  await goTo(page, date);
  await waitForPins(page);
};

/** `openWithPins`, at a zoom where the map draws a symbol for each seeded Pin that is alone. */
const openWithSinglePins = async (page: Page, date?: string) => {
  await openWithPins(page, date);
  await zoomPinsTo(page, PLACES_ZOOM);
};

const hasImage = (page: Page, eventType: string) =>
  page.evaluate(
    id => (window as unknown as TestWindow).kinscapeMap.hasImage(id),
    `pin-${eventType}`
  );

const caption = (page: Page) =>
  page.getByText(/^\d+ of \d+ shown on this date$/);

// The tests use 1950: borders are mapped then, so no notice card covers the map.
// PIN-03
test('draws the Pins of the Map date, each with the glyph of its event type', async ({
  page,
}) => {
  await openWithSinglePins(page);

  const types = new Set(await shownTypes(page));

  expect(types.size).toBeGreaterThan(4);

  for (const type of types) {
    expect(EVENT_TYPES).toContain(type);
    await expect.poll(() => hasImage(page, type)).toBe(true);
  }
});

// PIN-03: a Pin comes and goes with the Map date.
test('the Pins row counts the Pins that the map shows on the Map date', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');
  await expect(caption(page)).toHaveText(new RegExp(`of ${ALL} shown`));
  await expect(caption(page)).not.toHaveText(
    new RegExp(`^0 of ${ALL} shown on this date$`)
  );
  // A seeded Point event of 2015 shows to 31 December 2020.
  await goTo(page, '2021');
  await expect(caption(page)).toHaveText(
    new RegExp(`^0 of ${ALL} shown on this date$`)
  );
  await expect.poll(async () => (await shownTypes(page)).length).toBe(0);
});

// MAP-02, PIN-03
test('switching the Pins row off hides every Pin, and on shows them again', async ({
  page,
}) => {
  await openWithSinglePins(page);

  const row = page.getByRole('checkbox', { name: 'Pins' });

  await row.uncheck();
  await expect.poll(async () => (await shownTypes(page)).length).toBe(0);
  await row.check();
  await expect
    .poll(async () => (await shownTypes(page)).length)
    .toBeGreaterThan(0);
});

// EXP-02: the seeded Pins are dated by year, so each shows a halo of the step `year`.
test('the halo row hides the halos only, and the Pins row hides them too', async ({
  page,
}) => {
  await openWithSinglePins(page);
  await expect
    .poll(async () => (await shownHalos(page)).length, { timeout: FIRST_DRAW })
    .toBeGreaterThan(0);
  expect(new Set(await shownHalos(page))).toEqual(new Set(['year']));

  const halos = page.getByRole('checkbox', { name: 'Uncertainty halos' });

  await halos.uncheck();
  await expect.poll(async () => (await shownHalos(page)).length).toBe(0);
  expect((await shownTypes(page)).length).toBeGreaterThan(0);
  await halos.check();
  await expect
    .poll(async () => (await shownHalos(page)).length)
    .toBeGreaterThan(0);
  await page.getByRole('checkbox', { name: 'Pins' }).uncheck();
  await expect.poll(async () => (await shownHalos(page)).length).toBe(0);
});

const popup = (page: Page) =>
  page.getByRole(
    page.viewportSize()!.width <= breakpointPx['phone-width']
      ? 'group'
      : 'dialog',
    {
      name: 'Pin details',
    }
  );

/** Opens the map at 1950 and gives the Pin that a click picks, with its popup open. */
const openPinPopup = async (page: Page) => {
  await page.goto('/');
  await goTo(page, '1950');

  const pin = await pickPin(page);

  await page.mouse.click(pin.x, pin.y);
  await expect(popup(page)).toBeVisible();

  return pin;
};

/** The rows of the chain after the details load: one name or more, or the line that says no boundary is known. */
const chainRows = (page: Page) =>
  popup(page)
    .getByRole('listitem')
    .or(popup(page).getByText('No boundary known on this date'))
    .first();

// PIN-02: no request for the details before a click, then one for that Pin.
test('a click on a Pin opens its popup, and asks for its details once', async ({
  page,
}) => {
  const detailRequests: string[] = [];

  page.on('request', request => {
    if (/\/data\/pins\/[^/]+$/.test(request.url())) {
      detailRequests.push(request.url());
    }
  });
  await page.goto('/');
  await goTo(page, '1950');

  const pin = await pickPin(page);

  expect(detailRequests).toHaveLength(0);
  await page.mouse.click(pin.x, pin.y);
  await expect(popup(page).getByRole('heading', { level: 3 })).toBeVisible();
  await expect(popup(page).getByText('Address as recorded')).toBeVisible();
  // PIN-05: the rows come with the details, so no bar stays where they are.
  await expect(chainRows(page)).toBeVisible();
  await expect(popup(page).getByTestId('loading-bar')).toHaveCount(0);
  await expect(
    popup(page).getByText(/^(From|Between|In|On|About)/)
  ).toBeVisible();
  await expect(
    popup(page).getByRole('button', { name: 'Add a pin here' })
  ).toBeVisible();
  expect(detailRequests).toHaveLength(1);
  expect(detailRequests[0]).toContain(pin.id);
});

/** The count of all markers and Pin symbols, and the least distance between two of them in px. */
const drawnGroups = (page: Page) =>
  page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const points: { x: number; y: number }[] = [];
    let total = 0;

    for (const marker of document.querySelectorAll('.maplibregl-marker')) {
      const name =
        marker
          .querySelector('[aria-label*=" Pin"]')
          ?.getAttribute('aria-label') ?? '';

      // The count is the word before "Pin". A marker with no name yet counts 0.
      total += Number(name.split(' Pin')[0].split(' ').at(-1));

      // The ocean group stays apart from the groups (EXP-08).
      if (name !== '' && !name.startsWith('No known place')) {
        const box = marker.getBoundingClientRect();

        points.push({
          x: box.left + box.width / 2 - left,
          y: box.top + box.height / 2 - top,
        });
      }
    }

    // The filter of the `pins` layer keeps the Places that show one Pin, in view or not.
    const filtered = map as unknown as {
      getFilter: (
        layer: string
      ) => [string, unknown, [string, unknown, [string, string[]]]];
    };
    const [, , [, , [, single]]] = filtered.getFilter('pins');

    total += single.length;
    points.push(
      ...single.map(key =>
        map.project(key.split(',').map(Number) as [number, number])
      )
    );

    const closest = Math.min(
      ...points.flatMap((a, index) =>
        points.slice(index + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y))
      )
    );

    return { closest, total };
  });

// EXP-08, at three zooms and dates. No save test uses these years.
test('draws no two markers or Pins closer than 40px, and counts each shown Pin', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1730');
  await waitForPins(page);

  const first = await page.evaluate(() =>
    (window as unknown as TestWindow).kinscapeMap.getZoom()
  );

  for (const [date, zoom] of [
    ['1730', first],
    ['1830', PLACES_ZOOM],
    ['2012', 8],
  ] as const) {
    await goTo(page, date);
    await zoomPinsTo(page, zoom);

    const shown = Number(/^\d+/.exec(await caption(page).innerText())![0]);

    expect(shown).toBeGreaterThan(0);
    await expect.poll(async () => (await drawnGroups(page)).total).toBe(shown);
    // MapLibre puts each marker on a whole pixel, so a distance of 40px can read 2px less.
    expect((await drawnGroups(page)).closest).toBeGreaterThanOrEqual(38);
  }
});

// PIN-02: the popup stays at its Pin.
test('the popup stays at its Pin after a pan and after a zoom', async ({
  page,
}) => {
  const pin = await openPinPopup(page);

  // The popup's right edge sits 32 px left of the Pin (`space.inset.2xl`).
  const gap = async () => {
    const box = (await popup(page).boundingBox())!;
    const now = await pinPoint(page, pin.id);

    return { dx: now.x - (box.x + box.width), now };
  };

  expect((await gap()).dx).toBeCloseTo(32, 0);

  await panMap(page);
  await expect.poll(async () => (await gap()).dx).toBeCloseTo(32, 0);
  await zoomMapIn(page);
  await expect.poll(async () => (await gap()).dx).toBeCloseTo(32, 0);
});

// PIN-02
test('Close, Esc and a click on empty map close the popup', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');

  const pin = await pickPin(page);
  const open = async () => {
    await page.mouse.click(pin.x, pin.y);
    await expect(popup(page)).toBeVisible();
  };

  await open();
  await popup(page).getByRole('button', { name: 'Close' }).click();
  await expect(popup(page)).toBeHidden();
  await open();
  await page.keyboard.press('Escape');
  await expect(popup(page)).toBeHidden();
  await open();
  const empty = await emptyPoint(page, pin);

  await page.mouse.click(empty.x, empty.y);
  await expect(popup(page)).toBeHidden();
});

// PIN-01: an empty click closes the Pin popup and opens the click popup.
test('a click on empty map after a Pin popup closes it and opens the click popup', async ({
  page,
}) => {
  const pin = await openPinPopup(page);

  const empty = await emptyPoint(page, pin);

  await page.mouse.click(empty.x, empty.y);
  await expect(popup(page)).toBeHidden();
  await expect(clickPopup(page)).toBeVisible();
});

// PIN-01: a Pin click opens the Pin popup, not the click popup.
test('a click on a Pin opens its popup and not the click popup', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');

  const pin = await pickPin(page);
  const empty = await emptyPoint(page, pin);

  await page.mouse.click(empty.x, empty.y);
  await expect(clickPopup(page)).toBeVisible();
  await page.mouse.click(pin.x, pin.y);
  await expect(popup(page)).toBeVisible();
  // The Pin popup hides the click popup. After Close, a click popup that stayed open would show.
  await popup(page).getByRole('button', { name: 'Close' }).click();
  await expect(popup(page)).toBeHidden();
  await expect(clickPopup(page)).toHaveCount(0);
});

// PIN-01: with the panel open, a Pin click opens the Pin popup and keeps the coordinates.
test('with the panel open, a click on a Pin keeps the coordinates', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');

  // The popup sits left of its point, so a point near the left edge puts it off the page.
  const empty = await emptyPoint(page, { x: 0, y: 0 }, 800);

  await page.mouse.click(empty.x, empty.y);
  await clickPopup(page)
    .getByRole('button', { name: 'Add a pin here' })
    .click();
  await expect(coordinates(page)).toHaveValue(/^-?\d+\.\d{6}, -?\d+\.\d{6}$/);

  const before = await coordinates(page).inputValue();
  const pin = await pickPin(page);

  await page.mouse.click(pin.x, pin.y);
  await expect(popup(page)).toBeVisible();
  await expect(coordinates(page)).toHaveValue(before);
});

// PIN-01, PIN-06: "Add a pin here" fixes the Place, and a save joins the Place.
test('"Add a pin here" saves a Pin at the Place of the Pin', async ({
  page,
}) => {
  // Each repeat has its own year (1950 to 1959). The Pin that a copy saves shows only in its year,
  // so the next repeat does not find the Place of that Pin turned into a count marker.
  const year = String(1950 + test.info().repeatEachIndex);

  await page.goto('/');
  await goTo(page, year);

  // The slot-th free Pin from the end: the Place of this Pin becomes a count marker, so the other
  // tests and the copies of this test side by side keep their Pins.
  const pin = await pickPin(page, slot());

  await page.mouse.click(pin.x, pin.y);
  await popup(page).getByRole('heading', { level: 3 }).waitFor();
  await popup(page).getByRole('button', { name: 'Add a pin here' }).click();
  await expect(popup(page)).toBeHidden();
  await expect(coordinates(page)).toBeDisabled();
  await expect(coordinates(page)).toHaveValue(/^-?\d+\.\d{6}, -?\d+\.\d{6}$/);
  // The map has a Precision filter too, so the label alone names two elements.
  await expect(
    page.getByRole('form', { name: 'Add a pin' }).getByLabel('Precision')
  ).toBeDisabled();
  expect(
    await gapBelowPrecision(
      page.getByRole('form', { name: 'Add a pin' }),
      page.getByText('This is the precision of the Place.')
    )
  ).toBe(8);

  const pinsData = async () =>
    (
      (await (await page.request.get('/data/pins')).json()) as {
        pins: { id: string; placeId: string }[];
      }
    ).pins;
  // The Pins at the Place of the picked Pin. Only this test saves a Pin at that Place.
  const atPlace = async () => {
    const all = await pinsData();
    const { placeId } = all.find(({ id }) => id === pin.id)!;

    return all.filter(other => other.placeId === placeId).length;
  };
  const before = await atPlace();

  // The list opens when the user types, not on a click. Each Pin of a seeded Person has a Place. A
  // Pin with no Place takes the Place of the new Pin (PIN-10), and the count then rises by 2.
  await page.getByRole('combobox', { name: 'Person' }).fill('Seed1');
  // The Event type select has options too, so the pick names the Person list.
  await page
    .getByRole('listbox', { name: 'People' })
    .getByRole('option')
    .first()
    .click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill(year);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toBeHidden();
  // The Pin joins the Place, so the save adds no Place for it.
  await expect.poll(atPlace).toBe(before + 1);
  // The Pin was alone at its point, so the two Pins of the Place now show one marker with 2.
  await expect
    .poll(() =>
      page.evaluate(
        ({ x, y }) =>
          [...document.querySelectorAll('.maplibregl-marker')]
            .filter(marker => {
              const box = marker.getBoundingClientRect();

              return (
                Math.hypot(
                  box.left + box.width / 2 - x,
                  box.top + box.height / 2 - y
                ) < 24
              );
            })
            .map(marker => marker.textContent),
        { x: pin.x, y: pin.y }
      )
    )
    .toEqual(['2']);
});

// PIN-02, MAP-02: the Pins row hides the Pin, so the popup closes.
test('switching the Pins row off closes the popup', async ({ page }) => {
  await openPinPopup(page);
  await page.getByRole('checkbox', { name: 'Pins' }).uncheck();
  await expect(popup(page)).toBeHidden();
});

// PIN-02: the Map date hides the Pin, so the popup closes.
test('a Map date that hides the Pin closes its popup', async ({ page }) => {
  await openPinPopup(page);
  await goTo(page, '2020');
  await expect(popup(page)).toBeHidden();
});

/** The page point and the count of the marker of one Place that is nearest to the map centre. */
const middleMarker = (page: Page) =>
  page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const middle = map.project(map.getCenter());
    const gap = ({ x, y }: { x: number; y: number }) =>
      Math.hypot(x - left - middle.x, y - top - middle.y);
    const [nearest] = [...document.querySelectorAll('.maplibregl-marker')]
      .flatMap(marker => {
        const name = marker
          .querySelector('[aria-label$=" Pins"]')
          ?.getAttribute('aria-label');
        const count = /^(\d+) Pins$/.exec(name ?? '')?.[1];
        const box = marker.getBoundingClientRect();

        return count === undefined
          ? []
          : [
              {
                count: Number(count),
                x: box.left + box.width / 2,
                y: box.top + box.height / 2,
              },
            ];
      })
      .sort((a, b) => gap(a) - gap(b));

    if (nearest === undefined) {
      throw new Error('No count marker of one Place is on the map');
    }

    return nearest;
  });

/**
 * Zooms in until each Place stands alone, and centres the count marker of one Place, away from the
 * furniture. The seed puts 20 Pins on each Place, so some Places show two or more on a Map date.
 * The zoom is one level past `PLACES_ZOOM`: the next marker is then past the fan, so the pointer
 * is over no other marker when the fan folds.
 */
const pickMarker = async (page: Page) => {
  await waitForPins(page);
  await zoomPinsTo(page, PLACES_ZOOM + 1);

  const { lat, lng } = await lngLatAt(page, await middleMarker(page));

  await page.evaluate(
    center => {
      (window as unknown as TestWindow).kinscapeMap.jumpTo({ center });
    },
    [lng, lat] as [number, number]
  );
  await settled(page);

  return middleMarker(page);
};

/** The Pins of the open fan. */
const fanPins = (page: Page) =>
  page.locator(
    '.maplibregl-marker button:not([aria-label$=" Pins"]):not([aria-label$=", zoom in"])'
  );

// PIN-06: one marker with the count; hover fans the Pins out and leaving folds them.
test('a count marker fans its Pins out on hover and folds them when the pointer leaves', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');

  const marker = await pickMarker(page);

  expect(marker.count).toBeGreaterThan(1);
  await expect(
    page.getByRole('button', { name: `${marker.count} Pins` }).first()
  ).toBeVisible();
  await page.mouse.move(marker.x, marker.y);
  await expect(fanPins(page)).toHaveCount(marker.count);

  // #863 D6: the event type and the date reading of the popup.
  for (const name of await fanPins(page).evaluateAll(pins =>
    pins.map(pin => pin.getAttribute('aria-label'))
  )) {
    expect(name).toMatch(
      /^[A-Z][a-z]+, (in|on|from|about|before|after|between|calculated as|estimated as) /
    );
  }

  const away = await emptyPoint(page, marker, 200);

  await page.mouse.move(away.x, away.y);
  await expect(fanPins(page)).toHaveCount(0);
});

// PIN-02, #863 D4: a fan Pin opens its popup; the marker shows the ring until the popup closes.
test('a fan Pin opens its popup, and its marker shows the ring until the popup closes', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1950');

  const marker = await pickMarker(page);

  await page.mouse.move(marker.x, marker.y);
  await fanPins(page).first().click();
  await expect(popup(page)).toBeVisible();
  await expect(fanPins(page)).toHaveCount(0);
  await expect(page.locator('.maplibregl-marker [data-ring]')).toHaveCount(1);

  await popup(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.maplibregl-marker [data-ring]')).toHaveCount(0);
});

// NFR-05: a tap is a map `click`; the sheet has no "Add a pin here".
test.describe('on a phone', () => {
  test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

  test('a tap on a Pin opens the details in the date sheet, with no "Add a pin here"', async ({
    page,
  }) => {
    await page.goto('/');
    // The seeded Point events show 5 years either side of their date. At 1950 a count marker covers
    // each lone Pin of the small free phone area. At 2020 only the 2015 events show, and borders are mapped.
    await goTo(page, '2020');

    const pin = await pickPin(page);

    await page.touchscreen.tap(pin.x, pin.y);
    await expect(popup(page).getByRole('heading', { level: 3 })).toBeVisible();
    // PIN-05: the rows sit in the Map date sheet.
    await expect(
      page
        .getByRole('region', { name: 'Map date' })
        .getByRole('group', { name: 'Pin details' })
    ).toBeVisible();
    await expect(chainRows(page)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Add a pin here' })
    ).toHaveCount(0);
  });

  // NFR-05: the X closes the popup and folds the sheet back to the date stepper.
  test('Close in the sheet closes the popup and folds the sheet to 128px', async ({
    page,
  }) => {
    await page.goto('/');
    await goTo(page, '2020');

    const pin = await pickPin(page);
    const sheet = page.getByRole('region', { name: 'Map date' });
    const height = async () => (await sheet.boundingBox())!.height;

    await page.touchscreen.tap(pin.x, pin.y);
    await expect(popup(page).getByRole('heading', { level: 3 })).toBeVisible();
    await expect.poll(height).toBeGreaterThan(128);
    await sheet.getByRole('button', { name: 'Close' }).tap();
    await expect(sheet.getByRole('group', { name: 'Pin details' })).toHaveCount(
      0
    );
    await expect.poll(height).toBe(128);
  });

  // PIN-06: the first tap fans the Pins out, a tap elsewhere folds them, and a tap on a Pin opens it.
  test('a tap fans a count marker out, a tap elsewhere folds it, and a tap on a Pin opens it', async ({
    page,
  }) => {
    await page.goto('/');
    await goTo(page, '1950');

    const marker = await pickMarker(page);

    await page.touchscreen.tap(marker.x, marker.y);
    await expect(fanPins(page).first()).toBeVisible();
    const away = await emptyPoint(page, marker, 120);

    await page.touchscreen.tap(away.x, away.y);
    await expect(fanPins(page)).toHaveCount(0);

    // MAP-07: the tap on empty map set a point and expanded the sheet, and the credits line rose over
    // the markers. The grabber collapses the sheet; the map then moves to its old place, so wait for a marker to stay still.
    // Tap the grabber: a click leaves a mouse over the marker, and its hover opens the fan.
    await page.getByRole('button', { name: 'Expand the sheet' }).tap();

    let again = await middleMarker(page);

    await expect
      .poll(async () => {
        const next = await middleMarker(page);
        const still = next.x === again.x && next.y === again.y;

        again = next;

        return still;
      })
      .toBe(true);
    await page.touchscreen.tap(again.x, again.y);
    // `boundingBox` gives null for a fan Pin that the map does not show yet.
    await expect(fanPins(page).first()).toBeVisible();

    const pin = (await fanPins(page).first().boundingBox())!;

    await page.touchscreen.tap(pin.x + pin.width / 2, pin.y + pin.height / 2);
    await expect(popup(page).getByRole('heading', { level: 3 })).toBeVisible();
    await expect(fanPins(page)).toHaveCount(0);
  });
});

// NFR-01: about 10,000 Pins, 20 steps of the Map date by a day, each redraw under 2500 ms (software WebGL on CI).
test(
  'each redraw with about 10,000 Pins stays under 2500 ms and asks for the Pins once',
  { tag: '@perf' },
  async ({ page }) => {
    const pinRequests: string[] = [];

    page.on('request', request => {
      if (request.url().includes('/data/pins')) {
        pinRequests.push(request.url());
      }
    });
    await page.goto('/');
    await settled(page);
    await page.getByRole('radio', { name: 'Day' }).click();
    await goTo(page, '1950-01-01');
    // The first view stays: it draws every Pin in groups, the most work of a redraw.
    await waitForPins(page);

    const input = page.getByRole('slider', { name: 'Map date' });
    const start = Number(await input.inputValue());
    // The map load, the Pins load and `goTo` already made redraw entries. Count only the steps.
    const base = await page.evaluate(
      () => performance.getEntriesByName('map-date-redraw').length
    );
    const times: number[] = [];

    for (let step = 1; step <= 20; step++) {
      await input.fill(String(start + step));
      await page.waitForFunction(
        count =>
          performance.getEntriesByName('map-date-redraw').length >= count,
        base + step
      );
      times.push(
        await page.evaluate(
          () => performance.getEntriesByName('map-date-redraw').at(-1)!.duration
        )
      );
    }

    console.log('redraw ms', times.map(t => Math.round(t)).join(' '));
    expect(Math.max(...times)).toBeLessThan(2500);
    expect(pinRequests).toHaveLength(1);
  }
);

// The id of the `n`th seeded Person (`scripts/seed-ci.mts`). The first 10 own the seeded Pins.
const seededPerson = (n: number) =>
  `01900000-0000-7000-a000-${n.toString(16).padStart(12, '0')}`;

// NFR-01, EXP-03: a branch change over 2,000 synthetic Persons and 4,000 links, with the seeded Pins.
test(
  'a pick of a branch redraws about 10,000 Pins under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    const people = Array.from({ length: 2000 }, (_, n) => ({
      born: '',
      bornReading: '',
      deceased: false,
      died: '',
      diedReading: '',
      givenNames: `Seed${n}`,
      id: seededPerson(n),
      maidenName: '',
      surname: 'Synthseed',
      variants: [],
    }));
    // A line of 1,999 links, 1,998 links that skip one Person and 3 links from the first Person.
    const link = (parent: number, child: number) => ({
      childId: seededPerson(child),
      parentId: seededPerson(parent),
    });
    const links = [
      ...Array.from({ length: 1999 }, (_, n) => link(n, n + 1)),
      ...Array.from({ length: 1998 }, (_, n) => link(n, n + 2)),
      link(0, 1997),
      link(0, 1998),
      link(0, 1999),
    ];

    await page.route('**/data/people', route =>
      route.fulfill({ json: people })
    );
    await page.route('**/data/parent-links', route =>
      route.fulfill({ json: links })
    );
    await openWithPins(page, '1950-01-01');
    await page.getByRole('tab', { name: /^Filters/ }).click();
    await expect(page.getByLabel('Branch')).toBeEnabled();
    await page.getByLabel('Branch').selectOption({ label: 'Descendants of…' });
    // The direction change is a filter change too. Wait for its measure, so the next one is the pick.
    await page.waitForFunction(
      () => performance.getEntriesByName('filter-redraw').length >= 1
    );

    const base = await page.evaluate(
      () => performance.getEntriesByName('filter-redraw').length
    );

    await page
      .getByRole('combobox', { exact: true, name: 'Descendants of' })
      .selectOption({ value: seededPerson(0) });
    await page.waitForFunction(
      count => performance.getEntriesByName('filter-redraw').length > count,
      base
    );

    const time = await page.evaluate(
      () => performance.getEntriesByName('filter-redraw').at(-1)!.duration
    );

    console.log('filter redraw ms', Math.round(time));
    expect(time).toBeLessThan(2500);
    await waitForPins(page);
  }
);

// NFR-04: the seeded Tree holds 2,000 Persons and about 10,000 Pins. The export starts and ends well inside 10 s.
test(
  'the export of about 10,000 Pins and 2,000 Persons arrives within 10 s with every record',
  { tag: '@perf' },
  async ({ page }) => {
    await page.goto('/');
    await settled(page);

    const started = Date.now();
    const response = await page.request.get('/data/export');
    const body = new Uint8Array(await response.body());
    const seconds = (Date.now() - started) / 1000;
    const files = unzipSync(body);
    const tree = JSON.parse(strFromU8(files['tree.json'])) as {
      persons: unknown[];
      pins: unknown[];
    };
    const geojson = JSON.parse(strFromU8(files['pins.geojson'])) as {
      features: unknown[];
    };

    console.log('export s', seconds.toFixed(1));
    expect(response.status()).toBe(200);
    expect(seconds).toBeLessThan(10);
    // Other e2e tests add Persons to the same Tree.
    expect(tree.persons.length).toBeGreaterThanOrEqual(2000);
    expect(tree.pins.length).toBeGreaterThanOrEqual(SEEDED);
    expect(geojson.features).toHaveLength(tree.pins.length);
  }
);

// NFR-01, EXP-01: a pick of the Event window rebuilds the Pins source of about 10,000 Pins.
test(
  'a pick of 25 years redraws about 10,000 Pins under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    await openWithPins(page, '1950-01-01');
    await page.getByRole('radio', { exact: true, name: '25' }).click();
    await page.waitForFunction(
      () => performance.getEntriesByName('event-window-redraw').length >= 1
    );

    const time = await page.evaluate(
      () => performance.getEntriesByName('event-window-redraw').at(-1)!.duration
    );

    console.log('event window redraw ms', Math.round(time));
    expect(time).toBeLessThan(2500);
  }
);
