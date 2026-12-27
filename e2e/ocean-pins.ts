import type { Page } from '@playwright/test';

import type { TestWindow } from '@ks/e2e/types';

import { goTo } from '@ks/e2e/map-points';
import { settled } from '@ks/e2e/settled';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { OCEAN_POINT } from '@ks/lib/domain/map/view.mts';

// Synthetic: a residence from 1840 to 1855 with no Place, and a birth in 1850 and one in 1880, each with no Place.
export const RESIDENCE = {
  date1: '1840',
  date2: '1855',
  eventType: 'residence',
  id: '01900000-0000-7000-b000-0000000000c1',
  personId: '01900000-0000-7000-9000-0000000000c1',
  qualifier: 'FROM',
  span: { validFrom: toDay('1840-01-01'), validTo: toDay('1856-01-01') },
};
export const BIRTH = {
  date1: '1850',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000c2',
  personId: '01900000-0000-7000-9000-0000000000c2',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1850-01-01'), validTo: toDay('1851-01-01') },
};
export const LATE_BIRTH = {
  date1: '1880',
  eventType: 'birth',
  id: '01900000-0000-7000-b000-0000000000c3',
  personId: '01900000-0000-7000-9000-0000000000c3',
  qualifier: 'EXACT',
  span: { validFrom: toDay('1880-01-01'), validTo: toDay('1881-01-01') },
};

/**
 * Loads the map with these Unmapped pins, centres it on the ocean group (west of the first view),
 * and counts the requests for `/data/pins`.
 */
export const startOcean = async (page: Page, unmapped: unknown[]) => {
  const requests: string[] = [];

  page.on('request', request => {
    if (new URL(request.url()).pathname === '/data/pins') {
      requests.push(request.url());
    }
  });
  await page.route('**/data/pins', route =>
    route.fulfill({ json: { pins: [], unmapped } })
  );
  await page.goto('/');
  await goTo(page, '1850');
  await settled(page);
  await page.evaluate(
    ([longitude, latitude]) =>
      (window as unknown as TestWindow).kinscapeMap.jumpTo({
        center: [longitude + 1, latitude],
        zoom: 7,
      }),
    OCEAN_POINT
  );

  return requests;
};
