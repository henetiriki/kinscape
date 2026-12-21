import type { MapPin, UnmappedPin } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { isMapped } from '#ks/lib/domain/pins/map-pins.mts';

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

/** Whether the map can hold the Pin. An Unmapped pin goes to the ocean group, which is inside the bounds. */
export const pinInBounds = (pin: MapPin | UnmappedPin): boolean =>
  !isMapped(pin) || inMaxBounds(pin);

/** The closest zoom of the map. */
export const MAX_ZOOM = 10;

/** The map zoom is a float, so "at a limit" allows this much slack. */
export const ZOOM_TOLERANCE = 0.001;

/** The point of the ocean group, in the Atlantic west of Cape Point: longitude and latitude (PIN-10). */
export const OCEAN_POINT: [number, number] = [16.5, -34.5];

/** The zoom of a move to the ocean group: a phone 392px wide then shows the Cape coast (GEO.12). */
export const OCEAN_ZOOM = 6;

/** South Africa, Lesotho and eSwatini: west, south, east, north. */
export const FIRST_VIEW: [[number, number], [number, number]] = [
  [16, -35.5],
  [33.5, -21.5],
];
