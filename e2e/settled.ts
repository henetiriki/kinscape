import type { Page } from '@playwright/test';

/**
 * Waits until the page has hydrated and no query is in flight. Then it waits until React has
 * revealed each streamed Suspense boundary and the fonts are ready. If the page has a map, it also
 * waits until the map has loaded. A load-state wait returns before hydration, so a test that needs
 * a ready page calls this, or waits for a named response. Two animation frames come first, so a
 * query that a click started has begun before the helper reads the marker. React reveals streamed
 * content some time after the shell, while the marker already shows. Until then the DOM holds a
 * `template` with the id "B:<n>" and a hidden element with the id "S:<n>".
 */
export const settled = async (page: Page) => {
  await page.evaluate(
    () =>
      new Promise<void>(done => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      })
  );
  await page.locator('[data-e2e-settled]').waitFor({ state: 'attached' });
  await page.waitForFunction(
    () => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]')
  );
  await page.evaluate(async () => {
    await document.fonts.ready;

    const map = (window as unknown as { kinscapeMap?: { loaded(): boolean } })
      .kinscapeMap;

    while (map && !map.loaded()) {
      await new Promise(done => setTimeout(done, 100));
    }
  });
};
