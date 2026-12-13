import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { PersonView } from '#ks/lib/domain/persons/types.ts';
import type { Pin, PinDetails } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { chainOf } from '#ks/lib/domain/pins/chain.mts';
import { spanOf } from '#ks/lib/domain/pins/span.mts';

/**
 * What the popup shows of a Pin beyond the map (PIN-02, PIN-05):
 *
 * - the names of the Person;
 * - the event type;
 * - the address;
 * - the precision and `version` of the Place, so a save of its names can check the `version`;
 * - the chain of Polities over the span.
 *
 * The function copies each field, so no source, note or id leaves with it. The chain carries only the
 * days of the span, as each `MapPin` does (NFR-10). The function computes the chain on each read.
 */
export const pinDetails = (
  pin: Pin,
  person: PersonView,
  place: Pick<Place, 'latitude' | 'longitude' | 'precision' | 'version'>,
  lookup: PolityLookup
): PinDetails => ({
  address: pin.address,
  chain: chainOf(pin, spanOf(pin.date, person), place, lookup),
  eventType: pin.eventType,
  givenNames: person.givenNames,
  placeVersion: place.version,
  precision: place.precision,
  surname: person.surname,
});
