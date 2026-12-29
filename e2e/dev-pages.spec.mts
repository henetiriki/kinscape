import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { forgeSession } from '#ks/e2e/forged-session.mts';

// The second server in playwright.config.ts: a production build without KINSCAPE_DEV_PAGES, so the
// screens give a 404, as on a production deployment. Each test starts with no session
// (below) and forges or makes its own, as the two servers may share one `session` table.
test.use({
  baseURL: 'http://localhost:3001',
  storageState: { cookies: [], origins: [] },
});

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

// Each of the PAGES.length × ASKS.length requests, named by its segment and headers.
const REQUESTS = PAGES.flatMap(([path, segment]) =>
  ASKS.map(ask => {
    const headers = Object.fromEntries(
      Object.entries(ask).map(([name, value]) => [
        name,
        value === '<segment>' ? segment : value,
      ])
    );

    return { headers, name: `${segment} ${JSON.stringify(headers)}`, path };
  })
);

// The status of each request.
const statuses = async (page: Page) => {
  const found: [name: string, status: number][] = [];

  for (const { headers, name, path } of REQUESTS) {
    const response = await page.request.get(path, { headers, maxRedirects: 0 });

    found.push([name, response.status()]);
  }

  return found;
};

const ALL_HIDDEN = REQUESTS.map(({ name }) => [name, 404]);

// NFR-03
test('the screens are 404 with a forged session cookie', async ({
  context,
  page,
}) => {
  await forgeSession(context);
  expect(await statuses(page)).toEqual(ALL_HIDDEN);
});

// NFR-03
test('the screens are 404 when signed in', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('synthetic@example.test');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(url => url.pathname === '/');

  expect(await statuses(page)).toEqual(ALL_HIDDEN);
});
