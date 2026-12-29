import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { LARGE_TEXT } from '@ks/e2e/large-text';
import {
  clickPopup,
  dateField,
  drawnPolities,
  nearJohannesburg,
  redrawTimes,
  trackPolityRequests,
  typeDate,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const slider = (page: Page) => page.getByRole('slider', { name: 'Map date' });

// MAP-03: the Map date starts on today and the eleven Polities are drawn.
test('loads on today with the eleven Polities', async ({ page }) => {
  await page.goto('/');
  await expect(dateField(page)).toHaveValue(
    new Date().toISOString().slice(0, 4)
  );
  await expect.poll(() => drawnPolities(page)).toBe(11);
});

// MAP-04
// On Year the slider keeps the month and day of today, so these tests drag it on Day.
test('dragging to 1652-01-01 and back loads no more boundary data', async ({
  page,
}) => {
  const polityRequests = trackPolityRequests(page);

  await page.goto('/');
  await expect.poll(() => drawnPolities(page)).toBe(11);

  await page.getByRole('radio', { name: 'Day' }).click();

  const input = slider(page);
  const max = Number(await input.getAttribute('max'));

  await input.fill('0');
  await expect(dateField(page)).toHaveValue('1652-01-01');
  await expect.poll(() => drawnPolities(page)).toBe(0);
  await input.fill(String(max));
  await expect.poll(() => drawnPolities(page)).toBe(11);
  expect(polityRequests).toHaveLength(1);
});

// MAP-04, MAP-06: 1652-04-05 draws none; 1910-05-30 to 1994-04-26 draw six; 1994-04-27, 1995-06-01, either side of the 2006 switch and 2010 draw the eleven.
test('draws none before 1652-04-06, six from 1910-05-30 to 1994-04-26 and eleven from then', async ({
  page,
}) => {
  await page.goto('/');
  // Without this the 0 below passes before the Polities have loaded.
  await expect.poll(() => drawnPolities(page)).toBe(11);
  await page.getByRole('radio', { name: 'Day' }).click();

  const input = slider(page);

  await input.fill(String(toDay('1652-04-05')));
  await expect.poll(() => drawnPolities(page)).toBe(0);

  for (const date of ['1910-05-30', '1910-05-31', '1950-01-01', '1994-04-26']) {
    await input.fill(String(toDay(date)));
    await expect.poll(() => drawnPolities(page)).toBe(6);
  }

  for (const date of [
    '1994-04-27',
    '1995-06-01',
    '2006-02-28',
    '2006-03-01',
    '2010-06-01',
  ]) {
    await input.fill(String(toDay(date)));
    await expect.poll(() => drawnPolities(page)).toBe(11);
  }
});

// NFR-01: 20 steps across 1910-05-31, across 1994-04-27 and across 2006-03-01, each redraw under 2500 ms (software WebGL on CI).
test(
  'each redraw across 1910-05-31, 1994-04-27 and 2006-03-01 stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    // 60 redraws take up to 31 s on a CI runner, against a 30 s limit.
    test.slow();

    const polityRequests = trackPolityRequests(page);

    await page.goto('/');
    await settled(page);
    await page.getByRole('radio', { name: 'Day' }).click();
    await expect.poll(() => drawnPolities(page)).toBe(11);

    // MAP-07: the Click popup is open, so each redraw also moves its rows.
    const city = await nearJohannesburg(page);

    await page.mouse.click(city.x, city.y);
    await expect(clickPopup(page)).toContainText('Gauteng');

    const times: number[] = [];

    for (const from of ['1910-05-21', '1994-04-17', '2006-02-19']) {
      const start = toDay(from);

      times.push(
        ...(await redrawTimes(
          page,
          Array.from({ length: 20 }, (_, step) => start + step)
        ))
      );
    }

    expect(Math.max(...times)).toBeLessThan(2500);
    expect(polityRequests).toHaveLength(1);
  }
);

// MAP-03
test('the step buttons stop at today', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  await expect(page.getByRole('button', { name: 'Forward' })).toBeDisabled();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Forward' })).toBeEnabled();
});

// MAP-03: typing 1652 moves the slider there and no Polities are drawn.
test('typing 1652 moves the slider and draws no Polities', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => drawnPolities(page)).toBe(11);

  await typeDate(page, '1652');
  await expect(slider(page)).toHaveValue('0');
  await expect.poll(() => drawnPolities(page)).toBe(0);
});

// MAP-03 (M1.5.4 D1 A): the error callout sits 12px above the dock, 360px wide from the Back button.
test('an invalid date opens its callout above the dock, 360px wide', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  const field = dateField(page);

  await typeDate(page, '1901-02-30');
  await expect(field).toHaveAttribute('aria-invalid', 'true');

  const callout = page.getByRole('alert').filter({ hasText: 'has 28 days' });
  const dock = page.getByRole('region', { name: 'Map date' });
  const calloutBox = (await callout.boundingBox())!;
  const dockBox = (await dock.boundingBox())!;
  const back = (await page
    .getByRole('button', { name: 'Back' })
    .boundingBox())!;

  expect(calloutBox.y + calloutBox.height).toBeCloseTo(dockBox.y - 12, 0);
  expect(calloutBox.x).toBeCloseTo(back.x, 0);
  expect(calloutBox.width).toBeCloseTo(360, 0);
});

