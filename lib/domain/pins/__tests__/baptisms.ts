import type { spanOf } from '@ks/lib/domain/pins/span.mts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';

/** The two orders of ids: the earlier Baptism holds the lower id, then the higher. */
export const BAPTISM_ID_ORDERS = [
  ['a1', 'a2'],
  ['a2', 'a1'],
];

/** Two Baptisms of a Person born in 1850, in 1848 and in 1849. `pinOf` is the builder of the test file. */
export const baptismsBeforeBirth = <Pin>(
  pinOf: (
    eventType: 'baptism',
    qualifier: 'EXACT',
    date: string,
    options: { id: string; life: Parameters<typeof spanOf>[1] }
  ) => Pin,
  idOf1848: string,
  idOf1849: string
) => {
  const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };

  return {
    early: pinOf('baptism', 'EXACT', '1848-03-01', { id: idOf1848, life }),
    late: pinOf('baptism', 'EXACT', '1849-03-01', { id: idOf1849, life }),
  };
};
