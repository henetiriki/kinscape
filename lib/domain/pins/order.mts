import type { MapPin } from '#ks/lib/domain/pins/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { fuzzyDateOf } from '#ks/lib/domain/dates/fuzzy-date.mts';

/**
 * The days that give a Pin its place in a list (EXP-05): its span, or the days of its own date if the
 * span is empty, as it is for a Pin dated outside the life of its Person.
 */
export const orderDaysOf = (pin: MapPin): Validity => {
  const { validFrom, validTo } = pin.span;

  if (validTo === null || validTo > validFrom) return pin.span;

  const date = fuzzyDateOf(pin.qualifier, pin.date1, pin.date2);

  return { validFrom: date.validFrom, validTo: date.validTo };
};

/** The order of the Pins: the first day, the last day (no end last), then the id (EXP-05, D2). */
export const byPinOrder = (a: MapPin, b: MapPin): number => {
  const x = orderDaysOf(a);
  const y = orderDaysOf(b);

  return (
    x.validFrom - y.validFrom ||
    (x.validTo ?? Infinity) - (y.validTo ?? Infinity) ||
    a.id.localeCompare(b.id)
  );
};
