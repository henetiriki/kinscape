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

/**
 * The areas of 1800 whose names change in M4.3.3 (#1692 step 7), each with a point far from its edge.
 * The Gunukwebe and the Ndlambe hold one shape, so they share the point.
 */
const AREAS: { at: [number, number]; name: string; polity: string }[] = [
  { at: [28.32, -32.51], name: 'Galeka (Gcaleka)', polity: 'gcaleka' },
  { at: [27.1, -32.82], name: 'Gaika (Ngqika)', polity: 'ngqika' },
  {
    at: [26.45, -33.49],
    name: 'Gunukwebe (Gqunukhwebe)',
    polity: 'gqunukhwebe',
  },
  { at: [28.87, -31.99], name: 'Tembu (Thembu)', polity: 'thembu' },
  { at: [29.15, -31.64], name: 'Pondo (Mpondo)', polity: 'mpondo' },
];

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

/** The map on 1800, over the eastern frontier, centred on `at`. Gives the page point of `at`. */
const openAt1800 = async (
  page: Page,
  { at, polity }: Pick<(typeof AREAS)[number], 'at' | 'polity'> = AREAS[0]
) => {
  await hideSeededPins(page);
  await page.goto('/');
  await goTo(page, '1800');

  const point = await centreOn(page, at, 8);

  await settled(page);
  await expect
    .poll(() => politiesDrawnIn(page, 'area-fills'))
    .toContain(polity);

  return point;
};

const row = (page: Page, name: string) =>
  page.getByRole('checkbox', { exact: true, name });

/** A pattern for `text`, with each bracket as itself. */
const literal = (text: string) => text.replaceAll(/[()]/g, String.raw`\$&`);

// BND-10, MAP-07
for (const area of AREAS) {
  test(`a click inside the area of the ${area.polity} names it "${area.name}", with "Approximate area"`, async ({
    page,
  }) => {
    const centre = await openAt1800(page, area);
    const at = await emptyPoint(page, centre, 0, 40);

    await page.mouse.click(at.x, at.y);
    await expect(clickPopup(page)).toContainText(
      new RegExp(`${literal(area.name)}\\s*Approximate area`)
    );
  });
}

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

// MAP-06: the Ndlambe and the Gqunukhwebe hold one shape in 1800, so both labels want one point.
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
