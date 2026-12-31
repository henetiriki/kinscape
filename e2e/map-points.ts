import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { settled } from '@ks/e2e/settled';
import { JOHANNESBURG } from '@ks/lib/design/samples.mts';

/** The click popup of a click on empty map. */
export const clickPopup = (page: Page) =>
  page.getByRole('dialog', { name: 'Add a pin here' });

/** The coordinates field of the "Add a pin" panel. */
export const coordinates = (page: Page) => page.getByLabel('Coordinates');

/**
 * The whole pixels from the bottom of the Precision box of a form to the top of another element.
 * The label alone names the map filter too, so the form scopes it.
 */
export const gapBelowPrecision = async (form: Locator, next: Locator) => {
  // The select reaches past its box, so the box is its parent.
  const box = (await form
    .getByLabel('Precision', { exact: true })
    .locator('xpath=..')
    .boundingBox())!;
  const below = (await next.boundingBox())!;

  return Math.round(below.y - (box.y + box.height));
};

/**
 * The wait for a draw of the Pins, after a page load or a zoom. A draw of about 10,000 Pins in
 * software WebGL can pass the 10 s `expect` limit of `ciLimits` on a busy runner.
 */
export const FIRST_DRAW = 20_000;

/**
 * The worker slot of the running test, 0 to 2. CI runs 3 workers; a local run can have more, and
 * a higher slot would move a date window before 1652 or a start point off the map. Copies of a
 * save test run side by side on one Tree, so each takes its own point, Pin or date window by slot.
 */
export const slot = () => test.info().parallelIndex % 3;

/**
 * The `property` of each feature that the map draws now in `layer`. After the data of a layer
 * changes, MapLibre can read an index of the old tile and throw. The next frame reads again.
 */
export const shownProperty = async (
  page: Page,
  layer: string,
  property: string
) => {
  await settled(page);
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const read = await page.waitForFunction(
    ([layerId, key]) => {
      const { kinscapeMap } = window as unknown as TestWindow;

      try {
        return {
          values: kinscapeMap
            .queryRenderedFeatures(undefined, { layers: [layerId] })
            .map(feature => feature.properties[key]),
        };
      } catch (error) {
        if (!String(error).includes('feature index out of bounds')) throw error;

        return null;
      }
    },
    [layer, property]
  );

  return (await read.jsonValue())!.values;
};

/** The event type of each Pin symbol that the map draws now. */
export const shownTypes = (page: Page) =>
  shownProperty(page, 'pins', 'eventType');

/** The count of the Pin symbols that the map draws now. */
export const drawnPins = async (page: Page) => (await shownTypes(page)).length;

/** The halo step of each uncertainty halo that the map draws now. */
export const shownHalos = (page: Page) =>
  shownProperty(page, 'pins-uncertainty', 'step');

/** Waits for the first draw of the Pins on the map: a Pin symbol or a count marker. */
export const waitForPins = (page: Page) =>
  expect
    .poll(
      async () => {
        // The markers first: `shownTypes` then waits for the symbols of the same groups.
        const markers = await page.locator('.maplibregl-marker').count();

        return markers + (await shownTypes(page)).length;
      },
      { timeout: FIRST_DRAW }
    )
    .toBeGreaterThan(0);

/** From this zoom each seeded Place stands alone: they are 44px apart or more (`scripts/seed-ci.mts`). */
export const PLACES_ZOOM = 6;

/** The map point under a page point. */
export const lngLatAt = (page: Page, at: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const { lat, lng } = map.unproject([x - left, y - top]);

    return { lat, lng };
  }, at);

/** Jumps to `zoom` and waits for the groups of Pins of that zoom. */
export const zoomPinsTo = async (page: Page, zoom: number) => {
  await page.evaluate(level => {
    (window as unknown as TestWindow).kinscapeMap.jumpTo({ zoom: level });
  }, zoom);
  // `settled` waits two frames, in which React gives the map the new groups, then for their tiles.
  await settled(page);
};

