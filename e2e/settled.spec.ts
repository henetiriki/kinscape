import { expect, test } from '@playwright/test';

import { settled } from '@ks/e2e/settled';

// React leaves a `template` with the id "B:<n>" for each Suspense boundary that it has not revealed.
// The marker can show first: React reveals streamed content some time after the shell (B1443).
test('settled waits while a streamed Suspense boundary is pending', async ({
  page,
}) => {
  await page.setContent(
    '<span data-e2e-settled hidden></span><template id="B:0"></template><div hidden id="S:0"></div>'
  );

  const waiting = settled(page).then(() => 'returned');
  const early = await Promise.race([
    waiting,
    new Promise<string>(done => setTimeout(() => done('waiting'), 500)),
  ]);

  expect(early).toBe('waiting');
  await page.evaluate(() => {
    document.querySelector('template')?.remove();
    document.querySelector('[id^="S:"]')?.remove();
  });
  expect(await waiting).toBe('returned');
});
