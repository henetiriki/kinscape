import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { LARGE_TEXT } from '@ks/e2e/large-text';

// NFR-05, NFR-06: the map furniture follows the space scale, so it keeps clear at any text size,
// and the map padding is the gap that the overlay box leaves.

type Box = { height: number; width: number; x: number; y: number };

const SIZES = [
  { height: 900, width: 1440 },
  { height: 844, width: 390 },
  { height: 844, width: 392 },
  { height: 390, width: 844 },
];
const TEXT = [
  { name: '100%', script: '' },
  { name: '200%', script: LARGE_TEXT },
];
// The overlay box is the free area, so it is not in this list.
const FURNITURE = [
  'search',
  'action',
  'account',
  'zoom',
  'layers',
  'panel',
  'dock',
  'credits',
];

const slot = (page: Page, name: string) =>
  page.locator(`[data-slot="${name}"]`);

// A slot that the form hides has no box.
const shown = async (page: Page, name: string): Promise<[string, Box][]> => {
  const box = slot(page, name);
  const found = (await box.count()) === 0 ? null : await box.boundingBox();

  return found ? [[name, found]] : [];
};

const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x + 0.5 ||
  b.x + b.width <= a.x + 0.5 ||
  a.y + a.height <= b.y + 0.5 ||
  b.y + b.height <= a.y + 0.5;

const open = async (page: Page, script: string) => {
  if (script) await page.addInitScript(script);

  await page.goto('/');
  await expect(slot(page, 'overlay')).toBeAttached();
  await page.waitForFunction(() => 'kinscapeMap' in window);
};

const paddingOf = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as TestWindow).kinscapeMap.getPadding()
  );

// The gap between each edge of the overlay box and the same edge of the layout that holds it.
const gapsOf = async (overlay: Locator) => {
  const area = (await overlay.boundingBox())!;
  const layout = (await overlay.locator('..').boundingBox())!;

  return {
    bottom: layout.y + layout.height - (area.y + area.height),
    left: area.x - layout.x,
    right: layout.x + layout.width - (area.x + area.width),
    top: area.y - layout.y,
  };
};

for (const { name: text, script } of TEXT) {
  for (const size of SIZES) {
    test.describe(`map furniture, ${size.width} × ${size.height}, ${text} text`, () => {
      test.use({ viewport: size });

      test.beforeEach(({ page }) => open(page, script));

      test('no furniture overlaps another', async ({ page }) => {
        const boxes = (
          await Promise.all(FURNITURE.map(name => shown(page, name)))
        ).flat();

        // The form shows at least the search bar, the dock and one more.
        expect(boxes.length).toBeGreaterThanOrEqual(3);

        for (const [at, [nameA, a]] of boxes.entries()) {
          for (const [nameB, b] of boxes.slice(at + 1)) {
            expect(apart(a, b), `${nameA} and ${nameB} overlap`).toBe(true);
          }
        }
      });

      test('the map padding equals the gaps of the overlay box', async ({
        page,
      }) => {
        const gaps = await gapsOf(slot(page, 'overlay'));

        await expect
          .poll(async () => {
            const padding = await paddingOf(page);

            return (['bottom', 'left', 'right', 'top'] as const).every(
              // A box with no area gives up 1px of its bottom and right gap (`useFreeArea`).
              edge => Math.abs(padding[edge] - gaps[edge]) <= 1
            );
          })
          .toBe(true);
      });
    });
  }
}

// The landscape phone at 200% text has little height: the free area can be 0px high, never less.
test.describe('landscape phone, 844 × 390, 200% text', () => {
  test.use({ viewport: { height: 390, width: 844 } });

  test.beforeEach(({ page }) => open(page, LARGE_TEXT));

  test('the overlay box is at or above the sheet, and the Layers button ends there', async ({
    page,
  }) => {
    const overlay = (await slot(page, 'overlay').boundingBox())!;
    const sheet = (await page
      .getByRole('region', { name: 'Map date' })
      .boundingBox())!;
    const layers = (await page
      .getByRole('button', { name: 'Layers and filters' })
      .boundingBox())!;

    expect(overlay.y + overlay.height).toBeLessThanOrEqual(sheet.y + 0.5);
    expect(layers.y + layers.height).toBeLessThanOrEqual(sheet.y + 0.5);
  });
});
