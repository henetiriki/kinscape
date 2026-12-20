import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type {
  MapPin,
  PinEventType,
  ShownPin,
  UnmappedPin,
} from '@ks/lib/domain/pins/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import {
  EVENT_WINDOW_YEARS,
  nearestShownDay,
  RANGE_EVENTS,
  shownDays,
  shownPins,
} from '@ks/lib/domain/pins/shown.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';

const pinOf = (
  eventType: PinEventType,
  qualifier: Qualifier,
  date1: string,
  date2?: string,
  life: Parameters<typeof spanOf>[1] = {}
): MapPin => ({
  date1,
  ...(date2 === undefined ? {} : { date2 }),
  eventType,
  id: parsePinId('01900000-0000-7000-8000-0000000000a1')!,
  latitude: -33,
  longitude: 18,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1, date2), life),
});

const shownOn = (pin: MapPin, iso: string) =>
  isCurrentOn(shownDays(pin, EVENT_WINDOW_YEARS), toDay(iso));

const shownPin = (validFrom: number, validTo: null | number): ShownPin => ({
  ...pinOf('birth', 'EXACT', '1850'),
  shown: {
    validFrom: asDay(validFrom),
    validTo: validTo === null ? null : asDay(validTo),
  },
});

describe('shownPins', () => {
  // PIN-10
  it('gives an Unmapped pin the days of a Pin with the same date', () => {
    const pin = pinOf('birth', 'ABT', '1850');
    const unmapped: UnmappedPin = {
      date1: pin.date1,
      eventType: pin.eventType,
      id: pin.id,
      personId: pin.personId,
      qualifier: pin.qualifier,
      span: pin.span,
    };
    const [shown] = shownPins([unmapped], 5);

    expect(shown.shown).toEqual(shownDays(pin, 5));
    expect(shown.id).toBe(unmapped.id);
  });

  // EXP-03
  it('adds the shown days of each Pin', () => {
    const pin = pinOf('birth', 'EXACT', '1850-03-14');

    expect(shownPins([pin], 5)).toEqual([{ ...pin, shown: shownDays(pin, 5) }]);
  });
});

// The default last day is one that no Pin of the cases without a last day starts after.
const nearest = (pins: ShownPin[], day: number, lastDay = 10_000) =>
  nearestShownDay(pins, asDay(day), asDay(lastDay));

describe('nearestShownDay', () => {
  // EXP-03
  it('gives the day when a Pin shows on it', () => {
    expect(nearest([shownPin(10, 20)], asDay(15))).toBe(15);
  });

  // EXP-03
  it('gives the day when a Pin with no end shows on it', () => {
    expect(nearest([shownPin(10, null)], asDay(500))).toBe(500);
  });

  // EXP-03
  it('gives the first shown day of a Pin that starts after the day', () => {
    expect(nearest([shownPin(40, 50)], asDay(15))).toBe(40);
  });

  // EXP-03
  it('gives the last shown day of a Pin that ends before the day', () => {
    expect(nearest([shownPin(10, 20)], asDay(100))).toBe(19);
  });

  // EXP-03
  it('gives the nearer of two Pins', () => {
    const pins = [shownPin(10, 20), shownPin(130, 140)];

    expect(nearest(pins, asDay(100))).toBe(130);
    expect(nearest(pins, asDay(60))).toBe(19);
  });

  // EXP-03
  it('gives the earlier day on a tie', () => {
    // 19 and 31 are each 6 days from 25.
    expect(nearest([shownPin(31, 40), shownPin(10, 20)], 25 as never)).toBe(19);
    expect(nearest([shownPin(10, 20), shownPin(31, 40)], 25 as never)).toBe(19);
  });

  // EXP-03
  it('keeps the nearer day when a later Pin is further away and earlier', () => {
    // 99 is 1 day from 100, and 50 is 50 days from it.
    expect(nearest([shownPin(99, 100), shownPin(50, 51)], asDay(100))).toBe(99);
    expect(nearest([shownPin(50, 51), shownPin(99, 100)], asDay(100))).toBe(99);
  });

  // EXP-03
  it('skips a Pin with no shown day', () => {
    expect(nearest([shownPin(30, 30), shownPin(60, 70)], asDay(5))).toBe(60);
  });

  // EXP-03
  it('skips a Pin that ends before the first Map date', () => {
    expect(nearest([shownPin(-100, -5), shownPin(60, 70)], asDay(5))).toBe(60);
  });

  // EXP-03
  it('gives undefined when no Pin shows on any day', () => {
    expect(nearest([], asDay(5))).toBeUndefined();
    expect(nearest([shownPin(30, 30)], asDay(5))).toBeUndefined();
  });

  describe('with a last day', () => {
    // EXP-03
    it('skips a Pin that starts after the last day', () => {
      expect(
        nearestShownDay([shownPin(300, 310)], asDay(100), asDay(200))
      ).toBeUndefined();
      expect(
        nearestShownDay(
          [shownPin(300, 310), shownPin(10, 20)],
          asDay(100),
          asDay(200)
        )
      ).toBe(19);
    });

    // EXP-03
    it('gives the first shown day of a Pin that starts on the last day', () => {
      expect(
        nearestShownDay([shownPin(200, 310)], asDay(100), asDay(200))
      ).toBe(200);
    });

    // EXP-03
    it('gives the day when a Pin shows on it', () => {
      expect(nearestShownDay([shownPin(10, 400)], asDay(100), asDay(200))).toBe(
        100
      );
    });
  });
});

