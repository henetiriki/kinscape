import type {
  BoundaryData,
  BoundaryVersion,
} from '@ks/lib/domain/boundaries/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';

/** A synthetic Boundary version of the level `polity` for the days of the test. */
export const version = (from: string, to: null | string): BoundaryVersion => ({
  cites: [],
  confidence: 'high',
  contested: false,
  endKind: to === null ? null : 'event',
  file: 'f',
  geometry: { coordinates: [], type: 'MultiPolygon' },
  level: 'polity',
  polity: 'p',
  source: 's',
  startKind: 'event',
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

/** A synthetic area: the square from 0, 0 to 1, 1. */
export const UNIT_SQUARE: BoundaryVersion['geometry'] = {
  coordinates: [
    [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
    ],
  ],
  type: 'MultiPolygon',
};

export const dataOf = (...boundaries: BoundaryVersion[]): BoundaryData => ({
  boundaries,
  names: [],
  parents: [],
  polities: [],
  sources: [],
  types: [],
});
