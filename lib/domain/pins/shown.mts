import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { PinEventType, UnmappedPin } from '#ks/lib/domain/pins/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { asDay, toDay } from '#ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf, shiftYears } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MIN_DAY } from '#ks/lib/domain/map/map-date.mts';

/** The years that a Point event shows before and after its date (#1365 D1). */
export const EVENT_WINDOW_YEARS = 5;

/** The Event types that show for their span. Each other type is a Point event (#1365 D2). */
export const RANGE_EVENTS: PinEventType[] = ['residence', 'land', 'occupation'];

/**
 * The days on which the map shows a Pin. A Range event shows for its span. A Point event shows from
 * `years` before the first day of its own date to `years` after the last day, with no clip by the
 * life of its Person. A Point event that ends before 1652-01-01 shows on no day.
 */
export const shownDays = (pin: UnmappedPin, years: number): Validity => {
  if (RANGE_EVENTS.includes(pin.eventType)) return pin.span;

  const date = fuzzyDateOf(pin.qualifier, pin.date1, pin.date2);

  if (date.latestDay < MIN_DAY) {
    return { validFrom: MIN_DAY, validTo: MIN_DAY };
  }

  return {
    validFrom: toDay(shiftYears(date.earliest, -years)),
    validTo: asDay(toDay(shiftYears(date.latest, years)) + 1),
  };
};

/** Each Pin or Unmapped pin with the days on which the map shows it. */
export const shownPins = <P extends UnmappedPin>(
  pins: P[],
  years: number
): ({ shown: Validity } & P)[] =>
  pins.map(pin => ({ ...pin, shown: shownDays(pin, years) }));

/** The shown day of `shown` that is nearest to `day`, or `undefined` if it has none from `MIN_DAY` to `lastDay`. */
const nearestIn = (
  { validFrom, validTo }: Validity,
  day: Day,
  lastDay: Day
) => {
  // A span with no days, such as a Point event that ends before 1652.
  if (validTo !== null && validTo <= validFrom) return undefined;

  if (validFrom <= day && (validTo === null || day < validTo)) return day;

  if (validFrom > day) return validFrom <= lastDay ? validFrom : undefined;

  // Not shown on `day` and not after it, so the span ended: `validTo` is not null here.
  const last = validTo! - 1;

  return last < MIN_DAY ? undefined : asDay(last);
};

/**
 * `day` if a Pin shows on it. Otherwise the nearest day, before or after, on which a Pin shows. A tie
 * goes to the earlier day. `undefined` if no Pin shows on any day from `MIN_DAY` to `lastDay`, the
 * last day of the slider.
 */
export const nearestShownDay = (
  pins: { shown: Validity }[],
  day: Day,
  lastDay: Day
): Day | undefined => {
  let best: Day | undefined;

  for (const { shown } of pins) {
    const found = nearestIn(shown, day, lastDay);

    if (found === undefined) continue;

    const gap = Math.abs(found - day);

    if (
      best === undefined ||
      gap < Math.abs(best - day) ||
      (gap === Math.abs(best - day) && found < best)
    ) {
      best = found;
    }
  }

  return best;
};
