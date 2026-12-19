import type { PolityLookup } from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { PersonView } from '#ks/lib/domain/persons/types.ts';
import type { Pin, PinDetails } from '#ks/lib/domain/pins/types.ts';
import type { Place, PlaceNames } from '#ks/lib/domain/places/types.ts';

import { chainOf } from '#ks/lib/domain/pins/chain.mts';
import { spanOf } from '#ks/lib/domain/pins/span.mts';

/**
 * What the popup shows of a Pin beyond the map (PIN-02, PIN-05):
 *
 * - the names of the Person;
 * - the event type;
 * - the address;
 * - the precision of the Place;
 * - the names of the Place and the `version` that one read gave with them, so the "Place names"
 *   dialog takes its rows and the `version` of its save from one read (EXP-04);
 * - the chain of Polities over the span. A Pin with an inferred Place has an empty chain.
 *
 * The function copies each field, so no source, note or id leaves with it. The chain carries only the
 * days of the span, as each `MapPin` does (NFR-10). The function computes the chain on each read.
 */
export const pinDetails = (
  pin: Pin,
  person: PersonView,
  place: Pick<Place, 'latitude' | 'longitude' | 'precision'>,
  names: Pick<PlaceNames, 'names' | 'version'>,
  lookup: PolityLookup
): PinDetails => ({
  address: pin.address,
  // A Pin with no Place of its own has an inferred Place and no chain (PIN-05, PIN-10).
  chain:
    pin.placeId === undefined
      ? []
      : chainOf(pin, spanOf(pin.date, person), place, lookup),
  eventType: pin.eventType,
  givenNames: person.givenNames,
  placeNames: [...names.names],
  placeVersion: names.version,
  precision: place.precision,
  surname: person.surname,
});