describe('nearestShownDay on the ends of a span', () => {
  // EXP-03
  it('gives the day on the first and the last day of the span', () => {
    expect(nearest([shownPin(10, 20)], 10)).toBe(10);
    expect(nearest([shownPin(10, 20)], 19)).toBe(19);
  });

  // EXP-03
  it('gives the last day of the span for the day that the span ends on', () => {
    expect(nearest([shownPin(10, 20)], 20)).toBe(19);
  });

  // EXP-03
  it('gives the first day of the span for the day before it', () => {
    expect(nearest([shownPin(10, 20)], 9)).toBe(10);
  });

  // EXP-03
  it('gives undefined for a span that starts one day after the last day', () => {
    expect(nearest([shownPin(201, 300)], 100, 200)).toBeUndefined();
  });

  // EXP-03
  it('gives day 0 for a span that ends on day 1, and undefined for one that ends on day 0', () => {
    expect(nearest([shownPin(-100, 1)], 100)).toBe(0);
    expect(nearest([shownPin(-100, 0)], 100)).toBeUndefined();
  });
});

describe('shownDays', () => {
  it('uses a 5-year window', () => {
    expect(EVENT_WINDOW_YEARS).toBe(5);
  });

  // EXP-01
  it.each(['residence', 'land', 'occupation'] as const)(
    'gives a %s Pin its span',
    eventType => {
      const pin = pinOf(eventType, 'FROM', '1880', '1890');

      expect(RANGE_EVENTS).toContain(eventType);
      expect(shownDays(pin, 5)).toEqual(pin.span);
      expect(shownOn(pin, '1890-12-31')).toBe(true);
      expect(shownOn(pin, '1891-01-01')).toBe(false);
    }
  );

  // EXP-01
  it('keeps the life clip of a Range event', () => {
    const pin = pinOf('residence', 'FROM', '1840', '1880', {
      death: fuzzyDateOf('EXACT', '1870'),
    });

    expect(shownOn(pin, '1865-01-01')).toBe(true);
    expect(shownOn(pin, '1875-01-01')).toBe(false);
  });

  // EXP-01
  it('shows a birth 5 years either side of its day', () => {
    const pin = pinOf('birth', 'EXACT', '1850-03-14');

    expect(shownOn(pin, '1845-03-13')).toBe(false);
    expect(shownOn(pin, '1845-03-14')).toBe(true);
    expect(shownOn(pin, '1855-03-14')).toBe(true);
    expect(shownOn(pin, '1855-03-15')).toBe(false);
  });

  it.each([
    'baptism',
    'marriage',
    'divorce',
    'death',
    'burial',
    'other',
  ] as const)('gives a %s Pin the same days as a birth', eventType => {
    const pin = pinOf(eventType, 'EXACT', '1850-03-14');

    expect(shownDays(pin, 5)).toEqual(
      shownDays(pinOf('birth', 'EXACT', '1850-03-14'), 5)
    );
  });

  it('starts the window from the span of an ABT date', () => {
    const pin = pinOf('birth', 'ABT', '1850');

    expect(shownOn(pin, '1842-12-31')).toBe(false);
    expect(shownOn(pin, '1843-01-01')).toBe(true);
    expect(shownOn(pin, '1857-12-31')).toBe(true);
    expect(shownOn(pin, '1858-01-01')).toBe(false);
  });

  it('does not clip a Point event by the life of the Person', () => {
    const born = pinOf('birth', 'EXACT', '1850', undefined, {
      birth: fuzzyDateOf('EXACT', '1850'),
    });

    expect(shownOn(born, '1847-06-01')).toBe(true);

    const buried = pinOf('burial', 'EXACT', '1900-03-17', undefined, {
      death: fuzzyDateOf('EXACT', '1900-03-14'),
    });

    expect(shownOn(buried, '1900-03-17')).toBe(true);
    expect(shownOn(buried, '1903-01-01')).toBe(true);
  });

  it('moves 29 February to 28 February', () => {
    const pin = pinOf('birth', 'EXACT', '1852-02-29');

    expect(shownOn(pin, '1847-02-28')).toBe(true);
    expect(shownOn(pin, '1857-02-28')).toBe(true);
    expect(shownOn(pin, '1857-03-01')).toBe(false);
  });

  it('shows a Point event that ends on the first day of 1652, and none that ends the day before', () => {
    const on = shownDays(pinOf('birth', 'EXACT', '1652-01-01'), 5);
    const before = shownDays(pinOf('birth', 'EXACT', '1651-12-31'), 5);

    expect(on.validFrom).toBe(toDay('1647-01-01'));
    expect(on.validTo).toBe(toDay('1657-01-02'));
    expect(before.validFrom).toBe(before.validTo);
  });

  it('shows on no day a Point event that ends before 1652', () => {
    const shown = shownDays(pinOf('birth', 'EXACT', '1650'), 5);

    expect(shown.validFrom).toBe(shown.validTo);

    for (const day of [0, 1, 365, 2000]) {
      expect(isCurrentOn(shown, day as never)).toBe(false);
    }
  });
});