// MAP-03: typing a month on Year switches precision and says so.
test('typing 1901-06 on Year switches to Month with a note', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  await typeDate(page, '2001-06');
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked();
  await expect(page.getByRole('status')).toHaveText(
    'Switched to month precision.'
  );
});

/** The title of the card for 1652, whose first borders are of the same year. */
const noBorders = (page: Page) =>
  page.getByText('No borders are mapped for 1 January 1652 yet', {
    exact: true,
  });

// MAP-03 (M1.7): a typed date with no borders warns in the field and shows the card; Jump clears both.
test('typing 1652 warns, shows the card and Jump to 6 April 1652 draws a Polity', async ({
  page,
}) => {
  await page.goto('/');
  await expect.poll(() => drawnPolities(page)).toBe(11);

  const field = dateField(page);

  await typeDate(page, '1652');
  await expect(slider(page)).toHaveValue('0');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(
    page.getByRole('status').filter({ hasText: /1652 yet\.$/ })
  ).toBeVisible();
  await expect(noBorders(page)).toBeVisible();

  await page
    .getByRole('button', { exact: true, name: 'Jump to 6 April 1652' })
    .click();
  await expect(noBorders(page)).toBeHidden();
  await expect(
    page.getByText('No borders are mapped for 1 January 1652 yet.')
  ).toBeHidden();
  await expect.poll(() => drawnPolities(page)).toBeGreaterThan(0);
});

// MAP-03 (M1.7): the slider shows the card but no warning.
test('dragging to 1652-01-01 shows the card and no date-field warning', async ({
  page,
}) => {
  await page.goto('/');
  await expect.poll(() => drawnPolities(page)).toBe(11);
  await page.getByRole('radio', { name: 'Day' }).click();
  await slider(page).fill('0');
  await expect(noBorders(page)).toBeVisible();
  await expect(
    page.getByText('No borders are mapped for 1 January 1652 yet.')
  ).toBeHidden();
});

// B280, MAP-03, NFR-06: Esc restores the last good date after Tab leaves the field.
test('Esc after Tab restores the date and clears the error', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  const field = dateField(page);
  const good = await field.inputValue();

  await field.fill('1650');
  await field.press('Tab');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue(good);
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
});

// NFR-06: Precision is one Tab stop and the arrow keys move the choice (DM.4.5 D2 A).
test('keyboard: Space on the checkbox, Tab order, arrows in Precision', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);

  const polities = page.getByRole('checkbox', {
    exact: true,
    name: 'Polities',
  });

  await polities.focus();
  await page.keyboard.press('Space');
  await expect(polities).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(polities).toBeChecked();

  await page.getByRole('button', { name: 'Back' }).focus();
  await page.keyboard.press('Tab');
  await expect(dateField(page)).toBeFocused();
  // Forward is disabled on today, so the next stop is the Precision group.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Year' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('slider', { name: 'Map date' })).toBeFocused();
});

// NFR-06, EXP-04: the page keys work from the map, the slider and the option groups.
test('date keys and "/" work from the map, the slider and Month', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await typeDate(page, '1902');
  await expect(dateField(page)).toHaveValue('1902');

  await page.locator('canvas.maplibregl-canvas').focus();
  await page.keyboard.press('.');
  await expect(dateField(page)).toHaveValue('1903');
  await page.keyboard.press('Shift+Comma');
  await expect(dateField(page)).toHaveValue('1893');
  // The arrow keys stay with the map.
  await page.keyboard.press('ArrowLeft');
  await expect(dateField(page)).toHaveValue('1893');

  const search = page.getByRole('combobox', {
    name: 'Search people and places',
  });

  await slider(page).focus();
  await page.keyboard.press('Comma');
  await expect(dateField(page)).toHaveValue('1892');
  await page.keyboard.press('/');
  await expect(search).toBeFocused();

  await page.getByRole('radio', { name: 'Month' }).click();
  await page.keyboard.press('Period');
  await expect(dateField(page)).toHaveValue('1892-02');
  await page.keyboard.press('/');
  await expect(search).toBeFocused();

  await page.getByRole('checkbox', { exact: true, name: 'Polities' }).focus();
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
});

// NFR-05, NFR-06: the thumb grows with the text, and the input grows with the thumb.
test.describe('at 200% text', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test('the slider thumb is 56px and sits inside its 88px input', async ({
    page,
  }) => {
    await page.addInitScript(LARGE_TEXT);
    await page.goto('/');

    const input = await slider(page).evaluate(node => {
      const style = getComputedStyle(node);
      const probe = document.createElement('div');

      probe.style.height = 'var(--layout-slider-thumb)';
      document.body.append(probe);

      const thumb = probe.getBoundingClientRect().height;

      probe.remove();

      return {
        content:
          node.getBoundingClientRect().height -
          parseFloat(style.paddingTop) -
          parseFloat(style.paddingBottom),
        height: node.getBoundingClientRect().height,
        thumb,
      };
    });

    // The range track fills the content box, and the thumb is as tall as the track.
    expect(input).toEqual({ content: 56, height: 88, thumb: 56 });
  });
});
