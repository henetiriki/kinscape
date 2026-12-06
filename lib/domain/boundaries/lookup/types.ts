import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

/** What `politiesAt` and `politiesOver` read. `BoundaryData` fits it with no change. */
export type PolityLookup = {
  boundaries: Pick<
    BoundaryData['boundaries'][number],
    'geometry' | 'polity' | 'validFrom' | 'validTo'
  >[];
  names: Pick<Name, 'name' | 'polity' | 'validFrom' | 'validTo'>[];
};

/** The days that a list of rows holds. A joined part holds the rows of its first day. */
export type PolityPart = { rows: PolityRow[] } & Validity;

/** A Polity that holds a point, and its name on the day. */
export type PolityRow = Pick<Name, 'name' | 'polity'>;

type Name = BoundaryData['names'][number];
