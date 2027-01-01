import type { Kind } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

/** One row of an area Spec: the Polity, its first day, the precision, the source, and the places inside and outside. */
export type AreaRow = [string, string, string, string, Point[], Point[]];

/** A row of a Spec table that `expectAreaRow` checks. */
export type ListRow = {
  /** The end day of a shape that ends the area, with its end kind. */
  end?: [string, Exclude<Kind, 'unknown'>];
  first: string;
  /** The first day of the next shape, which starts on the end day of this one. */
  next?: string;
  polity: string;
  precision: Precision;
  startKind: Exclude<Kind, 'unknown'>;
};

/** A row of a Spec table that `testListRows` checks: a `ListRow` with its test place. */
export type PlacedListRow = {
  /** Whether the first day is new or changed. */
  changedStart: boolean;
  /** A place that the row adds, or that the shape holds. */
  place?: Position;
} & ListRow;

export type Point = Pick<Place, 'latitude' | 'longitude'>;

/** [lat, lon] */
export type Position = [number, number];

/** A shape of a plan table: the district, its first day, the precision and source of that day, a place inside the shape and one outside it on that day, and its confidence. A row with no confidence is `low`. */
export type Row = [
  polity: string,
  from: string,
  precision: string,
  source: string,
  inside: Point,
  outside: Point,
  confidence?: 'high' | 'low',
];