/** The start of the id of each seeded Pin (`scripts/seed-ci.mts`). */
const SEEDED_PIN = '01900000-0000-7000-c000-';

/**
 * Takes the seeded Pins out of each Pins response of `page`. A saved Pin closer than 40px to a
 * seeded Pin joins its group (EXP-08), and the map then draws no symbol for it.
 */
export const hideSeededPins = (page: Page) =>
  page.route('**/data/pins', async route => {
    const response = await route.fetch();
    const { pins, unmapped } = (await response.json()) as {
      pins: { id: string }[];
      unmapped: unknown[];
    };

    await route.fulfill({
      json: {
        pins: pins.filter(({ id }) => !id.startsWith(SEEDED_PIN)),
        unmapped,
      },
      response,
    });
  });

/** Moves the map centre by a fixed step, without animation. */
export const panMap = (page: Page) =>
  page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { lat, lng } = map.getCenter();

    map.jumpTo({ center: [lng + 0.2, lat - 0.1] });
  });

/** Zooms the map in by half a level, without animation. */
export const zoomMapIn = (page: Page) =>
  page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;

    map.jumpTo({ zoom: map.getZoom() + 0.5 });
  });

/**
 * Types the Map date, as the date field takes it. Before hydration the field has no Enter handler,
 * and hydration puts back the date of the first render. The map exists only after hydration, so
 * the helper waits for it. It does not wait for `settled`: some tests hold a load on purpose.
 */
export const goTo = async (page: Page, date: string) => {
  const field = page.getByRole('textbox', { name: 'Date shown' });

  await page.waitForFunction(() => 'kinscapeMap' in window);
  await field.fill(date);
  await field.press('Enter');
};

/** Opens the map and sets the Map date to `date`. */
export const openMapAt = async (page: Page, date: string) => {
  await page.goto('/');
  await goTo(page, date);
};

/** Answers the Tree reads with synthetic data, opens the map and sets the Map date to `date`. */
export const stubTree = async (
  page: Page,
  tree: { links?: unknown[]; people: unknown[]; pins: unknown[] },
  date: string
) => {
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: tree.pins, unmapped: [] } })
  );
  await page.route('**/data/people', route =>
    route.fulfill({ json: tree.people })
  );
  await page.route('**/data/parent-links', route =>
    route.fulfill({ json: tree.links ?? [] })
  );
  await openMapAt(page, date);
};

/** The free Pin that `pickPin` wants in the view of the map now, if the view has it. */
const freePin = (page: Page, fromEnd?: number) =>
  page.evaluate(wanted => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const free: { id: string; x: number; y: number }[] = [];
    const features = map.queryRenderedFeatures(undefined, { layers: ['pins'] });
    const want = wanted ?? 0;

    for (const feature of wanted === undefined
      ? features
      : features.reverse()) {
      if (free.length > want) {
        break;
      }

      const point = map.project(feature.geometry.coordinates);
      const [top1] = map.queryRenderedFeatures(point, { layers: ['pins'] });
      const x = left + point.x;
      const y = top + point.y;
      // A count marker, its fan or a card over the Pin would take the click instead.
      const covered =
        !document
          .elementFromPoint(x, y)
          ?.classList.contains('maplibregl-canvas') ||
        [...document.querySelectorAll('.maplibregl-marker')].some(marker => {
          const box = marker.getBoundingClientRect();

          return (
            x > box.left - 24 &&
            x < box.right + 24 &&
            y > box.top - 24 &&
            y < box.bottom + 24
          );
        });

      if (
        !covered &&
        point.x > window.innerWidth / 2 &&
        point.x < window.innerWidth - 60 &&
        point.y > 160 &&
        point.y < window.innerHeight - 300 &&
        top1
      ) {
        free.push({ id: top1.properties.id, x, y });
      }
    }

    return free[want];
  }, fromEnd);

