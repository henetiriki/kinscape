import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { EventType, MapPin } from '@ks/lib/domain/pins/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { parsePinId, parsePlaceId } from '@ks/lib/domain/ids/ids.mts';
import {
  EVENT_WINDOW_YEARS,
  RANGE_EVENTS,
  shownDays,
} from '@ks/lib/domain/pins/shown.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';

const pinOf = (
  eventType: EventType,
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
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1, date2), life),
});

const shownOn = (pin: MapPin, iso: string) =>
  isCurrentOn(shownDays(pin, EVENT_WINDOW_YEARS), toDay(iso));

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

  it('shows on no day a Point event that ends before 1652', () => {
    const shown = shownDays(pinOf('birth', 'EXACT', '1650'), 5);

    expect(shown.validFrom).toBe(shown.validTo);

    for (const day of [0, 1, 365, 2000]) {
      expect(isCurrentOn(shown, day as never)).toBe(false);
    }
  });
});
