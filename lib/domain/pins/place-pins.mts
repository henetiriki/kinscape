import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { MapPin, PlacePins } from '#ks/lib/domain/pins/types.ts';

import { inMaxBounds } from '#ks/lib/domain/map/view.mts';
import { nearestShownDay, shownPins } from '#ks/lib/domain/pins/shown.mts';

/**
 * What the pins of one Place do on the Map date (EXP-04). A Pin counts only if the map can show it:
 * inside `MAX_BOUNDS`, with a shown day from `MIN_DAY` to `lastDay` (D8).
 *
 * - `shown`: a kept Pin shows on `mapDay`.
 * - `jump`: no kept Pin shows on `mapDay`. `day` is the nearest day of a kept Pin (D1, D2).
 * - `hidden`: the map can show a Pin, and the filters hide each one.
 * - `none`: the map can show no Pin.
 */
export const placePinsOf = (
  pins: MapPin[],
  keeps: (pin: MapPin) => boolean,
  years: number,
  mapDay: Day,
  lastDay: Day
): PlacePins => {
  const showable = shownPins(pins.filter(inMaxBounds), years).filter(
    pin => nearestShownDay([pin], mapDay, lastDay) !== undefined
  );

  if (showable.length === 0) return { kind: 'none' };

  const day = nearestShownDay(showable.filter(keeps), mapDay, lastDay);

  if (day === undefined) return { kind: 'hidden' };

  return day === mapDay ? { kind: 'shown' } : { day, kind: 'jump' };
};
