import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  FirstPin,
  MapPin,
  UnmappedPin,
} from '#ks/lib/domain/pins/types.ts';

import { asDay, toDay } from '#ks/lib/domain/boundaries/model.mts';
import { firstDay } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MIN_DAY } from '#ks/lib/domain/map/map-date.mts';
import { inMaxBounds } from '#ks/lib/domain/map/view.mts';
import { byPinOrder } from '#ks/lib/domain/pins/order.mts';
import { nearestShownDay, shownDays } from '#ks/lib/domain/pins/shown.mts';

type Shown<P extends UnmappedPin> = { day: Day; pin: P };

/**
 * The Map date for a Pin: the first day of its date, from `MIN_DAY` to `lastDay`, moved to the
 * nearest day on which the Pin shows. `undefined` if it shows on no day from `MIN_DAY` to `lastDay`.
 * The clamp comes first, because `nearestShownDay` can give a day before `MIN_DAY`.
 */
const dayOf = (
  pin: UnmappedPin,
  years: number,
  lastDay: Day
): Day | undefined => {
  const start = toDay(firstDay(pin.date1));
  const clamped = asDay(Math.min(Math.max(start, MIN_DAY), lastDay));

  return nearestShownDay(
    [{ ...pin, shown: shownDays(pin, years) }],
    clamped,
    lastDay
  );
};

/** Whether the map can place the Pin: an Unmapped pin has no position, and the ocean group is in the bounds. */
const inBounds = (pin: MapPin | UnmappedPin): boolean =>
  !('latitude' in pin) || inMaxBounds(pin);

/** The Pins of one Person that the map can show, in order, with their Map dates. */
const showable = <P extends UnmappedPin>(
  pins: P[],
  years: number,
  lastDay: Day
): Shown<P>[] =>
  pins
    .filter(inBounds)
    .toSorted(byPinOrder)
    .flatMap(pin => {
      const day = dayOf(pin, years, lastDay);

      return day === undefined ? [] : [{ day, pin }];
    });

/** The first Pin of a Person that the keeper keeps and the map can show (EXP-04). The Pins are all `MapPin` or all `UnmappedPin` (PIN-10). */
export const firstPinOf = <P extends UnmappedPin>(
  pins: P[],
  keeps: (pin: P) => boolean,
  years: number,
  lastDay: Day
): FirstPin => {
  if (pins.length === 0) return { kind: 'none' };

  const shown = showable(pins, years, lastDay);
  const kept = shown.find(({ pin }) => keeps(pin));

  if (kept) return { ...kept, kind: 'kept' };
  if (shown[0]) return { ...shown[0], kind: 'hidden' };

  return { kind: 'off-map' };
};
