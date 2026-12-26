import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  clickPopup,
  emptyPoint,
  goTo,
  hideSeededPins,
  politiesDrawnIn,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';

// BND-10, MAP-05: the areas of African polities have a panel row of their own.

/** Inside the area of the Gcaleka from 1790. */
const KENTANI: [number, number] = [28.32, -32.51];

const AREA_LAYERS = ['area-fills', 'area-labels', 'area-lines'];

const centreOn = (page: Page, centre: [number, number], zoom: number) =>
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

/** The map on 1800, over the eastern frontier. Gives the page point of `KENTANI`. */
const openAt1800 = async (page: Page) => {
  await hideSeededPins(page);
  await page.goto('/');
  await goTo(page, '1800');

  const point = await centreOn(page, KENTANI, 6.5);

  await settled(page);
  await expect
    .poll(() => politiesDrawnIn(page, 'area-fills'))
    .toContain('gcaleka');

  return point;
};

const row = (page: Page, name: string) =>
  page.getByRole('checkbox', { exact: true, name });

// MAP-07
test('a click inside the area of the Gcaleka names it, with "Approximate area"', async ({
  page,
}) => {
  const kentani = await openAt1800(page);
  const at = await emptyPoint(page, kentani, 0, 40);

  await page.mouse.click(at.x, at.y);
  await expect(clickPopup(page)).toContainText(/Gcaleka\s*Approximate area/);
});

test('"African polities" off hides each area and its label, and the Cape stays', async ({
  page,
}) => {
  await openAt1800(page);
  await row(page, 'African polities').click();
  await settled(page);

  for (const layer of AREA_LAYERS) {
    expect(await politiesDrawnIn(page, layer), layer).toEqual([]);
  }
  await expect
    .poll(() => politiesDrawnIn(page, 'polity-fills'))
    .toContain('cape-colony');
});

test('"Polities" off keeps the areas', async ({ page }) => {
  await openAt1800(page);
  await row(page, 'Polities').click();
  await expect.poll(() => politiesDrawnIn(page, 'polity-fills')).toEqual([]);
  await expect
    .poll(() => politiesDrawnIn(page, 'area-fills'))
    .toContain('gcaleka');
});

// NFR-01: 20 steps across 1819-10-15, the first day of an area of the Ngqika.
test(
  'each redraw across the start of an area stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    await page.goto('/');
    await settled(page);
    await page.getByRole('radio', { name: 'Day' }).click();

    const input = page.getByRole('slider', { name: 'Map date' });
    const start =
      (Date.parse('1819-10-05') - Date.UTC(1652, 0, 1)) / 86_400_000;
    const times: number[] = [];

    for (let step = 0; step < 20; step++) {
      await input.fill(String(start + step));
      await page.waitForFunction(
        count =>
          performance.getEntriesByName('map-date-redraw').length >= count,
        step + 1
      );
      times.push(
        await page.evaluate(
          () => performance.getEntriesByName('map-date-redraw').at(-1)!.duration
        )
      );
    }

    console.log('redraw ms', times.map(t => Math.round(t)).join(' '));
    expect(Math.max(...times)).toBeLessThan(2500);
  }
);
