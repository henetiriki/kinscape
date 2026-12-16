import { describe, expect, it } from 'vitest';

import { precisionOf } from '@ks/lib/domain/places/osm-precision.mts';

// PIN-01
describe('precisionOf', () => {
  it.each([
    ['building', 'yes', 'building'],
    ['building', 'house', 'building'],
    ['place', 'farm', 'farm'],
    ['landuse', 'farmyard', 'farm'],
    ['place', 'house', 'street'],
    ['highway', 'residential', 'street'],
    ['highway', 'primary', 'street'],
    ['place', 'suburb', 'suburb'],
    ['place', 'neighbourhood', 'suburb'],
    ['place', 'hamlet', 'town'],
    ['place', 'village', 'town'],
    ['place', 'town', 'town'],
    ['place', 'city', 'town'],
    ['place', 'county', 'district'],
    ['place', 'district', 'district'],
    ['place', 'state', 'province'],
  ] as const)('maps %s=%s to %s', (key, value, precision) => {
    expect(precisionOf(key, value)).toBe(precision);
  });

  it.each([
    ['place', 'island'],
    ['landuse', 'residential'],
    ['amenity', 'school'],
    ['boundary', 'administrative'],
    ['place', 'constructor'],
  ])('gives approximate for %s=%s', (key, value) => {
    expect(precisionOf(key, value)).toBe('approximate');
  });
});