/**
 * A Pin the click picks at its own point, away from the furniture: the page point to click and the
 * id the app reads from the click. If the first view has no such Pin, its Places are in groups
 * (EXP-08), so the map zooms in until each stands alone. `fromEnd` takes the free Pin that many
 * places from the end of the list, so a test that adds a Pin at its Place leaves the first Pin to
 * the other tests.
 */
export const pickPin = async (page: Page, fromEnd?: number) => {
  await waitForPins(page);

  let pin = await freePin(page, fromEnd);

  if (pin === undefined) {
    await zoomPinsTo(page, PLACES_ZOOM);
    // A busy runner can place the Pin symbols after the map reports that it has loaded.
    await expect(async () => {
      pin = await freePin(page, fromEnd);
      expect(pin, 'No Pin is in the free area').toBeDefined();
    }).toPass({ timeout: FIRST_DRAW });
  }

  return pin!;
};

/** Where the Pin is on the page now, from the map. */
export const pinPoint = async (page: Page, id: string) => {
  await settled(page);

  return page.evaluate(wanted => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const feature = map
      .queryRenderedFeatures(undefined, { layers: ['pins'] })
      .find(({ properties }) => properties.id === wanted)!;
    const point = map.project(feature.geometry.coordinates);

    return { x: left + point.x, y: top + point.y };
  }, id);
};

/**
 * Centres the map on `centre` at `zoom` and gives its page point. The jump is synchronous, so the
 * point holds when the call returns.
 */
export const centreOn = (page: Page, centre: [number, number], zoom: number) =>
  page.evaluate(
    ([at, level]) => {
      const { kinscapeMap: map } = window as unknown as TestWindow;

      map.jumpTo({ center: at, zoom: level });

      const { left, top } = map.getContainer().getBoundingClientRect();
      const { x, y } = map.project(at);

      return { x: left + x, y: top + y };
    },
    [centre, zoom] as const
  );

/**
 * Centres the map on Johannesburg and gives the page point of the city. A seeded Pin can lie under
 * it, so a test that needs empty map takes `emptyPoint` with `within`.
 */
export const johannesburg = (page: Page) =>
  centreOn(page, [JOHANNESBURG.longitude, JOHANNESBURG.latitude], 10);

/** The empty map point nearest the Johannesburg city point, out to 60 px. At zoom 10 that is about 4 km, so the rows still match the city's Polity. */
export const nearJohannesburg = async (page: Page) =>
  emptyPoint(page, await johannesburg(page), 0, 60);

/** Clicks the empty map point that `nearJohannesburg` gives. */
export const clickNearJohannesburg = async (page: Page) => {
  const city = await nearJohannesburg(page);

  await page.mouse.click(city.x, city.y);
};

/**
 * A point on the empty map, at least `away` px from `from`. The map canvas is the top element there,
 * so no count marker, fan, popup or card covers it, and no Pin symbol is within 24 px. With
 * `within`, the helper takes the point nearest to `from`, out to `within` px, on a 4 px grid.
 */
export const emptyPoint = async (
  page: Page,
  from: { x: number; y: number },
  away = 60,
  within?: number
) => {
  await settled(page);

  return page.evaluate(
    ({ away: distance, from: wanted, within: limit }) => {
      const { kinscapeMap: map } = window as unknown as TestWindow;
      const { left, top } = map.getContainer().getBoundingClientRect();
      const isEmpty = (x: number, y: number) =>
        document
          .elementFromPoint(x, y)
          ?.classList.contains('maplibregl-canvas') === true &&
        map.queryRenderedFeatures(
          [
            [x - left - 24, y - top - 24],
            [x - left + 24, y - top + 24],
          ],
          { layers: ['pins'] }
        ).length === 0;
      const gap = (point: { x: number; y: number }) =>
        Math.hypot(point.x - wanted.x, point.y - wanted.y);
      const gridPoints = () => {
        const points: { x: number; y: number }[] = [];

        for (let y = 100; y < window.innerHeight - 100; y += 20) {
          for (let x = 20; x < window.innerWidth - 20; x += 20) {
            points.push({ x, y });
          }
        }

        return points;
      };
      const nearPoints = (radius: number) => {
        const points: { x: number; y: number }[] = [];

        for (let dy = -radius; dy <= radius; dy += 4) {
          for (let dx = -radius; dx <= radius; dx += 4) {
            points.push({ x: wanted.x + dx, y: wanted.y + dy });
          }
        }

        return points
          .filter(point => gap(point) <= radius)
          .sort((a, b) => gap(a) - gap(b));
      };
      const candidates = limit === undefined ? gridPoints() : nearPoints(limit);
      const found = candidates.find(
        point => gap(point) >= distance && isEmpty(point.x, point.y)
      );

      if (found === undefined) {
        throw new Error('No empty point on the map');
      }

      return found;
    },
    { away, from, within }
  );
};

