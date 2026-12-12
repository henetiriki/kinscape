import type { Page } from '@playwright/test';

/**
 * Waits until the page has hydrated, no query is in flight, the fonts are ready and the map, if
 * the page has one, has loaded. `networkidle` returns before hydration, so a test that needs a
 * ready page calls this, or waits for a named response.
 */
export const settled = async (page: Page) => {
  await page.locator('[data-e2e-settled]').waitFor({ state: 'attached' });
  await page.evaluate(async () => {
    await document.fonts.ready;

    const map = (window as unknown as { kinscapeMap?: { loaded(): boolean } })
      .kinscapeMap;

    while (map && !map.loaded()) {
      await new Promise(done => setTimeout(done, 100));
    }
  });
};
