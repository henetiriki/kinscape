import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { settled } from '@ks/e2e/settled';
import { openSources } from '@ks/e2e/sources-dialog';

// NFR-03: the map renders under the Content-Security-Policy (next.config.ts), with no violation.
test('the page loads and the map canvas renders', async ({ page }) => {
  const errors: Error[] = [];
  const violations: string[] = [];

  page.on('pageerror', error => errors.push(error));
  page.on('console', message => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await page.goto('/');

  const canvas = page.locator('canvas.maplibregl-canvas');

  await expect(canvas).toBeVisible();
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) =>
        Boolean(element.getContext('webgl2') ?? element.getContext('webgl'))
      )
    )
    .toBe(true);
  expect(errors).toEqual([]);
  expect(violations).toEqual([]);
});

// MAP-01, MAP-02: the basemap and Polity data all load.
test('the map loads its data files without a failed request', async ({
  page,
}) => {
  const failed: string[] = [];

  page.on('response', response => {
    if (response.status() >= 400) failed.push(response.url());
  });
  await page.goto('/');
  await settled(page);

  expect(failed).toEqual([]);
});

// MAP-05
test('the map pans and zooms', async ({ page }) => {
  const errors: Error[] = [];

  page.on('pageerror', error => errors.push(error));
  await page.goto('/');

  const canvas = page.locator('canvas.maplibregl-canvas');

  await expect(canvas).toBeVisible();

  const box = (await canvas.boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x + 120, centre.y + 60, { steps: 5 });
  await page.mouse.up();
  await page.mouse.wheel(0, -300);
  await page.getByRole('button', { name: 'Zoom out' }).click();

  expect(errors).toEqual([]);
  await expect(canvas).toBeVisible();
});

/** On desktop the credits text sits behind the "Credits" button. A press outside the card closes it, so this opens it again when needed. */
const creditsText = async (page: Page) => {
  const card = page.locator('[data-slot="credits"] p');

  if (!(await card.isVisible())) {
    await page.getByRole('button', { exact: true, name: 'Credits' }).click();
  }

  return card;
};

// MAP-02. The sources of the layer "Polities" stay credited while either row is on (#1663 plan D3).
test('the Polities rows toggle and drop their credits', async ({ page }) => {
  await page.goto('/');
  await settled(page);

  const row = page.getByRole('checkbox', { exact: true, name: 'Polities' });

  await expect(row).toBeChecked();
  await expect(await creditsText(page)).toContainText('Public Sans');
  await row.click();
  await expect(row).not.toBeChecked();
  await expect(await creditsText(page)).toContainText('Public Sans');
  await page.getByRole('checkbox', { name: 'African polities' }).click();
  await expect(await creditsText(page)).not.toContainText('Public Sans');
  await row.click();
  await expect(row).toBeChecked();
  await expect(await creditsText(page)).toContainText('Public Sans');
});

// NFR-08
test('the credits line opens the sources and attributions dialog', async ({
  page,
}) => {
  await page.goto('/');
  await settled(page);
  await expect(await creditsText(page)).toContainText(
    'Made with Natural Earth'
  );

  const dialog = await openSources(page);

  await expect(dialog.getByRole('row')).toHaveCount(64);
  for (const title of [
    'Select Constitutional Documents Illustrating South African History, 1795–1910',
    'The Natal handbook',
    'South Africa and the Transvaal War',
    'Encyclopaedia Britannica, 11th edition',
    'Elf Jahre Gouverneur in Deutsch-Südwestafrika',
    'Report on the Natives of South-West Africa and Their Treatment by Germany',
    'South African Native Affairs Commission, 1903–1905: Report with Annexures Nos. 1 to 9',
    'History, Resources and Productions of the Country between Cape Colony and Natal, or Kaffraria Proper',
    'The Early Annals of Kokstad and Griqualand East',
  ]) {
    await expect(dialog).toContainText(title);
  }
  await expect(dialog).toContainText('Public domain');
  await expect(dialog).toContainText('SIL Open Font Licence 1.1');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

// BND-01
test('the Polities route serves the 43 Polities and no other country', async ({
  page,
}) => {
  await page.goto('/');

  const response = await page.request.get('/map/polities.geojson');
  const { features } = await response.json();
  const of = (kind: string, key: 'name' | 'polity') =>
    new Set(
      features
        .filter(
          (f: { properties: { kind: string } }) => f.properties.kind === kind
        )
        .map((f: { properties: Record<string, string> }) => f.properties[key])
    );
  const names = of('label', 'name');

  expect(response.ok()).toBe(true);
  expect(of('boundary', 'polity').size).toBe(43);
  expect(of('label', 'polity').size).toBe(43);
  expect(names).toContain('Basutoland');
  expect(names).toContain('Lesotho');
  expect(names).toContain('eSwatini');
  expect(names).toContain('Swaziland');
  expect(names).not.toContain('Mozambique');
});

test('the old Polities route is gone for a signed-in Account', async ({
  page,
}) => {
  await page.goto('/');

  expect((await page.request.get('/data/polities')).status()).toBe(404);
});
