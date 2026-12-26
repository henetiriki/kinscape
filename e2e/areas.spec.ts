import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import {
  clickPopup,
  emptyPoint,
  goTo,
  hideSeededPins,
  politiesDrawnIn,
  redrawTimes,
} from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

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

  // The map takes the labels away after its next placement, later than the fills.
  for (const layer of AREA_LAYERS) {
    await expect
      .poll(() => politiesDrawnIn(page, layer), { message: layer })
      .toEqual([]);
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

// The Ndlambe and the Gqunukhwebe hold one shape in 1800, so both labels want one point.
test('two areas that overlap show both labels', async ({ page }) => {
  await page.goto('/');
  await goTo(page, '1800');
  await centreOn(page, [26.3, -33.4], 7);
  await settled(page);
  await expect
    .poll(() => politiesDrawnIn(page, 'area-labels'))
    .toEqual(expect.arrayContaining(['gqunukhwebe', 'ndlambe']));
});

// MAP-07: four groups hold Table Bay from 1652 to 1713. In the first view some names stay hidden (#1664 D5).
test('the four Table Bay groups show their names at zoom 9', async ({
  page,
}) => {
  await page.goto('/');
  await goTo(page, '1652-04-06');
  await centreOn(page, [18.7, -33.65], 9);
  await settled(page);
  await expect
    .poll(() => politiesDrawnIn(page, 'area-labels'))
    .toEqual(
      expect.arrayContaining([
        'cochoqua',
        'gorachouqua',
        'goringhaikona',
        'goringhaiqua',
      ])
    );
});

// NFR-01: 20 steps across 1819-10-15, the first day of an area of the Ngqika.
test(
  'each redraw across the start of an area stays under 2500 ms',
  { tag: '@perf' },
  async ({ page }) => {
    await page.goto('/');
    await settled(page);
    await page.getByRole('radio', { name: 'Day' }).click();

    const start = toDay('1819-10-05');
    const times = await redrawTimes(
      page,
      Array.from({ length: 20 }, (_, step) => start + step)
    );

    expect(Math.max(...times)).toBeLessThan(2500);
  }
);
