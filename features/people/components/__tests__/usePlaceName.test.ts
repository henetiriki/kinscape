import { expect, it } from 'vitest';

import { atPinPoint } from '@ks/features/people/components/usePlaceName';

// EXP-04
const PLACE = { latitude: -29.12, longitude: 26.21 };

it('is true when the point of the Pin lies at the Place', () => {
  expect(atPinPoint(PLACE, { ...PLACE })).toBe(true);
});

it('is false when only the latitude differs', () => {
  expect(atPinPoint(PLACE, { ...PLACE, latitude: -30 })).toBe(false);
});

it('is false when only the longitude differs', () => {
  expect(atPinPoint(PLACE, { ...PLACE, longitude: 27 })).toBe(false);
});

it('is false when the Pin has no point', () => {
  expect(atPinPoint(PLACE, undefined)).toBe(false);
});
