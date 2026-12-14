import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { EventType, MapPin } from '@ks/lib/domain/pins/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { MIN_DAY } from '@ks/lib/domain/map/map-date.mts';
import { firstPinOf } from '@ks/lib/domain/pins/first-pin.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

const LAST = toDay('2026-06-01');
const ALL = () => true;

type Options = {
  date2?: string;
  id?: string;
  latitude?: number;
  life?: Parameters<typeof spanOf>[1];
  longitude?: number;
};

const pinOf = (
  eventType: EventType,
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

const first = (pins: MapPin[], keeps: (pin: MapPin) => boolean = ALL) =>
  firstPinOf(pins, keeps, EVENT_WINDOW_YEARS, LAST);

describe('firstPinOf', () => {
  it('gives none for a Person with no Pin', () => {
    expect(first([])).toEqual({ kind: 'none' });
  });

  it('gives the Pin whose span starts first', () => {
    const later = pinOf('birth', 'EXACT', '1900-01-01', { id: 'a1' });
    const earlier = pinOf('birth', 'EXACT', '1850-05-02', { id: 'a2' });
    const result = first([later, earlier]);

    expect(result).toEqual({
      day: toDay('1850-05-02'),
      kind: 'kept',
      pin: earlier,
    });
  });

  it('puts the earlier end first when two spans start on the same day', () => {
    const long = pinOf('residence', 'FROM', '1850', {
      date2: '1900',
      id: 'a1',
    });
    const short = pinOf('residence', 'FROM', '1850', {
      date2: '1860',
      id: 'a2',
    });

    expect(first([long, short])).toMatchObject({ kind: 'kept', pin: short });
  });

  it('puts a span with no end after a span with an end', () => {
    const open = {
      ...pinOf('residence', 'FROM', '1850', { date2: '1860', id: 'a1' }),
      span: { validFrom: toDay('1850-01-01'), validTo: null },
    };
    const closed = pinOf('residence', 'FROM', '1850', {
      date2: '1860',
      id: 'a2',
    });

    expect(first([open, closed])).toMatchObject({ pin: closed });
    expect(first([closed, open])).toMatchObject({ pin: closed });
  });

  it('puts the lower id first when the span is the same', () => {
    const high = pinOf('birth', 'EXACT', '1850-01-01', { id: 'a9' });
    const low = pinOf('birth', 'EXACT', '1850-01-01', { id: 'a1' });

    expect(first([high, low])).toMatchObject({ kind: 'kept', pin: low });
  });

  it.each([
    ['a1', 'a2'],
    ['a2', 'a1'],
  ])(
    'puts the earlier of two Baptisms before the birth first, for ids %s and %s',
    (idOf1848, idOf1849) => {
      const life = { birth: fuzzyDateOf('EXACT', '1850-01-01') };
      const early = pinOf('baptism', 'EXACT', '1848-03-01', {
        id: idOf1848,
        life,
      });
      const late = pinOf('baptism', 'EXACT', '1849-03-01', {
        id: idOf1849,
        life,
      });

      expect(first([late, early])).toMatchObject({ pin: early });
      expect(first([early, late])).toMatchObject({ pin: early });
    }
  );

  it('gives the first day of an ABT date', () => {
    const pin = pinOf('birth', 'ABT', '1850');

    expect(first([pin])).toMatchObject({ day: toDay('1850-01-01') });
  });

  it('gives the first shown day of an AFT residence', () => {
    const pin = pinOf('residence', 'AFT', '1850');
    const result = first([pin]);

    expect(result).toMatchObject({ day: pin.span.validFrom, kind: 'kept' });
    expect(pin.span.validFrom).toBeGreaterThan(toDay('1850-01-01'));
  });

  it('gives the first day of 1652 for a birth ABT 1650', () => {
    const pin = pinOf('birth', 'ABT', '1650');

    expect(first([pin])).toMatchObject({ day: MIN_DAY, kind: 'kept' });
  });

  it('gives a day that is not after the last day', () => {
    const pin = pinOf('residence', 'AFT', '2020');
    const result = first([pin]);

    expect(result).toMatchObject({ kind: 'kept' });
    expect((result as { day: number }).day).toBeLessThanOrEqual(LAST);
  });

  it('gives off-map for a Pin that shows on no day', () => {
    const pin = pinOf('birth', 'EXACT', '2040-01-01');

    expect(first([pin])).toEqual({ kind: 'off-map' });
  });

  it('gives off-map for a Place outside the bounds', () => {
    const pin = pinOf('birth', 'EXACT', '1850-01-01', { longitude: 60 });

    expect(first([pin])).toEqual({ kind: 'off-map' });
  });

  it('gives off-map for a residence that ends before the birth', () => {
    const life = { birth: fuzzyDateOf('EXACT', '1900-01-01') };
    const pin = pinOf('residence', 'FROM', '1850', { date2: '1860', life });

    expect(first([pin])).toEqual({ kind: 'off-map' });
  });

  it('skips a Pin that the map cannot show and takes the next', () => {
    const outside = pinOf('birth', 'EXACT', '1800-01-01', {
      id: 'a1',
      latitude: 10,
    });
    const inside = pinOf('death', 'EXACT', '1900-01-01', { id: 'a2' });

    expect(first([outside, inside])).toMatchObject({
      kind: 'kept',
      pin: inside,
    });
  });

  it('skips a Pin that the filters hide', () => {
    const birth = pinOf('birth', 'EXACT', '1800-01-01', { id: 'a1' });
    const residence = pinOf('residence', 'FROM', '1850', {
      date2: '1860',
      id: 'a2',
    });
    const result = first([birth, residence], pin => pin.eventType !== 'birth');

    expect(result).toMatchObject({ kind: 'kept', pin: residence });
  });

  it('gives the first shown Pin as hidden when the filters hide each Pin', () => {
    const birth = pinOf('birth', 'EXACT', '1800-01-01', { id: 'a1' });
    const death = pinOf('death', 'EXACT', '1900-01-01', { id: 'a2' });

    expect(first([death, birth], () => false)).toEqual({
      day: toDay('1800-01-01'),
      kind: 'hidden',
      pin: birth,
    });
  });

  it('never gives a day before the first day of 1652', () => {
    const pin = pinOf('birth', 'ABT', '1651');

    expect((first([pin]) as { day: number }).day).toBeGreaterThanOrEqual(
      asDay(0)
    );
  });
});
