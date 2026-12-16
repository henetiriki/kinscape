import type { PlacePrecision } from '#ks/lib/domain/places/types.ts';

/** The `place` values that give a precision. */
const PLACE_VALUES = new Map<string, PlacePrecision>([
  ['city', 'town'],
  ['county', 'district'],
  ['district', 'district'],
  ['farm', 'farm'],
  ['hamlet', 'town'],
  ['house', 'street'],
  ['neighbourhood', 'suburb'],
  ['state', 'province'],
  ['suburb', 'suburb'],
  ['town', 'town'],
  ['village', 'town'],
]);

/**
 * The precision of an OpenStreetMap result (#878 Q9, GEO.3 D3). It reads the `osm_key` and
 * `osm_value` tags, so any OpenStreetMap service can use it. Any other pair gives `approximate`.
 */
export const precisionOf = (key: string, value: string): PlacePrecision => {
  if (key === 'building') {
    return 'building';
  }

  if (key === 'highway') {
    return 'street';
  }

  if (key === 'landuse' && value === 'farmyard') {
    return 'farm';
  }

  return (
    (key === 'place' ? PLACE_VALUES.get(value) : undefined) ?? 'approximate'
  );
};
