import type { Place } from '@ks/lib/domain/places/types.ts';

/** One row of an area Spec: the Polity, its first day, the precision, the source, and the places inside and outside. */
export type AreaRow = [string, string, string, string, Point[], Point[]];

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
