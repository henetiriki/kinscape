import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  Pin,
  PinEditFields,
  SpannedPin,
} from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { formatFuzzyDate } from '#ks/lib/domain/dates/fuzzy-date.mts';
import { inferPlaces } from '#ks/lib/domain/pins/infer.mts';
import { unmappedPin } from '#ks/lib/domain/pins/map-pins.mts';
import { orderDaysOf } from '#ks/lib/domain/pins/order.mts';

/** The Pin that gives a Pin its Place, and the Place name on the day that the hint names. */
type Giver = { giver: Pin; placeName?: string };

/**
 * What the edit form needs of a Pin (PIN-02): the fields of the form with the date as text, the
 * point and precision of its Place, and the `version`. It copies each field, so no Pin id or
 * Place id leaves with it (NFR-10). `inferred` is the Pin that gives the Place of a Pin with no
 * Place, with the name of that Place (PIN-10).
 */
export const pinEditFields = (
  pin: Pin,
  place?: Pick<Place, 'latitude' | 'longitude' | 'precision'>,
  inferred?: Giver
): PinEditFields => ({
  address: pin.address,
  date: formatFuzzyDate(pin.date),
  eventType: pin.eventType,
  ...(inferred && {
    inferred: {
      date1: inferred.giver.date.date1,
      ...(inferred.giver.date.date2 === undefined
        ? {}
        : { date2: inferred.giver.date.date2 }),
      eventType: inferred.giver.eventType,
      ...(inferred.placeName === undefined
        ? {}
        : { placeName: inferred.placeName }),
      qualifier: inferred.giver.date.qualifier,
    },
  }),
  // A Pin with no Place has no point or precision (PIN-10).
  ...(place && {
    latitude: place.latitude,
    longitude: place.longitude,
    precision: place.precision,
  }),
  notes: pin.notes,
  personId: pin.personId,
  sources: pin.sources,
  version: pin.version,
});

/**
 * The Pin that gives its Place to the Pin `id`, and the first order day of that Pin (PIN-10). `pins`
 * are the Pins of one Person. A Pin with its own Place, an Unmapped pin and an unknown id give none.
 */
export const inferredOf = (
  pins: SpannedPin[],
  id: Pin['id']
): { day: Day; giver: SpannedPin } | undefined => {
  const edited = pins.find(pin => pin.id === id);
  const inferredFrom = inferPlaces(pins).placed.find(
    pin => pin.id === id
  )?.inferredFrom;
  const giver = pins.find(pin => pin.id === inferredFrom);

  return edited && giver
    ? { day: orderDaysOf(unmappedPin(edited)).validFrom, giver }
    : undefined;
};
