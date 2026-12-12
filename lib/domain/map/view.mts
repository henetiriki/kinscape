import type { Place } from '#ks/lib/domain/places/types.ts';

/** Panning stops at the edge of this box, so the map can't be lost: west, south, east, north. */
export const MAX_BOUNDS: [[number, number], [number, number]] = [
  [8, -42],
  [42, -14],
];

const [[WEST, SOUTH], [EAST, NORTH]] = MAX_BOUNDS;

/** Whether a point lies inside `MAX_BOUNDS`. */
export const inMaxBounds = ({
  latitude,
  longitude,
}: Pick<Place, 'latitude' | 'longitude'>): boolean =>
  longitude >= WEST &&
  longitude <= EAST &&
  latitude >= SOUTH &&
  latitude <= NORTH;

/** South Africa, Lesotho and eSwatini: west, south, east, north. */
export const FIRST_VIEW: [[number, number], [number, number]] = [
  [16, -35.5],
  [33.5, -21.5],
];
