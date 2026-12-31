import type { Version } from '@ks/scripts/__tests__/types.ts';

/** A rectangle as the coordinates of a `MultiPolygon`. */
export const box = (w: number, s: number, e: number, n: number) => [
  [
    [
      [w, s],
      [e, s],
      [e, n],
      [w, n],
      [w, s],
    ],
  ],
];

export const source = {
  attribution: 'a',
  author: 'b',
  dateChecked: '2026-01-01',
  id: 's1',
  layer: 'l',
  licence: 'CC0-1.0',
  licenceLink: 'https://example.com',
  title: 't',
};

/** A Boundary version as a GeoJSON Feature. A missing field gets a valid value; `endKind` gets `null`. */
export const version = (v: Version) => ({
  geometry: {
    coordinates: v.coordinates ?? box(0, 0, 1, 1),
    type: 'MultiPolygon',
  },
  properties: {
    cites: v.cites ?? [],
    confidence: v.confidence ?? 'high',
    contested: v.contested ?? false,
    endKind: v.endKind === undefined ? null : v.endKind,
    level: v.level ?? 'polity',
    polity: v.polity ?? 'p1',
    source: v.source ?? 's1',
    startKind: v.startKind ?? 'event',
    validFrom: v.validFrom ?? 0,
    validTo: v.validTo === undefined ? null : v.validTo,
  },
  type: 'Feature',
});
