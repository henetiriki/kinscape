import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type {
  MapPin,
  PinEventType,
  SpannedPin,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';
import type { Place } from '@ks/lib/domain/places/types.ts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

type Options = {
  date2?: string;
  id?: string;
  latitude?: number;
  life?: Parameters<typeof spanOf>[1];
  longitude?: number;
};

/** The synthetic id of a Person. `last` is the last two characters. */
export const personIdOf = (last: string) =>
  parsePersonId(`01900000-0000-7000-9000-0000000000${last}`)!;

/** The synthetic id of a Pin. `last` is the last two characters. */
export const pinIdOf = (last: string) =>
  parsePinId(`01900000-0000-7000-8000-0000000000${last}`)!;

/** The synthetic id of a Place. `last` is the last two characters. */
export const placeIdOf = (last: string) =>
  parsePlaceId(`01900000-0000-7000-a000-0000000000${last}`)!;

/** A synthetic `MapPin` in Cape Town. `id` is the last two characters of the Pin id. */
export const pinOf = (
  eventType: PinEventType,
  qualifier: Qualifier,
  date1: string,
  { date2, id = 'a1', latitude = -33, life = {}, longitude = 18 }: Options = {}
): MapPin => ({
  date1,
  ...(date2 === undefined ? {} : { date2 }),
  eventType,
  id: pinIdOf(id),
  latitude,
  longitude,
  personId: personIdOf('d1'),
  placeId: placeIdOf('c1'),
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1, date2), life),
});

type SpannedOptions = {
  date2?: string;
  id?: string;
  life?: Parameters<typeof spanOf>[1];
  person?: string;
  placeId?: Place['id'];
};

/**
 * A synthetic `SpannedPin`. It has no Place unless `placeId` is set. `id` and `person` are the last
 * two characters of the Pin id and the Person id.
 */
export const spannedPinOf = (
  eventType: PinEventType,
  qualifier: Qualifier,
  date1: string,
  { date2, id = 'a1', life = {}, person = 'd1', placeId }: SpannedOptions = {}
): SpannedPin => {
  const date = fuzzyDateOf(qualifier, date1, date2);

  return {
    address: '',
    date,
    eventType,
    id: pinIdOf(id),
    notes: 'A private note',
    personId: personIdOf(person),
    ...(placeId === undefined ? {} : { placeId }),
    sources: 'A parish register',
    span: spanOf(date, life),
    version: 3,
  };
};

/** The `UnmappedPin` of a `MapPin`: the same Pin with no Place. */
export const unmappedOf = (pin: MapPin): UnmappedPin => ({
  date1: pin.date1,
  ...(pin.date2 === undefined ? {} : { date2: pin.date2 }),
  eventType: pin.eventType,
  id: pin.id,
  personId: pin.personId,
  qualifier: pin.qualifier,
  span: pin.span,
});
