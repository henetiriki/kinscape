import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  clickPopup,
  coordinates,
  emptyPoint,
  goTo,
  johannesburg,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// PIN-01, NFR-05: a click on empty map opens the click popup; "Add a pin here" opens the panel with
// the point. The tests use 1950, as `pins.spec.ts` does. MAP-07: the popup and the phone sheet show
// the Polity at the point on the Map date.

const addHere = (page: Page) =>
  clickPopup(page).getByRole('button', { exact: true, name: 'Add a pin here' });
const addButton = (page: Page) =>
  page.getByRole('button', { exact: true, name: 'Add a pin' });
/** The text that the popup and the field show for the map point under a page point. */
const textAt = (page: Page, at: { x: number; y: number }) =>
  page.evaluate(({ x, y }) => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { left, top } = map.getContainer().getBoundingClientRect();
    const { lat, lng } = map.unproject([x - left, y - top]);

    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  }, at);

/** The point on the page of the dot minus the point on the page of the map position of `at`. */
const dotOffset = (page: Page, at: { x: number; y: number }) =>
  page.evaluate(
    ({ x, y }) => {
      const { kinscapeMap: map } = window as unknown as TestWindow;
      const { left, top } = map.getContainer().getBoundingClientRect();
      const lngLat = (
        window as unknown as { clicked?: ReturnType<typeof map.unproject> }
      ).clicked;
      const target = lngLat ?? map.unproject([x - left, y - top]);

      (window as unknown as { clicked?: typeof target }).clicked = target;

      const projected = map.project(target);
      const box = document
        .querySelector('[data-testid="click-dot"]')!
        .getBoundingClientRect();

      return {
        x: box.left + box.width / 2 - (left + projected.x),
        y: box.top + box.height / 2 - (top + projected.y),
      };
    },
    { x: at.x, y: at.y }
  );

const start = async (page: Page) => {
  await page.goto('/');
  await goTo(page, '1950');
  await page.waitForFunction(() => 'kinscapeMap' in window);

  // The popup sits left of its point, so a point near the left edge puts it off the page.
  return emptyPoint(page, { x: 0, y: 0 }, 800);
};

test('a click on empty map opens the popup with the point, and a second click moves it', async ({
  page,
}) => {
  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await expect(clickPopup(page)).toBeVisible();
  await expect(clickPopup(page)).toContainText(await textAt(page, first));

  const second = await emptyPoint(page, first, 120);

  await page.mouse.click(second.x, second.y);
  await expect(clickPopup(page)).toHaveCount(1);
  await expect(clickPopup(page)).toContainText(await textAt(page, second));
});

test('the popup stays at its point after a pan and after a zoom', async ({
  page,
}) => {
  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await expect(clickPopup(page)).toBeVisible();

  const before = await dotOffset(page, first);

  await page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;
    const { lat, lng } = map.getCenter();

    map.jumpTo({ center: [lng + 0.2, lat - 0.1] });
  });
  await expect
    .poll(async () => (await dotOffset(page, first)).x)
    .toBeCloseTo(before.x, 0);
  await page.evaluate(() => {
    const { kinscapeMap: map } = window as unknown as TestWindow;

    map.jumpTo({ zoom: map.getZoom() + 0.5 });
  });
  await expect
    .poll(async () => (await dotOffset(page, first)).y)
    .toBeCloseTo(before.y, 0);
});

