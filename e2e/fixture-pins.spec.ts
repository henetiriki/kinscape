import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { EVENT_TYPES } from '@ks/lib/domain/pins/schemas.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

const [researcher] = FIXTURES;
const failing = FIXTURES.find(
  ({ email }) => email === 'r.failing@example.com'
)!;

// One synthetic Pin of each Event type, each at its own position and shown from 1797 on.
const EACH_TYPE = EVENT_TYPES.map((eventType, index) => ({
  date1: '1797',
  eventType,
  id: `01900000-0000-7000-b000-00000000000${index}`,
  latitude: -33 + index * 0.6,
  longitude: 20 + index * 0.9,
  qualifier: 'EXACT',
  span: { validFrom: 53_000, validTo: null },
}));

/** The count of Pin symbols that the map draws now. */
const drawnPins = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as TestWindow).kinscapeMap.queryRenderedFeatures(
        undefined,
        { layers: ['pins'] }
      ).length
  );

test.describe('the researcher Tree with a Pin of each Event type', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // The Tree has no Pins of its own, so the response is the test's own.
  test.beforeEach(async ({ page }) => {
    await page.route('**/data/pins', route =>
      route.fulfill({ json: { pins: EACH_TYPE, unmapped: [] } })
    );
    await page.goto('/');
    // The Point events of 1797 show from 1792 to 1802, so 1800 shows all 10.
    await goTo(page, '1800');
  });

  // EXP-01: the 7 Point events leave the map after their window; the 3 Range events stay.
  test('hides the Point events after their Event window', async ({ page }) => {
    await expect(page.getByText('10 of 10 shown on this date')).toBeVisible();
    await goTo(page, '1803');
    await expect(page.getByText('3 of 10 shown on this date')).toBeVisible();
  });

  // EXP-01, NFR-06: the field ends the Pins group at 5. A pick moves the map. A reload starts at 5.
  test('picks the Event window with the keyboard, and starts at 5 on a reload', async ({
    page,
  }) => {
    const five = page.getByRole('radio', { exact: true, name: '5' });

    await expect(five).toBeChecked();
    await goTo(page, '1803');
    await expect(page.getByText('3 of 10 shown on this date')).toBeVisible();
    await five.focus();
    await page.keyboard.press('ArrowRight');
    await expect(
      page.getByRole('radio', { exact: true, name: '10' })
    ).toBeChecked();
    await expect(page.getByText('10 of 10 shown on this date')).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('radio', { exact: true, name: '5' })
    ).toBeChecked();
  });

  // EXP-01: a phone uses the same filters. Its Pins row sits in the Layers sheet.
  test.describe('on a phone', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 392 } });

    // EXP-01: the Layers sheet ends its Pins group with the field.
    test('sits in the Layers sheet with 5 selected', async ({ page }) => {
      await page.getByRole('button', { name: 'Layers and filters' }).click();
      await expect(
        page
          .getByRole('dialog', { name: 'Layers and filters' })
          .getByRole('radio', { exact: true, name: '5' })
      ).toBeChecked();
    });

    test('hides the Point events after their Event window', async ({
      page,
    }) => {
      const dialog = page.getByRole('dialog', { name: 'Layers and filters' });
      const open = () =>
        page.getByRole('button', { name: 'Layers and filters' }).click();

      await open();
      await expect(
        dialog.getByText('10 of 10 shown on this date')
      ).toBeVisible();
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
      await goTo(page, '1803');
      await open();
      await expect(
        dialog.getByText('3 of 10 shown on this date')
      ).toBeVisible();
    });
  });

  // PIN-03
  test('draws each Event type as an SDF image on the map', async ({ page }) => {
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);

    for (const eventType of EVENT_TYPES) {
      expect(
        await page.evaluate(
          id => (window as unknown as TestWindow).kinscapeMap.hasImage(id),
          `pin-${eventType}`
        )
      ).toBe(true);
    }
  });

  // MAP-02, PIN-03: the Pins row hides and shows the Pins.
  test('the Pins row hides the Pins when off and shows them when on', async ({
    page,
  }) => {
    const row = page.getByRole('checkbox', { name: 'Pins' });

    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
    await row.uncheck();
    await expect.poll(() => drawnPins(page)).toBe(0);
    await row.check();
    await expect.poll(() => drawnPins(page)).toBe(EVENT_TYPES.length);
  });
});

test.describe('the Account whose Pins fail to load', () => {
  test.use({ storageState: fixtureStateFor(failing.email) });

  // PIN-03: an error toast offers a retry and sits above the dock.
  test('shows the error toast above the dock, and Esc hides it', async ({
    page,
  }) => {
    await page.goto('/');

    const toast = page.getByRole('alert').filter({ hasText: 'did not load' });
    const retry = toast.getByRole('button', { name: 'Try again' });

    await expect(toast).toContainText('Your pins did not load.');
    await expect(retry).toBeVisible();

    const toastBox = (await toast.boundingBox())!;
    const dockBox = (await page
      .getByRole('region', { name: 'Map date' })
      .boundingBox())!;

    expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(dockBox.y);
    await retry.focus();
    await page.keyboard.press('Escape');
    // EXP-03: the Persons of this Account fail too, so their toast takes the slot.
    await expect(toast).toContainText('Your people did not load.');
    await retry.focus();
    await page.keyboard.press('Escape');
    // EXP-03: the parent links of this Account fail too, and their toast comes next.
    await expect(toast).toContainText('Your family links did not load.');
    await retry.focus();
    await page.keyboard.press('Escape');
    // EXP-04: the Places of this Account fail too, and their toast comes last.
    await expect(toast).toContainText('Your places did not load.');
    await retry.focus();
    await page.keyboard.press('Escape');
    await expect(toast).toHaveCount(0);
  });
});

test.describe('the add-pin panel on a Tree with no Person', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // PIN-01: the Person field shows its notice.
  test('shows the notice of the Person field, with a link to add a person', async ({
    page,
  }) => {
    await page.goto('/');
    await settled(page);
    await page.getByRole('button', { name: 'Add a pin' }).click();
    await expect(page.getByText('No people yet')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Add a person' })
    ).toHaveAttribute('href', '/people/new');
  });
});

test.describe('the add-pin panel on the Account whose Tree fails to load', () => {
  test.use({ storageState: fixtureStateFor(failing.email) });

  // PIN-01: an alert and "Try again".
  test('shows the alert for the Persons, and "Try again"', async ({ page }) => {
    await page.goto('/');
    await settled(page);
    await page.getByRole('button', { name: 'Add a pin' }).click();
    await expect(page.getByText("Couldn't load your people")).toBeVisible();
    await expect(
      page
        .getByRole('form', { name: 'Add a pin' })
        .getByRole('button', { name: 'Try again' })
    ).toBeVisible();
  });
});

test.describe('the researcher Tree, which has no Pins', () => {
  test.use({ storageState: fixtureStateFor(researcher.email) });

  // PIN-03: no Pin and no error.
  test('shows no Pin, no error and "0 of 0 shown on this date"', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForFunction(() => 'kinscapeMap' in window);
    await expect(page.getByText('0 of 0 shown on this date')).toBeVisible();
    // Next.js keeps an empty alert for route changes, so the check names the message.
    await expect(page.getByText('Your pins did not load.')).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Pins' })).toBeChecked();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as TestWindow).kinscapeMap.querySourceFeatures(
            'pins'
          ).length
      )
    ).toBe(0);
  });
});
