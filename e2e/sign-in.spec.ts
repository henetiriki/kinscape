import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { box } from '@ks/e2e/box';
import { settled } from '@ks/e2e/settled';

const SESSION_COOKIE = '__Host-kinscape-session';
// The synthetic Account behind the test-only memory sign-in (server/auth/synthetic.mts).
const SYNTHETIC = {
  email: 'synthetic@example.test',
  password: 'synthetic-password',
};

// These start signed out: a signed-in visitor never sees the form.
test.use({ storageState: { cookies: [], origins: [] } });

const signIn = async (page: Page, email: string, password: string) => {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

// NFR-03
test('wrong details show the error, keep the email and empty the password', async ({
  page,
}) => {
  await page.goto('/sign-in');
  // The password is not the fixture password of researcher@example.com, so this sign-in fails.
  await signIn(page, 'researcher@example.com', 'not-the-password');

  await expect(
    page.getByRole('alert').filter({ hasText: "don't match" })
  ).toContainText("That email and password don't match.");
  await expect(page.getByLabel('Email')).toHaveValue('researcher@example.com');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page).toHaveURL(/\/sign-in$/);
});

const PHONE_ART = 'svg[data-art="phone"]';
const HERO = '[data-slot="hero"]';
const BUTTON = 'button:has-text("Sign in")';

const open = async (page: Page, width: number, height: number) => {
  await page.setViewportSize({ height, width });
  await page.goto('/sign-in');
  await settled(page);
};

const scrolls = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight
  );

// NFR-05
test('a 392 × 844 phone gets a 420px hero, no scroll and the button 80px above the bottom', async ({
  page,
}) => {
  await open(page, 392, 844);

  const hero = await box(page.locator(HERO));
  const art = await box(page.locator(PHONE_ART));
  const button = await box(page.locator(BUTTON));
  const note = await box(page.getByText("There's no sign-up."));

  expect(hero.height).toBe(420);
  expect(art.height).toBe(hero.height);
  expect(await scrolls(page)).toBe(false);
  expect(844 - (button.y + button.height)).toBe(80);
  // The note is the last line: only the pane's padding, `space.inset.l`, is under it.
  expect(844 - (note.y + note.height)).toBe(24);
});

// NFR-05
test('after a wrong password the hero shrinks to 310px and the button stays', async ({
  page,
}) => {
  await open(page, 392, 844);

  const before = await box(page.locator(BUTTON));

  await signIn(page, 'researcher@example.com', 'not-the-password');
  await expect(
    page.getByRole('alert').filter({ hasText: "don't match" })
  ).toBeVisible();

  const hero = await box(page.locator(HERO));
  const art = await box(page.locator(PHONE_ART));
  const after = await box(page.locator(BUTTON));

  expect(hero.height).toBe(310);
  expect(art.height).toBe(hero.height);
  expect(after.y + after.height).toBe(before.y + before.height);
});

// NFR-05
test('a 844 × 390 phone keeps a 180px hero and scrolls to the button', async ({
  page,
}) => {
  await open(page, 844, 390);

  const hero = await box(page.locator(HERO));
  const art = await box(page.locator(PHONE_ART));

  expect(await scrolls(page)).toBe(true);
  await page.locator(BUTTON).scrollIntoViewIfNeeded();
  await expect(page.locator(BUTTON)).toBeInViewport();

  expect(hero.height).toBe(180);
  expect(art.height).toBe(hero.height);
});

// NFR-05
test('a tall phone gives the land two thirds of the hero', async ({ page }) => {
  await open(page, 427, 952);

  const hero = await box(page.locator(HERO));
  // The land is the only path that is a direct child of the drawing.
  const land = await box(page.locator(`${PHONE_ART} > path`));

  expect((land.y + land.height - hero.y) / hero.height).toBeCloseTo(2 / 3, 2);
});

// NFR-03
test('the right details open the map and set the session cookie', async ({
  context,
  page,
}) => {
  await page.goto('/sign-in');
  await signIn(page, SYNTHETIC.email, SYNTHETIC.password);
  await page.waitForURL(url => url.pathname === '/');

  const cookie = (await context.cookies()).find(
    ({ name }) => name === SESSION_COOKIE
  );

  expect(cookie).toMatchObject({ httpOnly: true, secure: true });
});

// NFR-03
test('a signed-in visitor to the sign-in page gets the map', async ({
  page,
}) => {
  await page.goto('/sign-in');
  await signIn(page, SYNTHETIC.email, SYNTHETIC.password);
  await page.waitForURL(url => url.pathname === '/');
  await page.goto('/sign-in');

  await expect(page).toHaveURL(url => url.pathname === '/');
});

// NFR-03
test('a return-to address on another site opens the map instead', async ({
  page,
}) => {
  await page.goto('/sign-in?returnTo=https://example.test/');
  await signIn(page, SYNTHETIC.email, SYNTHETIC.password);

  await page.waitForURL(url => url.pathname === '/');

  expect(new URL(page.url()).origin).toBe('http://localhost:3000');
});
