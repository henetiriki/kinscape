import type { BrowserContext } from '@playwright/test';

import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { sep } from 'node:path';

import { appRoutes, PUBLIC_PATHS } from '#ks/scripts/safety.mts';

const SESSION_COOKIE = '__Host-kinscape-session';

// Every test here starts signed out.
test.use({ storageState: { cookies: [], origins: [] } });

// A well-formed token no session has: it passes the proxy's cookie check and fails the full one.
const forge = async (context: BrowserContext) =>
  context.addCookies([
    {
      domain: 'localhost',
      httpOnly: true,
      name: SESSION_COOKIE,
      path: '/',
      sameSite: 'Lax',
      secure: true,
      value: 'x'.repeat(43),
    },
  ]);

/** Every route the app serves, from the files under app/ (scripts/__tests__/gate.test.ts checks the same list). */
const ROUTES = appRoutes(
  readdirSync('app', { recursive: true }).map(name =>
    `app/${String(name)}`.split(sep).join('/')
  )
);

// NFR-03
for (const path of ['/', '/screens/people-loading']) {
  test(`signed out, ${path} shows only the sign-in page`, async ({ page }) => {
    await page.goto(path);

    await expect(page).toHaveURL(url => url.pathname === '/sign-in');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('returnTo')).toBe(path);
  });
}

// NFR-03
test('a forged session cookie shows the sign-in page, not the map', async ({
  context,
  page,
}) => {
  await forge(context);
  await page.goto('/');

  await expect(page).toHaveURL(url => url.pathname === '/sign-in');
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
    await forge(context);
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
  ] as const;

  for (const [path, status] of urls) {
    const response = await page.request.get(path, { maxRedirects: 0 });

    expect(response.status(), path).toBe(status);
    expect(response.headers()['x-robots-tag'], path).toBe('noindex');
  }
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
  expect(body.sources.map(row => row.id).toSorted()).toEqual([
    'afrith-provinces-1910',
    'afrith-provinces-1994',
    'basutoland-records',
    'cory-rise',
    'hdx-cod-ab-zaf',
    'hertslet-africa',
    'natural-earth-admin-1',
    'natural-earth-admin-1-v4',
    'stow-native-races',
    'theal-history',
    'theal-history-1795',
    'theal-history-1873',
    'war-office-native-tribes',
  ]);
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
