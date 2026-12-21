import type { spanOf } from '@ks/lib/domain/pins/span.mts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';

/** The two orders of ids: the earlier Baptism holds the lower id, then the higher. */
export const BAPTISM_ID_ORDERS = [
  ['a1', 'a2'],
  ['a2', 'a1'],
];

/**
 * Two Baptisms of a Person born in 1850, in 1848 and in 1849. `make` builds a Pin from an id, a date and
 * the life of the Person.
 */
export const baptismsBeforeBirth = <Pin>(
  make: (id: string, date: string, life: Parameters<typeof spanOf>[1]) => Pin,
  idOf1848: string,
  idOf1849: string
) => {
  const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };

  return {
    early: make(idOf1848, '1848-03-01', life),
    late: make(idOf1849, '1849-03-01', life),
  };
};
