import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

/** What `politiesAt` and `politiesOver` read. `BoundaryData` fits it with no change. */
export type PolityLookup = {
  boundaries: ({
    contested?: BoundaryData['boundaries'][number]['contested'];
  } & Pick<
    BoundaryData['boundaries'][number],
    'geometry' | 'polity' | 'validFrom' | 'validTo'
  >)[];
  names: Pick<Name, 'name' | 'polity' | 'validFrom' | 'validTo'>[];
  parents: BoundaryData['parents'];
  types: BoundaryData['types'];
};

/** The days that a list of rows holds. A joined part holds the rows of its first day. `parents` are the parents of its rows on its first day. */
export type PolityPart = { parents: PolityRow[]; rows: PolityRow[] } & Validity;

/**
 * A Polity that holds a point, its name on the day and its data type on the day, such as `province`.
 * `contested` is true if the held version is a claim of a contested area.
 */
export type PolityRow = { contested?: true; type?: Type } & Pick<
  Name,
  'name' | 'polity'
>;

type Name = BoundaryData['names'][number];

type Type = BoundaryData['types'][number]['type'];
