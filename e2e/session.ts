import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { settled } from '@ks/e2e/settled';

/** The synthetic Account behind the test-only memory adapters (e2e/auth.setup.ts). */
export const SYNTHETIC = {
  email: 'synthetic@example.test',
  password: 'synthetic-password',
};

/** A browser with no session: a signed-in visitor never sees the sign-in form. */
export const SIGNED_OUT = { cookies: [], origins: [] };

/** The `test.use` options of a test that signs in on its own, so it does not end the shared session. */
export const OWN_SESSION = {
  storageState: SIGNED_OUT,
  viewport: { height: 800, width: 1280 },
};

/** Fills the sign-in form that the page shows, and sends it. */
export const sendSignIn = async (
  page: Page,
  { email, password }: { email: string; password: string }
) => {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

// Signs in through the form and waits for the map route.
export const submitSignIn = async (
  page: Page,
  credentials: { email: string; password: string }
) => {
  await page.goto('/sign-in');
  await settled(page);
  await sendSignIn(page, credentials);
  await page.waitForURL(url => url.pathname === '/');
};

// Signs in through the form, waits for the map, and saves the session at `path`.
export const signIn = async (
  page: Page,
  credentials: { email: string; password: string },
  path: string
) => {
  await submitSignIn(page, credentials);
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  await page.context().storageState({ path });
};

// Signs out through the Account menu. Sign-out ends with a client navigation to /sign-in and then a
// document load. Only the `load` event of that document proves it finished: a `page.goto` before that
// event aborts the load. `waitForURL` returns after the client navigation, so it is too early.
export const signOut = async (page: Page) => {
  const loaded = page.waitForEvent(
    'load',
    p => new URL(p.url()).pathname === '/sign-in'
  );

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await loaded;
};
