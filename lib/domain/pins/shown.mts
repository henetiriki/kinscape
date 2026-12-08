import type { EventType, MapPin } from '#ks/lib/domain/pins/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { asDay, toDay } from '#ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf, shiftYears } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { MIN_DAY } from '#ks/lib/domain/map/map-date.mts';

/** The years that a Point event shows before and after its date (#1365 D1). */
export const EVENT_WINDOW_YEARS = 5;

/** The Event types that show for their span. Each other type is a Point event (#1365 D2). */
export const RANGE_EVENTS: EventType[] = ['residence', 'land', 'occupation'];

/**
 * The days on which the map shows a Pin. A Range event shows for its span. A Point event shows from
 * `years` before the first day of its own date to `years` after the last day, with no clip by the
 * life of its Person. A Point event that ends before 1652-01-01 shows on no day.
 */
export const shownDays = (pin: MapPin, years: number): Validity => {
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
