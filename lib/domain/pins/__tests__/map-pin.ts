import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { MapPin, PinEventType } from '@ks/lib/domain/pins/types.ts';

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
  id: parsePinId(`01900000-0000-7000-8000-0000000000${id}`)!,
  latitude,
  longitude,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1, date2), life),
});
