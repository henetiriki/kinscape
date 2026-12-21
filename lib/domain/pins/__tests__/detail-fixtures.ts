import type { PolityLookup } from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';

// Synthetic data for the tests of the Pin details and the Pin edit form.
export const PERSON_ID = '01900000-0000-7000-8000-0000000000a1';

export const BAPTISM_PIN: Pin = {
  address: '1 Church Street',
  date: fuzzyDateOf('EXACT', '1850-03-04'),
  eventType: 'baptism',
  id: parsePinId('01900000-0000-7000-b000-0000000000d1')!,
  notes: 'A private note',
  personId: parsePersonId(PERSON_ID)!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  sources: 'A parish register',
  version: 2,
};

export const TOWN_PLACE: Place = {
  id: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  latitude: -29.12,
  longitude: 26.21,
  precision: 'town',
  version: 3,
};

/** A square that holds the test Places. */
export const HOLDING_SQUARE: PolityLookup['boundaries'][number]['geometry'] = {
  coordinates: [
    [
      [
        [26, -30],
        [27, -30],
        [27, -29],
        [26, -29],
        [26, -30],
      ],
    ],
  ],
  type: 'MultiPolygon',
};
