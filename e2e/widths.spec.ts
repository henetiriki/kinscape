import { expect, test } from '@playwright/test';

import screens from '@ks/design/screens.json';
import { wideAt } from '@ks/e2e/sideways';

// NFR-05: no screen scrolls sideways at a phone, tablet or small desktop width.

const routes = [...new Set(screens.screens.map(({ route }) => route))];

for (const route of routes) {
  test(`${route} does not scroll sideways`, async ({ page }) => {
    // The test loads the route once at each size. A route with 2000 People, such as `/people`, takes about 3 s a load on CI.
    test.slow();

    // A signed-in visitor never sees the sign-in page.
    if (route.startsWith('/sign-in')) await page.context().clearCookies();

    const wide = await wideAt(page, route);

    expect(wide, `${route} scrolls sideways by`).toEqual([]);
  });
}
