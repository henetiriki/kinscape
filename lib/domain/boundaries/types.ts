import type { z } from 'zod';

import type {
  boundaryFeature,
  nameRow,
  polityRow,
  sourceRow,
} from '@ks/lib/domain/boundaries/schemas.mts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

export type BoundaryData = {
  boundaries: BoundaryVersion[];
  names: PolityName[];
  polities: Polity[];
  sources: Source[];
};

export type BoundaryVersion = { file: string } & Pick<
  z.output<typeof boundaryFeature>,
  'geometry'
> &
  z.output<typeof boundaryFeature>['properties'];

/** UTC days since 1652-01-01, made only by `toDay`, `asDay` and `dayOf`. */
export type Day = { brand: 'Day' } & number;

/** What `politiesAt` and `politiesOver` read. `BoundaryData` fits it with no change. */
export type PolityLookup = {
  boundaries: Pick<
    BoundaryVersion,
    'geometry' | 'polity' | 'validFrom' | 'validTo'
  >[];
  names: Pick<PolityName, 'name' | 'polity' | 'validFrom' | 'validTo'>[];
};

export type PolityName = z.output<typeof nameRow>;

/** The days that a list of rows holds. A joined part holds the rows of its first day. */
export type PolityPart = { rows: PolityRow[] } & Validity;

/** A Polity that holds a point, and its name on the day. */
export type PolityRow = Pick<PolityName, 'name' | 'polity'>;

/** `processing` is what was done to the data, such as clipping and simplifying. */
export type Source = z.output<typeof sourceRow>;

type Polity = z.output<typeof polityRow>;
