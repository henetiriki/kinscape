import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { box } from '@ks/e2e/box';
import { clickNearJohannesburg, clickPopup } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const dock = (page: Page) => page.getByRole('region', { name: 'Map date' });

/** The px of a CSS length, such as `calc(var(--layout-furniture-bottom) + var(--layout-dock-height))`. */
const lengthOf = (page: Page, css: string) =>
  page.evaluate(value => {
    const probe = document.createElement('div');

    probe.style.height = value;
    document.body.append(probe);

    const { height } = probe.getBoundingClientRect();

    probe.remove();

    return height;
  }, css);

/** The room that `main` keeps under the free map area: the furniture gap and the 180px of the dock token. */
const MAIN_ROOM =
  'calc(var(--layout-furniture-bottom) + var(--layout-dock-height))';

const NO_BORDERS = 'No borders are mapped for 1 January 1652 yet';

/** The bottom edge of a box. */
const bottomOf = async (locator: ReturnType<Page['locator']>) => {
  const { height, y } = await box(locator);

  return y + height;
};

for (const width of [800, 1024, 1440]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { height: 900, width } });

    // NFR-05 (M4.5.7 D8 B): the free area stops above the real dock, and at 1440px as on `main` while the dock fits 180px.
    // The slider sets the date, so the field shows no note that makes the dock taller.
    test('the free area, the notice card and the popup stay above the dock', async ({
      page,
    }) => {
      await page.goto('/');
      await settled(page);
      await page.getByRole('radio', { name: 'Day' }).click();

      const slider = page.getByRole('slider', { name: 'Map date' });

      await slider.fill(String(toDay('1901-06-01')));
      await expect(page.getByTestId('contested-note')).toHaveText(
        '2 contested claims on this date'
      );

      const area = page.getByTestId('overlay-slot');

      // The observer sets the dock height after the layout, so the free area follows within a frame.
      await expect
        .poll(async () => (await bottomOf(area)) <= (await box(dock(page))).y)
        .toBe(true);

      if (width === 1440) {
        expect(await bottomOf(area)).toBeCloseTo(
          900 - (await lengthOf(page, MAIN_ROOM)),
          0
        );
      }

      await slider.fill('0');

      const card = page.getByText(NO_BORDERS, { exact: true });

      await expect(card).toBeVisible();
      await expect
        .poll(async () => (await bottomOf(card)) <= (await box(dock(page))).y)
        .toBe(true);

      await slider.fill(String(toDay('2020-01-01')));
      await settled(page);
      await clickNearJohannesburg(page);
      await expect(clickPopup(page)).toBeVisible();
      await expect
        .poll(
          async () =>
            (await bottomOf(clickPopup(page))) <= (await box(dock(page))).y
        )
        .toBe(true);
    });
  });
}