/** Clicks the map at `at` and waits for the popup that the click opens. */
export const clickToOpen = async (
  page: Page,
  at: { x: number; y: number },
  popup: Locator
) => {
  await page.mouse.click(at.x, at.y);
  await expect(popup).toBeVisible();
};

/** Clicks the empty map at a point at least `away` px from `from`, and gives the point. */
export const clickEmpty = async (
  page: Page,
  from: { x: number; y: number },
  away?: number
) => {
  const point = await emptyPoint(page, from, away);

  await page.mouse.click(point.x, point.y);

  return point;
};

/** The Polities of the features that the map draws now in `layer`, each once. */
export const politiesDrawnIn = async (page: Page, layer: string) => {
  await page.waitForFunction(() => 'kinscapeMap' in window);

  return page.evaluate(id => {
    const { kinscapeMap } = window as unknown as TestWindow;

    return [
      ...new Set(
        kinscapeMap
          .queryRenderedFeatures(undefined, { layers: [id] })
          .map(feature => String(feature.properties.polity))
      ),
    ];
  }, layer);
};

/** The count of Polities that the map fills now. A fill, not a label: label collision can hide a Polity's name at small viewports. */
export const drawnPolities = async (page: Page) =>
  (await politiesDrawnIn(page, 'polity-fills')).length;

/** The Map date field of the date dock. */
export const dateField = (page: Page) =>
  page.getByRole('textbox', { name: 'Date shown' });

/** Opens the map, waits until it settles, sets the precision to Day and gives the Map date slider. */
export const openOnDaySlider = async (page: Page) => {
  await page.goto('/');
  await settled(page);
  await page.getByRole('radio', { name: 'Day' }).click();

  return page.getByRole('slider', { name: 'Map date' });
};

/** Types a date in the date field and presses Enter. */
export const typeDate = async (page: Page, text: string) => {
  await dateField(page).fill(text);
  await dateField(page).press('Enter');
};

/** The URLs of the requests for the Polity boundary data, from now on. The array fills as requests go out. */
export const trackPolityRequests = (page: Page) => {
  const urls: string[] = [];

  page.on('request', request => {
    if (request.url().includes('/map/polities.geojson')) {
      urls.push(request.url());
    }
  });

  return urls;
};

/** Sets the Map date slider to each of `values` in turn, and gives the time of each redraw in ms. */
export const redrawTimes = async (page: Page, values: number[]) => {
  const input = page.getByRole('slider', { name: 'Map date' });
  // The load of the page can already have made redraw entries. Count only these steps.
  const base = await page.evaluate(
    () => performance.getEntriesByName('map-date-redraw').length
  );
  const times: number[] = [];

  for (const value of values) {
    await input.fill(String(value));
    await page.waitForFunction(
      count => performance.getEntriesByName('map-date-redraw').length >= count,
      base + times.length + 1
    );
    times.push(
      await page.evaluate(
        () => performance.getEntriesByName('map-date-redraw').at(-1)!.duration
      )
    );
  }

  console.log('redraw ms', times.map(t => Math.round(t)).join(' '));

  return times;
};
