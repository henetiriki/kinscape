import { expect, test } from '@playwright/test';

import { SIGNED_OUT, submitSignIn } from '@ks/e2e/session';
import { FIXTURES, MARIA } from '@ks/server/auth/fixtures.mts';

const [researcher, family, alone] = FIXTURES;

// These start signed out: a signed-in visitor never sees the form.
test.use({ storageState: SIGNED_OUT });

// The fixture server hides the screens, as production does.
test('the fixture server gives 404 for a screen', async ({ page }) => {
  const response = await page.goto('/screens/people-loading');

  expect(response?.status()).toBe(404);
});

// NFR-03
test('the researcher fixture Account signs in and sees no People', async ({
  page,
}) => {
  await submitSignIn(page, researcher);
  await page.goto('/people');

  await expect(page.getByText('No people yet')).toBeVisible();
});

// NFR-03
test('the family fixture Account sees 13 People, the Relationships and the form of Maria', async ({
  page,
}) => {
  await submitSignIn(page, family);
  await page.goto('/people');

  await expect(
    page.getByText('13 people in this Tree, by surname')
  ).toBeVisible();

  await page.goto(`/people/${MARIA.id}/relationships`);

  for (const [group, links, names] of [
    [
      'Parents',
      '3 links',
      ['Rossouw, Jacobus', 'Nel, Johanna Petronella', 'Visser, Cornelis'],
    ],
    [
      'Spouses',
      '3 links',
      ['van Wyk, Gerrit', 'Fourie, Pieter', 'Botha, Hendrik Willem'],
    ],
    ['Children', '2 links', ['du Toit, Hendrik Willem', 'du Toit, Susanna']],
  ] as const) {
    const region = page.getByRole('region', { name: group });

    await expect(region.getByText(links, { exact: true })).toBeVisible();

    for (const name of names) {
      await expect(region.getByText(name, { exact: true })).toBeVisible();
    }
  }

  await page.goto(`/people/${MARIA.id}`);

  await expect(page.getByLabel('Maiden name')).toHaveValue('Rossouw');
  await expect(page.getByLabel('Notes')).toHaveValue(MARIA.notes!);

  for (const variant of MARIA.variants) {
    await expect(page.getByText(variant, { exact: true })).toBeVisible();
  }
});

// NFR-03
test('the alone fixture Account sees one Person and no Relationship', async ({
  page,
}) => {
  await submitSignIn(page, alone);
  await page.goto('/people');

  await expect(
    page.getByText('1 person in this Tree, by surname')
  ).toBeVisible();

  await page.goto(`/people/${MARIA.id}/relationships`);

  for (const title of ['Parents', 'Spouses', 'Children']) {
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
  }

  await expect(page.getByText('0 links')).toHaveCount(3);
});
