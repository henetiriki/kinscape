import type { Place } from '@ks/lib/domain/places/types.ts';

/** One row of an area Spec: the Polity, its first day, the precision, the source, and the places inside and outside. */
export type AreaRow = [string, string, string, string, Point[], Point[]];

export type Point = Pick<Place, 'latitude' | 'longitude'>;

/** [lat, lon] */
export type Position = [number, number];
