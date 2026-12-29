import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { PHONE } from '@ks/e2e/phone';
import { OWN_SESSION, signOut, submitSignIn, SYNTHETIC } from '@ks/e2e/session';
import { settled } from '@ks/e2e/settled';

const avatar = (page: Page) =>
  page.getByRole('button', { name: 'Account menu' });
const items = (page: Page) => page.getByRole('menuitem');

const openMenu = async (page: Page) => {
  await page.goto('/');
  await settled(page);
  await avatar(page).click();
  await expect(page.getByRole('menu', { name: 'Account' })).toBeVisible();
};

/** Opens the menu and chooses "People" with a click or a tap. */
const choosePeople = async (page: Page, press: 'click' | 'tap') => {
  await openMenu(page);
  await items(page).first()[press]();
};

test.describe('desktop, 1280 × 800', () => {
  test.use({ viewport: { height: 800, width: 1280 } });

  // NFR-03
  test('the menu shows the email and four items, and no backup', async ({
    page,
  }) => {
    await openMenu(page);

    await expect(page.getByText(SYNTHETIC.email)).toBeVisible();
    await expect(items(page)).toHaveText([
      'PeopleAdd and edit people',
      'Export all dataJSON and GeoJSON',
      'Sources and attributions',
      'Sign out',
    ]);
    await expect(page.getByText(/backup/i)).toHaveCount(0);
  });

  // NFR-04
  test('Export all data downloads one zip file', async ({ page }) => {
    await openMenu(page);

    const download = page.waitForEvent('download');

    await page.getByRole('menuitem', { name: /^Export all data/ }).click();
    expect((await download).suggestedFilename()).toMatch(
      /^kinscape-\d{4}-\d{2}-\d{2}\.zip$/
    );
  });

  // NFR-03
  test('Sources and attributions opens the Sources dialog', async ({
    page,
  }) => {
    await openMenu(page);
    await page
      .getByRole('menuitem', { name: 'Sources and attributions' })
      .click();
    await expect(page.getByRole('dialog', { name: /sources/i })).toBeVisible();
  });

  // NFR-06
  test('Esc in the Sources dialog returns focus to the Avatar', async ({
    page,
  }) => {
    await openMenu(page);
    await expect(items(page).first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: /sources/i });

    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(avatar(page)).toBeFocused();
  });

  // PPL-01
  test('People leads to the People page', async ({ page }) => {
    await choosePeople(page, 'click');
    await expect(page).toHaveURL(url => url.pathname === '/people');
  });
});

test.describe('own session', () => {
  test.use(OWN_SESSION);

  // NFR-03: it signs in on its own, so the sign-out does not end the shared session.
  test('Sign out shows the sign-in page and the map is no longer reachable', async ({
    page,
  }) => {
    await submitSignIn(page, SYNTHETIC);
    await signOut(page);

    await page.goto('/');
    await expect(page).toHaveURL(url => url.pathname === '/sign-in');
    await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(0);
  });
});

test.describe('phone, 392 × 844', () => {
  test.use(PHONE);

  // NFR-05
  test('tapping the Avatar in the search pill opens the menu', async ({
    page,
  }) => {
    await page.goto('/');
    await settled(page);
    await page
      .getByRole('search')
      .getByRole('button', { name: 'Account menu' })
      .tap();
    await expect(
      page.getByRole('search').getByRole('menu', { name: 'Account' })
    ).toBeVisible();
    await expect(items(page)).toHaveCount(3);
    // NFR-04
    await expect(page.getByText(/export/i)).toHaveCount(0);
  });

  // PPL-01, NFR-05
  test('People leads to the People page', async ({ page }) => {
    await choosePeople(page, 'tap');
    await expect(page).toHaveURL(url => url.pathname === '/people');
  });

  // NFR-06
  test('the pill draws no focus ring while a menu item has focus', async ({
    page,
  }) => {
    await openMenu(page);
    await expect(items(page).first()).toBeFocused();
    expect(
      await page
        .getByRole('search')
        .evaluate(node => getComputedStyle(node).outlineStyle)
    ).toBe('none');
  });

  // NFR-05
  test('the card paints above the Layers button', async ({ page }) => {
    await openMenu(page);

    const layers = (await page
      .getByRole('button', { name: 'Layers and filters' })
      .boundingBox())!;
    const top = await page.evaluate(
      ({ x, y }) => {
        const hit = document.elementFromPoint(x, y);

        // The card hangs from the pill, which fills the search slot.
        return {
          inCard: !!hit?.closest('[data-slot="search"]'),
          isLayers: !!hit?.closest('[aria-label="Layers and filters"]'),
        };
      },
      { x: layers.x + layers.width / 2, y: layers.y + layers.height / 2 }
    );

    expect(top.isLayers).toBe(false);
    expect(top.inCard).toBe(true);
  });
});
