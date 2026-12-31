import type { BoundaryData, Day } from '@ks/lib/domain/boundaries/types.ts';

/**
 * A synthetic lookup for tests: a square from 27° E to 29° E and 27° S to 25° S holds the Polity `a`,
 * named `Alpha`, from `validFrom` to `validTo`. A `null` end means that it is current.
 */
export const squareLookup = (
  validFrom: Day,
  validTo: Day | null
): BoundaryData => ({
  boundaries: [
    {
      cites: [],
      confidence: 'high',
      contested: false,
      endKind: validTo === null ? null : 'event',
      file: 'f',
      geometry: {
        coordinates: [
          [
            [
              [27, -27],
              [29, -27],
              [29, -25],
              [27, -25],
              [27, -27],
            ],
          ],
        ],
        type: 'MultiPolygon',
      },
      level: 'polity',
      polity: 'a',
      source: 's',
      startKind: 'event',
      validFrom,
      validTo,
    },
  ],
  names: [{ name: 'Alpha', polity: 'a', validFrom, validTo }],
  parents: [],
  polities: [],
  sources: [],
  types: [],
});
