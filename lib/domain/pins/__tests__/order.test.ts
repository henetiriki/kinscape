import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { byPinOrder, orderDaysOf } from '@ks/lib/domain/pins/order.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

const pinOf = (
  qualifier: Qualifier,
  date1: string,
  {
    date2,
    id = 'a1',
    life = {},
  }: { date2?: string; id?: string; life?: Parameters<typeof spanOf>[1] } = {}
): MapPin => ({
  date1,
  ...(date2 === undefined ? {} : { date2 }),
  eventType: 'baptism',
  id: parsePinId(`01900000-0000-7000-8000-0000000000${id}`)!,
  latitude: -33,
  longitude: 18,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1, date2), life),
});

const sorted = (pins: MapPin[]) => pins.toSorted(byPinOrder);

describe('orderDaysOf', () => {
  it('gives the span of a Pin', () => {
    const pin = pinOf('EXACT', '1850-05-02');

    expect(orderDaysOf(pin)).toEqual(pin.span);
  });

  it('gives the days of the date if the span is empty', () => {
    const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };
    const pin = pinOf('EXACT', '1848-03-01', { life });

    expect(pin.span.validTo).toBeLessThanOrEqual(pin.span.validFrom);
    expect(orderDaysOf(pin)).toEqual({
      validFrom: toDay('1848-03-01'),
      validTo: toDay('1848-03-02'),
    });
  });

  it('keeps a span with no end', () => {
    const pin = {
      ...pinOf('FROM', '1850'),
      span: { validFrom: toDay('1850-01-01'), validTo: null },
    };

    expect(orderDaysOf(pin)).toEqual(pin.span);
  });
});

describe('byPinOrder', () => {
  it('sorts BEF 1850, 1850 and AFT 1850 in that order', () => {
    const before = pinOf('BEF', '1850', { id: 'a3' });
    const exact = pinOf('EXACT', '1850', { id: 'a2' });
    const after = pinOf('AFT', '1850', { id: 'a1' });

    expect(sorted([after, exact, before])).toEqual([before, exact, after]);
  });

  it('puts the earlier end first when two spans start on the same day', () => {
    const long = pinOf('FROM', '1850', { date2: '1900', id: 'a1' });
    const short = pinOf('FROM', '1850', { date2: '1860', id: 'a2' });

    expect(sorted([long, short])).toEqual([short, long]);
  });

  it('puts a span with no end last', () => {
    const open = {
      ...pinOf('FROM', '1850', { date2: '1860', id: 'a1' }),
      span: { validFrom: toDay('1850-01-01'), validTo: null },
    };
    const closed = pinOf('FROM', '1850', { date2: '1860', id: 'a2' });

    expect(sorted([open, closed])).toEqual([closed, open]);
    expect(sorted([closed, open])).toEqual([closed, open]);
  });

  it('puts the lower id first when the days are the same', () => {
    const high = pinOf('EXACT', '1850-01-01', { id: 'a9' });
    const low = pinOf('EXACT', '1850-01-01', { id: 'a1' });

    expect(sorted([high, low])).toEqual([low, high]);
  });

  it('sorts a Pin dated before the birth by its own date', () => {
    const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };
    const early = pinOf('EXACT', '1848-03-01', { id: 'a2', life });
    const late = pinOf('EXACT', '1849-03-01', { id: 'a1', life });

    expect(sorted([late, early])).toEqual([early, late]);
    expect(sorted([early, late])).toEqual([early, late]);
  });
});
