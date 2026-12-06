import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

// The second server in playwright.config.ts: a production build without KINSCAPE_DEV_PAGES, so the
// screens give a 404, as on a production deployment. Each test starts with no session
// (below) and forges or makes its own, as the two servers may share one `session` table.
test.use({
  baseURL: 'http://localhost:3001',
  storageState: { cookies: [], origins: [] },
});

const SESSION_COOKIE = '__Host-kinscape-session';

// Every way Next asks for a page: a visit, a navigation's RSC payload, and both kinds of prefetch.
const ASKS = [
  {},
  { RSC: '1' },
  { 'Next-Router-Prefetch': '1', RSC: '1' },
  {
    'Next-Router-Prefetch': '1',
    'Next-Router-Segment-Prefetch': '<segment>',
    RSC: '1',
  },
];

// Each path with a segment to prefetch: its page, and the `/screens` layout above it.
const PAGES = [
  ['/screens/people-loading', '/screens/people-loading/__PAGE__'],
  ['/screens/people-loading', '/screens'],
] as const;

// The status of each ask, keyed by its segment and headers.
const statuses = async (page: Page) => {
  const found: Record<string, number> = {};

  for (const [path, segment] of PAGES) {
    for (const ask of ASKS) {
      const headers = Object.fromEntries(
        Object.entries(ask).map(([name, value]) => [
          name,
          value === '<segment>' ? segment : value,
        ])
      );
      const response = await page.request.get(path, {
        headers,
        maxRedirects: 0,
      });

      found[`${segment} ${JSON.stringify(headers)}`] = response.status();
    }
  }

  return found;
};

// Each of the PAGES.length × ASKS.length asks, with a 404.
const hidden = (found: Record<string, number>) =>
  Object.fromEntries(Object.keys(found).map(ask => [ask, 404]));

// NFR-03
test('the screens are 404 with a forged session cookie', async ({
  context,
  page,
}) => {
  await context.addCookies([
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

  const found = await statuses(page);

  expect(Object.keys(found)).toHaveLength(PAGES.length * ASKS.length);
  expect(found).toEqual(hidden(found));
});

// NFR-03
test('the screens are 404 when signed in', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('synthetic@example.test');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(url => url.pathname === '/');

  const found = await statuses(page);

  expect(Object.keys(found)).toHaveLength(PAGES.length * ASKS.length);
  expect(found).toEqual(hidden(found));
});
