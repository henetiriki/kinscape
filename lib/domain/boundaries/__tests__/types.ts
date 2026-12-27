import type { Place } from '@ks/lib/domain/places/types.ts';

export type Point = Pick<Place, 'latitude' | 'longitude'>;

/** [lat, lon] */
export type Position = [number, number];
