import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { fixtureStateFor } from '@ks/lib/design/check.mts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { FIXTURES } from '@ks/server/auth/fixtures.mts';

/** The saved session of the researcher fixture Account. */
export const RESEARCHER_STATE = fixtureStateFor(FIXTURES[0].email);

// A synthetic Person with one Pin: a birth on 1 March 1850 at a point in the Western Cape.
export const MARIA = {
  born: '1850',
  bornReading: '1850',
  deceased: true,
  died: '1910',
  diedReading: '1910',
  givenNames: 'Maria',
  id: '01900000-0000-7000-9000-0000000000a1',
  maidenName: '',
  surname: 'Rossouw',
  variants: [],
};
export const BIRTH = {
  date1: '1850-03-01',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000a1',
  latitude: -33.9,
  longitude: 18.4,
  personId: MARIA.id,
  placeId: '01900000-0000-7000-a000-0000000000a1',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1850-03-01'), validTo: toDay('1850-03-02') },
};

export const zoomOf = (page: Page) =>
  page.evaluate(() => (window as unknown as TestWindow).kinscapeMap.getZoom());

/**
 * Serves the routes that a Person or Place pick of Maria reads: the Parent links, the details of
 * her birth Pin and her Pins. `extra` adds fields to her Pin.
 */
export const routeMaria = async (
  page: Page,
  details: unknown,
  extra: Record<string, unknown> = {}
) => {
  await page.route('**/data/parent-links', route =>
    route.fulfill({ json: [] })
  );
  await page.route(`**/data/pins/${BIRTH.id}`, route =>
    route.fulfill({ json: details })
  );
  await page.route(`**/data/people/${MARIA.id}/pins`, route =>
    route.fulfill({
      json: {
        person: MARIA,
        pins: [{ ...BIRTH, chain: [], ...extra }],
        unmapped: [],
      },
    })
  );
};

/** Types "Ross" in the search field and picks Maria. Returns the field. */
export const pickMaria = async (page: Page) => {
  const field = page.getByRole('combobox', {
    name: 'Search people and places',
  });

  await expect(field).toBeEnabled();
  await field.fill('Ross');
  await page.getByText('Rossouw, Maria').click();

  return field;
};

/** Waits for the map to centre on the ocean group at zoom 6, with one Unmapped pin to give a place. */
export const expectOceanGroup = async (page: Page) => {
  await expect.poll(() => zoomOf(page)).toBeCloseTo(6, 1);
  await expect(
    page.getByRole('button', { exact: true, name: 'No known place · 1 Pin' })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^Give a place/ })).toHaveCount(
    1
  );
};
