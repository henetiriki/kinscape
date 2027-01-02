import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { box } from '@ks/e2e/box';
import { settled } from '@ks/e2e/design-states';
import { legendTitle, pinsRow, politiesRow } from '@ks/e2e/layers-panel';
import { dateField, drawnPolities, typeDate } from '@ks/e2e/map-points';
import { PHONE_VIEW } from '@ks/e2e/phone';

const sheet = (page: Page) => page.getByRole('region', { name: 'Map date' });

/** Opens the sheet "Layers and filters" and gives it. */
const openLayers = async (page: Page) => {
  await page.getByRole('button', { name: 'Layers and filters' }).click();

  return page.getByRole('dialog', { name: 'Layers and filters' });
};

/** Types a date that does not exist, and gives the message that shows. */
const typeImpossibleDate = async (page: Page) => {
  await typeDate(page, '1901-02-30');

  const callout = page.getByRole('alert').filter({ hasText: 'has 28 days' });

  await expect(callout).toBeVisible();

  return callout;
};

test.describe('phone, 392 × 844', () => {
  test.use(PHONE_VIEW);

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(sheet(page)).toBeVisible();
    await expect.poll(() => drawnPolities(page)).toBe(11);
  });

  // NFR-05
  test('the sheet is 128 tall, with the credits above it and no sideways scroll', async ({
    page,
  }) => {
    const sheetBox = await box(sheet(page));
    const credits = await box(
      page.getByRole('button', { exact: true, name: 'Credits' })
    );
    const attributions = await box(
      page.getByRole('button', { name: 'Attributions' })
    );

    expect(sheetBox.height).toBe(128);
    expect(sheetBox.y + sheetBox.height).toBe(844);
    expect(credits.y + credits.height).toBeLessThanOrEqual(sheetBox.y);
    expect(attributions.y + attributions.height).toBeLessThanOrEqual(
      sheetBox.y
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });

  // BND-04, MAP-03 (M4.5.7 D2 A, D5 A): the open sheet draws the span, 8px wide at 1950, and no note.
  test('the open sheet shows three 8px spans at 1950 and no contested note', async ({
    page,
  }) => {
    await typeDate(page, '1950-01-01');
    await page.getByRole('button', { name: 'Expand the sheet' }).click();

    const spans = page.getByTestId('contested-span');

    await expect(spans).toHaveCount(3);
    for (const span of await spans.all()) {
      expect((await box(span)).width).toBeCloseTo(8, 0);
    }
    await expect(page.getByTestId('contested-note')).toHaveCount(0);
    await expect(page.getByText(/contested claims? on this date/)).toHaveCount(
      0
    );
  });

  // NFR-06
  test('controls are at least 40 and the Layers button 48, with no precision', async ({
    page,
  }) => {
    for (const name of ['Back', 'Forward', 'Close']) {
      const control = page.getByRole('button', { name });

      if (await control.count()) {
        const { height, width } = await box(control.first());

        // A 40px button keeps a 44px hit area: e2e/gallery-looks.spec.ts.
        expect(Math.min(height, width)).toBeGreaterThanOrEqual(40);
      }
    }

    const layers = await box(
      page.getByRole('button', { name: 'Layers and filters' })
    );

    expect([layers.width, layers.height]).toEqual([48, 48]);
    expect(layers.x + layers.width).toBeLessThanOrEqual(392 - 16 + 1);
    expect(layers.x).toBeGreaterThan(195);
    await expect(page.getByRole('radiogroup')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Zoom in' })).toHaveCount(0);
    await expect(page.locator('.maplibregl-ctrl-scale')).toBeHidden();
  });

  // MAP-03
  test('expanding shows the slider, which moves the date and the map', async ({
    page,
  }) => {
    await expect(page.getByRole('slider')).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand the sheet' }).click();
    // The slider keeps the month and day of the Map date, and 1652 has borders from 6 April.
    await typeDate(page, '1901-01-01');
    await page.getByRole('slider', { name: 'Map date' }).fill('0');
    await expect(dateField(page)).toHaveValue('1652');
    await expect.poll(() => drawnPolities(page)).toBe(0);
    await page.getByRole('button', { name: 'Forward' }).click();
    await expect(dateField(page)).toHaveValue('1653');
  });

  // NFR-05
  test('the map centre stays in the area the sheet leaves free', async ({
    page,
  }) => {
    const sheetTop = (await box(sheet(page))).y;
    const centre = await page.evaluate(() => {
      const { kinscapeMap } = window as unknown as TestWindow;

      return kinscapeMap.project(kinscapeMap.getCenter());
    });

    expect(centre.y).toBeLessThan(sheetTop);
  });

  // MAP-05
  test('the sheet "Layers and filters" opens on Layers with the two groups, the legend and a tab list', async ({
    page,
  }) => {
    const dialog = await openLayers(page);

    for (const part of [politiesRow, pinsRow, legendTitle]) {
      await expect(part(dialog)).toBeVisible();
    }

    await expect(dialog.getByText('Border as recorded')).toBeVisible();
    await expect(dialog.getByText('Contested claim')).toBeVisible();
    await expect(dialog.getByRole('tab')).toHaveText(['Layers', 'Filters']);
    await expect(dialog.getByRole('tab', { name: 'Layers' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  // NFR-05
  test('the sheet reaches the screen bottom, and takes the height of the tab up to the top of the phone sheet', async ({
    page,
  }) => {
    const dialog = await openLayers(page);
    const top = await page.evaluate(() => {
      const probe = document.createElement('div');

      probe.style.height = 'var(--layout-phone-sheet-top)';
      document.body.append(probe);

      const { height } = probe.getBoundingClientRect();

      probe.remove();

      return height;
    });

    await settled(dialog);

    // The "Layers" tab of this route is shorter than the maximum.
    const layers = await box(dialog);

    expect(layers.y).toBeGreaterThan(top + 1);
    expect(layers.y + layers.height).toBeCloseTo(844, 0);

    await dialog.getByRole('tab', { name: /^Filters/ }).click();

    const filters = await box(dialog);

    expect(filters.y).toBeGreaterThanOrEqual(top - 0.5);
    expect(filters.y + filters.height).toBeCloseTo(844, 0);
  });

  // NFR-05
  test('a scrolled tab keeps the tabs and Close in view', async ({ page }) => {
    await page.setViewportSize({ height: 500, width: 392 });
    const dialog = await openLayers(page);
    const body = dialog.getByRole('tabpanel');
    const tabs = dialog.getByRole('tablist');

    await settled(dialog);

    const before = await box(tabs);

    await body.evaluate(node => {
      node.scrollTop = node.scrollHeight;
    });
    expect(await body.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
    expect(await box(tabs)).toEqual(before);
    await expect(
      dialog.getByRole('button', { name: 'Close' })
    ).toBeInViewport();
  });

  // MAP-02
  test('Layers opens a sheet, turns the Polities off and closes', async ({
    page,
  }) => {
    const dialog = await openLayers(page);

    await expect(dialog).toBeVisible();
    await dialog
      .getByRole('checkbox', { exact: true, name: 'Polities' })
      .click();
    await expect.poll(() => drawnPolities(page)).toBe(0);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();
  });

  // MAP-03
  test('a typed month reads as its year and steps by a year', async ({
    page,
  }) => {
    await typeDate(page, '1901-06');
    await expect(dateField(page)).toHaveValue('1901');
    await page.getByRole('button', { name: 'Forward' }).click();
    await expect(dateField(page)).toHaveValue('1902');
  });

  // MAP-03 (M1.7)
  test('the no-borders card sits below the pill and Layers button, clear of the sheet', async ({
    page,
  }) => {
    await typeDate(page, '1652');

    const card = page
      .getByRole('status')
      .filter({ hasText: 'No borders are mapped for 1 January 1652 yet' })
      .filter({ has: page.getByRole('button', { name: /^Jump to/ }) });

    await expect(card).toBeVisible();

    const cardBox = await box(card);
    const layers = await box(
      page.getByRole('button', { name: 'Layers and filters' })
    );
    const sheetBox = await box(sheet(page));

    // `layout.phone.overlay-top` is the top of the overlay slot, below the pill and the Layers button.
    const overlay = await box(page.locator('[data-slot="overlay"]'));

    expect(cardBox.y).toBeGreaterThanOrEqual(overlay.y);
    expect(cardBox.y).toBeGreaterThanOrEqual(layers.y + layers.height);
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(sheetBox.y);
  });

  // MAP-03
  test('at 360 px the card has full dates, its button fits and it is clear of the sheet', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 360 });
    await typeDate(page, '1652-01-01');

    // The warning under the typed date has the title's words too, so pick the card by its text.
    const card = page
      .getByRole('status')
      .filter({ hasText: 'The nearest borders are from 6 April 1652.' });
    const jump = card.getByRole('button', { name: 'Jump to 6 April 1652' });

    await expect(
      card.getByText('No borders are mapped for 1 January 1652 yet', {
        exact: true,
      })
    ).toBeVisible();
    await expect(jump).toBeVisible();

    const cardBox = await box(card);
    const jumpBox = await box(jump);
    const sheetBox = await box(sheet(page));

    expect(jumpBox.x).toBeGreaterThanOrEqual(cardBox.x);
    expect(jumpBox.x + jumpBox.width).toBeLessThanOrEqual(
      cardBox.x + cardBox.width
    );
    expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(sheetBox.y);
  });

  // MAP-03
  test('an impossible date shows its message above the sheet, with the fix', async ({
    page,
  }) => {
    const callout = await typeImpossibleDate(page);

    const calloutBox = await box(callout);
    const sheetBox = await box(sheet(page));

    expect(calloutBox.x).toBeGreaterThanOrEqual(0);
    expect(calloutBox.x + calloutBox.width).toBeLessThanOrEqual(392);
    // The message ends 8px above the grabber, which reaches 22px above the sheet.
    expect(calloutBox.y + calloutBox.height).toBeCloseTo(sheetBox.y - 30, 0);
    await page.getByRole('button', { name: 'Go to 1901-02-28' }).click();
    await expect(dateField(page)).toHaveValue('1901');
  });

  // MAP-03: the credits sit above the sheet, and its error callout opens over them.
  test('the date message, not the Attributions button, takes a tap at its lower right', async ({
    page,
  }) => {
    const callout = await typeImpossibleDate(page);

    expect(
      await callout.evaluate(node => {
        const { bottom, right } = node.getBoundingClientRect();
        const hit = document.elementFromPoint(right - 8, bottom - 8);

        return hit !== null && node.contains(hit);
      })
    ).toBe(true);
  });

  // MAP-03: the handle starts 8px and the date row 24px below the sheet top, collapsed and expanded.
  test('the handle starts 8px and the date row 24px below the sheet top', async ({
    page,
  }) => {
    for (const expanded of [false, true]) {
      if (expanded) {
        await page.getByRole('button', { name: 'Expand the sheet' }).click();
      }

      const sheetBox = await box(sheet(page));
      const handle = await box(sheet(page).locator('span[aria-hidden="true"]'));
      const back = await box(page.getByRole('button', { name: 'Back' }));

      expect(handle.y - sheetBox.y).toBe(8);
      expect(back.y - sheetBox.y).toBe(24);
    }
  });

  // NFR-05: the grabber is a 44 × 44px hit area centred on the sheet's top edge.
  test('a tap 21px above the sheet top at the grabber centre toggles the sheet', async ({
    page,
  }) => {
    const grabber = page.getByRole('button', { name: 'Expand the sheet' });
    const grabberBox = await box(grabber);
    const sheetBox = await box(sheet(page));

    expect([grabberBox.width, grabberBox.height]).toEqual([44, 44]);
    expect(grabberBox.y).toBe(sheetBox.y - 22);
    await page.mouse.click(
      grabberBox.x + grabberBox.width / 2,
      sheetBox.y - 21
    );
    await expect(grabber).toHaveAttribute('aria-expanded', 'true');
  });

  // NFR-05: a control takes a tap 1px above its edge, not the grabber.
  test('Back, the date field and Forward take a tap 1px above their top edge', async ({
    page,
  }) => {
    for (const control of [
      page.getByRole('button', { name: 'Back' }),
      dateField(page),
      page.getByRole('button', { name: 'Forward' }),
    ]) {
      const { width, x, y } = await box(control);

      expect(
        await control.evaluate(
          (node, point) => {
            const hit = document.elementFromPoint(point.x, point.y);

            if (hit === null) return 'nothing';

            // The field's hit area belongs to its wrapper, which holds the input.
            const own =
              node.contains(hit) ||
              (hit.tagName !== 'SECTION' && hit.contains(node));

            return own
              ? 'control'
              : `${hit.tagName} ${hit.getAttribute('aria-label') ?? ''}`;
          },
          { x: x + width / 2, y: y - 1 }
        )
      ).toBe('control');
    }
  });

  // NFR-06
  test('the keyboard reaches Layers, the grabber, the steps and the field', async ({
    page,
  }) => {
    for (const name of [
      'Layers and filters',
      'Attributions',
      'Expand the sheet',
      'Back',
    ]) {
      const control = page.getByRole('button', { name });

      await control.focus();
      await expect(control).toBeFocused();
      expect(
        await control.evaluate(
          element => getComputedStyle(element).outlineStyle
        )
      ).not.toBe('none');
    }
  });
});

test.describe('narrow phone, 320 × 844', () => {
  test.use({ viewport: { height: 844, width: 320 } });

  // NFR-05: the credits line is one line at the left. The Attributions button ends before the grabber centre, so the grabber takes the tap at 320px.
  test('the grabber keeps its tap, and Attributions is clear of it', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(sheet(page)).toBeVisible();

    const grabber = page.getByRole('button', { name: 'Expand the sheet' });
    const grabberBox = await box(grabber);
    const sheetBox = await box(sheet(page));
    const attributionsBox = await box(
      page.getByRole('button', { name: 'Attributions' })
    );
    const tapX = grabberBox.x + grabberBox.width / 2;

    expect(attributionsBox.x + attributionsBox.width).toBeLessThan(tapX);
    await page.mouse.click(tapX, sheetBox.y - 21);
    await expect(grabber).toHaveAttribute('aria-expanded', 'true');
  });

  // NFR-05, MAP-03: the open sheet with the span has no sideways scroll at 320px.
  test('the open sheet with the span has no horizontal scroll', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(sheet(page)).toBeVisible();
    await typeDate(page, '1901-06-01');
    await page.getByRole('button', { name: 'Expand the sheet' }).click();
    await expect(page.getByTestId('contested-span')).toHaveCount(3);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
  });
});

test.describe('short phone, 392 × 400', () => {
  test.use({ viewport: { height: 400, width: 392 } });

  // NFR-05
  test('uses the phone form', async ({ page }) => {
    await page.goto('/');
    await expect(sheet(page)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Layers and filters' })
    ).toBeVisible();
  });
});

test.describe('desktop, 1280 × 800', () => {
  test.use({ viewport: { height: 800, width: 1280 } });

  // NFR-05
  test('keeps the dock, the Layers panel and the credits', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('radiogroup').first()).toBeVisible();
    await expect(
      page.getByRole('complementary', { name: 'Layers and filters' })
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Layers and filters' })
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Attributions' })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
  });
});
