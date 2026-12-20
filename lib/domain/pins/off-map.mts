import type {
  MapPin,
  OffMapReason,
  UnmappedPin,
} from '#ks/lib/domain/pins/types.ts';

import { MIN_DAY } from '#ks/lib/domain/map/map-date.mts';
import { inMaxBounds } from '#ks/lib/domain/map/view.mts';
import { RANGE_EVENTS, shownDays } from '#ks/lib/domain/pins/shown.mts';

/** Whether the days of `pin` hold no day on or after `MIN_DAY`. */
const showsBeforeMap = (pin: UnmappedPin, years: number): boolean => {
  const { validFrom, validTo } = shownDays(pin, years);

  return validTo !== null && (validTo <= validFrom || validTo <= MIN_DAY);
};

/**
 * The reason that the map cannot show a Pin, or `undefined` if it can (EXP-05). `years` is the Event
 * window of the map. The first reason that applies wins (D5): `outside-life`, `before-map`, then
 * `outside-map`. A Point event outside the life of its Person has no reason, because the map shows it.
 */
export const offMapReasonOf = (
  pin: MapPin | UnmappedPin,
  years: number
): OffMapReason | undefined => {
  const { validFrom, validTo } = pin.span;

  if (
    RANGE_EVENTS.includes(pin.eventType) &&
    validTo !== null &&
    validTo <= validFrom
  ) {
    return 'outside-life';
  }

  if (showsBeforeMap(pin, years)) return 'before-map';

  // An Unmapped pin has no position, and the ocean group is inside the bounds.
  return 'latitude' in pin && !inMaxBounds(pin) ? 'outside-map' : undefined;
};
