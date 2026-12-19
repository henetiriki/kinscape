import type { UnmappedPin } from '#ks/lib/domain/pins/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { fuzzyDateOf } from '#ks/lib/domain/dates/fuzzy-date.mts';

/**
 * The days that give a Pin its place in a list (EXP-05): its span, or the days of its own date if the
 * span is empty, as it is for a Pin dated outside the life of its Person.
 */
export const orderDaysOf = (pin: UnmappedPin): Validity => {
  const { validFrom, validTo } = pin.span;

  if (validTo === null || validTo > validFrom) return pin.span;

  const date = fuzzyDateOf(pin.qualifier, pin.date1, pin.date2);

  return { validFrom: date.validFrom, validTo: date.validTo };
};

/**
 * The order of the Pins by their order days: the first day, then the last day (no end last). Two
 * Pins on the same days give 0. A Pin with no Place sorts by this too (PIN-10).
 */
export const byOrderDays = (a: UnmappedPin, b: UnmappedPin): number => {
  const x = orderDaysOf(a);
  const y = orderDaysOf(b);

  return (
    x.validFrom - y.validFrom ||
    (x.validTo ?? Infinity) - (y.validTo ?? Infinity)
  );
};

/** The order of the Pins: the order days, then the id (EXP-05, D2). */
export const byPinOrder = (a: UnmappedPin, b: UnmappedPin): number =>
  byOrderDays(a, b) || a.id.localeCompare(b.id);
