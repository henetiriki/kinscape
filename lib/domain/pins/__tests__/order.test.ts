import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  pinOf as buildPin,
  unmappedOf,
} from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import {
  byOrderDays,
  byPinOrder,
  orderDaysOf,
} from '@ks/lib/domain/pins/order.mts';

const pinOf = (
  qualifier: Qualifier,
  date1: string,
  options: Parameters<typeof buildPin>[3] = {}
): MapPin => buildPin('baptism', qualifier, date1, options);

const sorted = (pins: MapPin[]) => pins.toSorted(byPinOrder);

/** Two Pins sorted, for each order of the list. */
const sortedInBothOrders = (a: MapPin, b: MapPin) => [
  sorted([a, b]),
  sorted([b, a]),
];

describe('orderDaysOf', () => {
  // EXP-05
  it('gives the span of a Pin', () => {
    const pin = pinOf('EXACT', '1850-05-02');

    expect(orderDaysOf(pin)).toEqual(pin.span);
  });

  // EXP-05
  it('gives the days of the date if the span is empty', () => {
    const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };
    const pin = pinOf('EXACT', '1848-03-01', { life });

    expect(pin.span.validTo).toBeLessThanOrEqual(pin.span.validFrom);
    expect(orderDaysOf(pin)).toEqual({
      validFrom: toDay('1848-03-01'),
      validTo: toDay('1848-03-02'),
    });
  });

  // EXP-05
  it('keeps a span with no end', () => {
    const pin = {
      ...pinOf('FROM', '1850'),
      span: { validFrom: toDay('1850-01-01'), validTo: null },
    };

    expect(orderDaysOf(pin)).toEqual(pin.span);
  });
});

describe('byOrderDays', () => {
  // EXP-05, PIN-10
  it('gives 0 for two Pins on the same days, whatever their ids', () => {
    const high = pinOf('EXACT', '1850-01-01', { id: 'a9' });
    const low = pinOf('EXACT', '1850-01-01', { id: 'a1' });

    expect(byOrderDays(high, low)).toBe(0);
  });

  // EXP-05, PIN-10
  it('orders by the first day, then the last day', () => {
    const early = pinOf('EXACT', '1849-01-01', { id: 'a9' });
    const long = pinOf('FROM', '1850', { date2: '1900', id: 'a1' });
    const short = pinOf('FROM', '1850', { date2: '1860', id: 'a2' });

    expect(byOrderDays(early, short)).toBeLessThan(0);
    expect(byOrderDays(long, short)).toBeGreaterThan(0);
  });

  // PIN-10
  it('orders a Pin with no Place by its date', () => {
    const unmapped = unmappedOf(pinOf('EXACT', '1850-05-02'));
    const later = pinOf('EXACT', '1851-05-02');

    expect(byOrderDays(unmapped, later)).toBeLessThan(0);
    expect(orderDaysOf(unmapped)).toEqual(unmapped.span);
  });
});

describe('byPinOrder', () => {
  // EXP-05
  it('sorts BEF 1850, 1850 and AFT 1850 in that order', () => {
    const before = pinOf('BEF', '1850', { id: 'a3' });
    const exact = pinOf('EXACT', '1850', { id: 'a2' });
    const after = pinOf('AFT', '1850', { id: 'a1' });

    expect(sorted([after, exact, before])).toEqual([before, exact, after]);
  });

  // EXP-05
  it('puts the earlier end first when two spans start on the same day', () => {
    const long = pinOf('FROM', '1850', { date2: '1900', id: 'a1' });
    const short = pinOf('FROM', '1850', { date2: '1860', id: 'a2' });

    expect(sorted([long, short])).toEqual([short, long]);
  });

  // EXP-05
  it('puts a span with no end last', () => {
    const open = {
      ...pinOf('FROM', '1850', { date2: '1860', id: 'a1' }),
      span: { validFrom: toDay('1850-01-01'), validTo: null },
    };
    const closed = pinOf('FROM', '1850', { date2: '1860', id: 'a2' });

    expect(sortedInBothOrders(open, closed)).toEqual([
      [closed, open],
      [closed, open],
    ]);
  });

  // EXP-05
  it('puts the lower id first when the days are the same', () => {
    const high = pinOf('EXACT', '1850-01-01', { id: 'a9' });
    const low = pinOf('EXACT', '1850-01-01', { id: 'a1' });

    expect(sorted([high, low])).toEqual([low, high]);
  });

  // EXP-05
  it('sorts a Pin dated before the birth by its own date', () => {
    const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };
    const early = pinOf('EXACT', '1848-03-01', { id: 'a2', life });
    const late = pinOf('EXACT', '1849-03-01', { id: 'a1', life });

    expect(sortedInBothOrders(late, early)).toEqual([
      [early, late],
      [early, late],
    ]);
  });
});