test('Close and Esc close the popup', async ({ page }) => {
  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await clickPopup(page).getByRole('button', { name: 'Close' }).click();
  await expect(clickPopup(page)).toBeHidden();
  await page.mouse.click(first.x, first.y);
  await expect(clickPopup(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(clickPopup(page)).toBeHidden();
});

test('"Add a pin here" opens the panel with the point, and a click with the panel open changes the point and opens no popup', async ({
  page,
}) => {
  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await addHere(page).click();
  await expect(clickPopup(page)).toHaveCount(0);
  await expect(coordinates(page)).toHaveValue(await textAt(page, first));

  const second = await emptyPoint(page, first, 120);

  await page.mouse.click(second.x, second.y);
  await expect(coordinates(page)).toHaveValue(await textAt(page, second));
  await expect(clickPopup(page)).toHaveCount(0);
});

test('"Add a pin" with the popup open closes it and opens the panel empty', async ({
  page,
}) => {
  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await expect(clickPopup(page)).toBeVisible();
  await addButton(page).click();
  await expect(clickPopup(page)).toHaveCount(0);
  await expect(coordinates(page)).toHaveValue('');
});

// D7 A: the save puts the Pin on the clicked point.
test('a saved Pin sits on the clicked point', async ({ page }) => {
  const family = `Synth${crypto.randomUUID().slice(0, 8)}`;

  await page.goto('/people/new');
  await settled(page);
  await page.getByLabel('Given names').fill('Ana');
  await page.getByLabel('Surname').fill(family);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(url => url.pathname === '/people');

  const first = await start(page);

  await page.mouse.click(first.x, first.y);
  await addHere(page).click();
  await page.getByRole('combobox', { name: 'Person' }).fill(family);
  await page.getByRole('option').filter({ hasText: family }).click();
  await page.getByLabel('Event type').selectOption('residence');
  await page.getByLabel('Date', { exact: true }).fill('FROM 1940 TO 1960');
  await page.getByLabel('Place name').fill('Rietfontein');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('form', { name: 'Add a pin' })).toHaveCount(0);

  // No other Pin is within 24 px of the point, so a Pin under it is the new one.
  await expect
    .poll(() =>
      page.evaluate(
        ({ x, y }) => {
          const { kinscapeMap: map } = window as unknown as TestWindow;
          const { left, top } = map.getContainer().getBoundingClientRect();

          return map.queryRenderedFeatures(
            [
              [x - left - 12, y - top - 12],
              [x - left + 12, y - top + 12],
            ],
            { layers: ['pins'] }
          ).length;
        },
        { x: first.x, y: first.y }
      )
    )
    .toBeGreaterThan(0);

  // EXP-04: the popup of the saved Pin shows the new Place name.
  await page.mouse.click(first.x, first.y);

  const popup = page.getByRole('dialog', { name: 'Pin details' });

  await expect(popup.getByText('Rietfontein', { exact: true })).toBeVisible();

  // EXP-04: the Place line opens the dialog, and a save renames the Place in the popup.
  await popup.getByRole('button', { exact: true, name: 'Rietfontein' }).click();

  const names = page.getByRole('dialog', { name: 'Place names' });

  await expect(popup).toHaveCount(0);
  await names.getByLabel('Name').fill('Rietfontein Farm');
  await names.getByRole('button', { name: 'Save' }).click();
  await expect(names).toHaveCount(0);
  await expect(
    popup.getByText('Rietfontein Farm', { exact: true })
  ).toBeVisible();
});

const loadingBar = (page: Page) => clickPopup(page).getByTestId('loading-bar');

/** Opens the map on `date`, centres it on Johannesburg and gives the empty point nearest the city. */
const atJohannesburg = async (page: Page, date: string) => {
  await page.goto('/');
  await goTo(page, date);

  return emptyPoint(page, await johannesburg(page), 0, 60);
};

// MAP-07
test('a click at Johannesburg on 1950-01-01 shows Transvaal before the line about the panel', async ({
  page,
}) => {
  const city = await atJohannesburg(page, '1950');

  await page.mouse.click(city.x, city.y);
  await expect(clickPopup(page)).toContainText(
    /Transvaal[\s\S]*The panel opens with this point filled in\./
  );
});

test('a click at Johannesburg on 1850-01-01 says that no boundary is known and still offers "Add a pin here"', async ({
  page,
}) => {
  const city = await atJohannesburg(page, '1850');

  await page.mouse.click(city.x, city.y);
  await expect(clickPopup(page)).toContainText(
    'No boundary known on this date'
  );
  await expect(addHere(page)).toBeVisible();
});

// MAP-07: Johannesburg was Transvaal to 1994-04-26, then Pretoria-Witwatersrand-Vereeniging, then Gauteng from 1995-07-03.
test('the rows follow the Map date while the popup is open', async ({
  page,
}) => {
  const epoch = Date.UTC(1652, 0, 1);
  const dayOf = (iso: string) => (Date.parse(iso) - epoch) / 86_400_000;

  await page.goto('/');
  await settled(page);
  await page.getByRole('radio', { name: 'Day' }).click();

  const slider = page.getByRole('slider', { name: 'Map date' });

  await slider.fill(String(dayOf('1994-04-26')));
  await page.waitForFunction(() => 'kinscapeMap' in window);

  const city = await emptyPoint(page, await johannesburg(page), 0, 60);

  await page.mouse.click(city.x, city.y);
  await expect(clickPopup(page)).toContainText('Transvaal');
  await slider.fill(String(dayOf('1994-04-27')));
  await expect(clickPopup(page)).toContainText(
    'Pretoria-Witwatersrand-Vereeniging'
  );
  await slider.fill(String(dayOf('1995-07-03')));
  await expect(clickPopup(page)).toContainText('Gauteng');
});

test('the rows show the loading bar until the Polities load', async ({
  page,
}) => {
  let release = () => {};
  const held = new Promise<void>(resolve => {
    release = resolve;
  });

  await page.route('**/data/polities*', async route => {
    await held;
    await route.continue();
  });

  // `emptyPoint` waits for `settled`, which the held load never allows.
  await page.goto('/');
  await goTo(page, '1950');

  const city = await johannesburg(page);

  await page.mouse.click(city.x, city.y);
  await expect(loadingBar(page)).toBeVisible();
  release();
  await expect(clickPopup(page)).toContainText('Transvaal');
  await expect(loadingBar(page)).toHaveCount(0);
});

test('a failed load of the Polities leaves the popup with no rows and no bar', async ({
  page,
}) => {
  await page.route('**/data/polities*', route => route.abort());

  const city = await atJohannesburg(page, '1950');

  await page.mouse.click(city.x, city.y);
  await expect(clickPopup(page)).toBeVisible();
  await expect(loadingBar(page)).toHaveCount(0);
  await expect(clickPopup(page)).not.toContainText(
    'No boundary known on this date'
  );
  await expect(addHere(page)).toBeVisible();
});

// NFR-05, MAP-07
test.describe('on a phone', () => {
  test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

  test('a tap on empty map shows the point in the Map date sheet, Close clears it and a new tap shows the new point', async ({
    page,
  }) => {
    const city = await atJohannesburg(page, '1950');
    const sheet = page.getByRole('region', { name: 'Map date' });
    const details = sheet.getByRole('group', { name: 'Point details' });

    await page.touchscreen.tap(city.x, city.y);
    await expect(details).toContainText('Point on the map');
    await expect(details).toContainText(/-26\.\d{6}, 28\.\d{6}/);
    await expect(details).toContainText('Transvaal');
    await expect(sheet).toContainText(
      'Look-up only on a phone. Add people and pins on a tablet or computer.'
    );
    await expect(
      sheet.getByRole('button', { name: 'Add a pin here' })
    ).toHaveCount(0);
    await expect(clickPopup(page)).toHaveCount(0);
    await expect(coordinates(page)).toHaveCount(0);

    await details.getByRole('button', { name: 'Close' }).click();
    await expect(details).toHaveCount(0);

    const away = await emptyPoint(page, city, 80);

    await page.touchscreen.tap(away.x, away.y);
    await expect(details).toContainText(await textAt(page, away));
  });
});
