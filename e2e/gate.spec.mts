import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { sep } from 'node:path';

import { CITED_SOURCES } from '#ks/__tests__/cited-sources.mts';
import { forgeSession } from '#ks/e2e/forged-session.mts';
import { appRoutes, PUBLIC_PATHS } from '#ks/scripts/safety.mts';

// Every test here starts signed out.
test.use({ storageState: { cookies: [], origins: [] } });

/** Every route the app serves, from the files under app/ (scripts/__tests__/gate.test.ts checks the same list). */
const ROUTES = appRoutes(
  readdirSync('app', { recursive: true }).map(name =>
    `app/${String(name)}`.split(sep).join('/')
  )
);

/** Asks for `path`, and the sign-in page comes in its place. */
const expectSignInAt = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page).toHaveURL(url => url.pathname === '/sign-in');
};

// NFR-03
for (const path of ['/', '/screens/people-loading']) {
  test(`signed out, ${path} shows only the sign-in page`, async ({ page }) => {
    await expectSignInAt(page, path);
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('returnTo')).toBe(path);
  });
}

// NFR-03
test('a forged session cookie shows the sign-in page, not the map', async ({
  context,
  page,
}) => {
  await forgeSession(context);
  await expectSignInAt(page, '/');
  await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(0);
});

// NFR-03, NFR-10: every route, with no cookie and with a forged one, is public or turns the
// request away: a redirect to the sign-in page, or 401 under /data/.
for (const { file, path } of ROUTES) {
  const isPublic = PUBLIC_PATHS.includes(path);

  test(`${path} (${file}) is ${isPublic ? 'public' : 'gated'} without a session and with a forged one`, async ({
    context,
    page,
  }) => {
    const check = async () => {
      const response = await page.request.get(path, { maxRedirects: 0 });

      if (isPublic) {
        expect(response.status()).toBe(200);
      } else if (response.status() === 401) {
        expect(await response.text()).toBe('');
      } else {
        expect(response.status()).toBe(307);
        expect(
          new URL(response.headers().location, 'http://localhost').pathname
        ).toBe('/sign-in');
      }
    };

    await check();
    await forgeSession(context);
    await check();
  });
}

// NFR-03
test('every response says noindex: a 401, a redirect, the sign-in page and a public file', async ({
  page,
}) => {
  const urls = [
    ['/data/pins', 401],
    ['/', 307],
    ['/sign-in', 200],
    ['/map/land.geojson', 200],
    ['/map/polities.geojson', 200],
    ['/glyphs/Public Sans SemiBold/0-255.pbf', 200],
  ] as const;

  for (const [path, status] of urls) {
    const response = await page.request.get(path, { maxRedirects: 0 });

    expect(response.status(), path).toBe(status);
    expect(response.headers()['x-robots-tag'], path).toBe('noindex');
  }
});

// NFR-02: only the map page asks for the map files early.
test('the sign-in page requests no map file', async ({ page }) => {
  const requested: string[] = [];

  page.on('request', request => {
    const { pathname } = new URL(request.url());

    if (/^\/(map\/polities\.geojson|glyphs\/)/.test(pathname)) {
      requested.push(pathname);
    }
  });
  await page.goto('/sign-in');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(requested).toEqual([]);
});

// NFR-03, NFR-08
test('the boundary file needs no session, is cached by the build and lists its sources', async ({
  page,
}) => {
  const response = await page.request.get('/map/polities.geojson', {
    maxRedirects: 0,
  });
  const body = (await response.json()) as {
    features: { properties: { kind: string } }[];
    sources: { id: string }[];
  };

  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/geo+json');
  expect(response.headers()['x-nextjs-cache']).toBe('HIT');
  expect(response.headers()['x-robots-tag']).toBe('noindex');
  expect(body.features.length).toBeGreaterThan(0);
  expect(
    body.features.filter(({ properties }) => properties.kind === 'border')
      .length
  ).toBeGreaterThan(0);
  expect(body.sources.map(row => row.id).toSorted()).toEqual(CITED_SOURCES);
});

// NFR-03
test('the sign-in page sends the security headers and no X-Powered-By', async ({
  page,
}) => {
  const headers = (await page.request.get('/sign-in')).headers();

  expect(headers['content-security-policy']).toContain(
    "frame-ancestors 'none'"
  );
  expect(headers['content-security-policy']).toContain(
    "worker-src 'self' blob:"
  );
  expect(headers['referrer-policy']).toBe('same-origin');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['permissions-policy']).toBe(
    'camera=(), microphone=(), geolocation=()'
  );
  expect(headers['x-powered-by']).toBeUndefined();
});
