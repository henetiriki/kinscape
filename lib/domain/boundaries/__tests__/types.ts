import type { Kind as BoundaryKind } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

/** One row of an area Spec: the Polity, its first day, the precision, the source, and the places inside and outside. */
export type AreaRow = [string, string, string, string, Point[], Point[]];

/** One row of the Spec table of a List: the shape of a Polity that starts on `first`. */
export type ListRow = {
  /** Whether the first day is new or changed. */
  changedStart: boolean;
  /** The end day of a shape that ends the area, with its end kind. */
  end?: [string, Exclude<BoundaryKind, 'unknown'>];
  first: string;
  /** The first day of the next shape, if it starts on the end day of this one. */
  next?: string;
  /** A place that the row adds, or that the shape holds. */
  place?: Position;
  polity: string;
  precision: Precision;
  startKind: Exclude<BoundaryKind, 'unknown'>;
};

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
