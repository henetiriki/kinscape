import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { FirstPin, MapPin } from '#ks/lib/domain/pins/types.ts';

import { asDay, toDay } from '#ks/lib/domain/boundaries/model.mts';
import { firstDay } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MIN_DAY } from '#ks/lib/domain/map/map-date.mts';
import { MAX_BOUNDS } from '#ks/lib/domain/map/view.mts';
import { nearestShownDay, shownDays } from '#ks/lib/domain/pins/shown.mts';

type Shown = { day: Day; pin: MapPin };

const [[WEST, SOUTH], [EAST, NORTH]] = MAX_BOUNDS;

const inBounds = ({ latitude, longitude }: MapPin) =>
  longitude >= WEST &&
  longitude <= EAST &&
  latitude >= SOUTH &&
  latitude <= NORTH;

/** The order of the Pins: the start of the span, the end of the span, then the id (D1). */
const byOrder = (a: MapPin, b: MapPin): number =>
  a.span.validFrom - b.span.validFrom ||
  (a.span.validTo ?? Infinity) - (b.span.validTo ?? Infinity) ||
  a.id.localeCompare(b.id);

/**
 * The Map date for a Pin: the first day of its date, from `MIN_DAY` to `lastDay`, moved to the
 * nearest day on which the Pin shows. `undefined` if it shows on no day from `MIN_DAY` to `lastDay`.
 * The clamp comes first, because `nearestShownDay` can give a day before `MIN_DAY`.
 */
const dayOf = (pin: MapPin, years: number, lastDay: Day): Day | undefined => {
  const start = toDay(firstDay(pin.date1));
  const clamped = asDay(Math.min(Math.max(start, MIN_DAY), lastDay));

  return nearestShownDay(
    [{ ...pin, shown: shownDays(pin, years) }],
    clamped,
    lastDay
  );
};

/** The Pins of one Person that the map can show, in order, with their Map dates. */
const showable = (pins: MapPin[], years: number, lastDay: Day): Shown[] =>
  pins
    .filter(inBounds)
    .toSorted(byOrder)
    .flatMap(pin => {
      const day = dayOf(pin, years, lastDay);

      return day === undefined ? [] : [{ day, pin }];
    });

/** The first Pin of a Person that the keeper keeps and the map can show (EXP-04). */
export const firstPinOf = (
  pins: MapPin[],
  keeps: (pin: MapPin) => boolean,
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
