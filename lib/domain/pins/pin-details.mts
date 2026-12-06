import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { PersonView } from '#ks/lib/domain/persons/types.ts';
import type { Pin, PinDetails } from '#ks/lib/domain/pins/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';

import { chainOf } from '#ks/lib/domain/pins/chain.mts';
import { spanOf } from '#ks/lib/domain/pins/span.mts';

/**
 * What the popup shows of a Pin beyond the map (PIN-02, PIN-05): the Person's names, the event type, the
 * address, the precision of the Place and the chain of Polities over the span. It copies each field, so
 * a source, note, date or id never leaves with it (NFR-10). The chain is computed here on each read.
 */
export const pinDetails = (
  pin: Pin,
  person: PersonView,
  place: Pick<Place, 'latitude' | 'longitude' | 'precision'>,
  lookup: PolityLookup
): PinDetails => ({
  address: pin.address,
  chain: chainOf(pin, spanOf(pin.date, person), place, lookup),
  eventType: pin.eventType,
  givenNames: person.givenNames,
  precision: place.precision,
  surname: person.surname,
});
