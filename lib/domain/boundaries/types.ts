import type { z } from 'zod';

import type {
  boundaryFeature,
  kind,
  nameRow,
  parentRow,
  polityRow,
  sourceRow,
  typeRow,
} from '@ks/lib/domain/boundaries/schemas.mts';

export type BoundaryData = {
  boundaries: BoundaryVersion[];
  names: PolityName[];
  parents: PolityParent[];
  polities: Polity[];
  sources: Source[];
  types: PolityType[];
};

export type BoundaryVersion = { file: string } & Pick<
  z.output<typeof boundaryFeature>,
  'geometry'
> &
  z.output<typeof boundaryFeature>['properties'];

/** West, south, east and north of a shape. */
export type Box = [west: number, south: number, east: number, north: number];

export type Coordinates = BoundaryVersion['geometry']['coordinates'];

/** UTC days since 1652-01-01, made only by `toDay`, `asDay` and `dayOf`. */
export type Day = { brand: 'Day' } & number;

/** What the first or the last day of a Boundary version stands for. */
export type Kind = z.output<typeof kind>;

/** `processing` is what was done to the data, such as clipping and simplifying. */
export type Source = z.output<typeof sourceRow>;

type Polity = z.output<typeof polityRow>;

type PolityName = z.output<typeof nameRow>;

type PolityParent = z.output<typeof parentRow>;

type PolityType = z.output<typeof typeRow>;
