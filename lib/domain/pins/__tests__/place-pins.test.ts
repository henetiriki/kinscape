import { describe, expect, it } from 'vitest';

import type { MapPin } from '@ks/lib/domain/pins/types.ts';

import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { placePinsOf } from '@ks/lib/domain/pins/place-pins.mts';
import { EVENT_WINDOW_YEARS } from '@ks/lib/domain/pins/shown.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

// EXP-04. Data is synthetic.

const LAST = toDay('2026-06-01');
const ALL = () => true;

const pinOf = (
  date1: string,
  id: string,
  { latitude = -33 }: { latitude?: number } = {}
): MapPin => ({
  date1,
  eventType: 'birth',
  id: parsePinId(`01900000-0000-7000-8000-0000000000${id}`)!,
  latitude,
  longitude: 18,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier: 'EXACT',
  span: spanOf(fuzzyDateOf('EXACT', date1), {}),
});

const result = (
  pins: MapPin[],
  day: number | string,
  keeps: (pin: MapPin) => boolean = ALL
) =>
  placePinsOf(
    pins,
    keeps,
    EVENT_WINDOW_YEARS,
    typeof day === 'number' ? asDay(day) : asDay(toDay(day)),
    LAST
  );

describe('placePinsOf', () => {
  it('gives shown when a kept Pin shows on the Map date', () => {
    expect(result([pinOf('2000', 'a1')], '2001-03-01')).toEqual({
      kind: 'shown',
    });
  });

  it('gives the nearest day of a kept Pin as jump', () => {
    expect(result([pinOf('1900', 'a1')], '2000-01-01')).toEqual({
      day: toDay('1905-12-31'),
      kind: 'jump',
    });
    expect(result([pinOf('2000', 'a1')], '1900-01-01')).toEqual({
      day: toDay('1995-01-01'),
      kind: 'jump',
    });
  });

  it('takes the earlier day on a tie (D2)', () => {
    const pins = [pinOf('2000-01-01', 'a1'), pinOf('1900', 'a2')];
    const middle = (toDay('1905-12-31') + toDay('1995-01-01')) / 2;

    expect(Number.isInteger(middle)).toBe(true);
    expect(result(pins, middle)).toEqual({
      day: toDay('1905-12-31'),
      kind: 'jump',
    });
  });

  it('reads only the kept Pins, so a nearer hidden Pin does not count (D1)', () => {
    const near = pinOf('1990', 'a1');
    const far = pinOf('1800', 'a2');

    expect(
      result([near, far], '2000-01-01', pin => pin.id !== near.id)
    ).toEqual({
      day: toDay('1805-12-31'),
      kind: 'jump',
    });
  });

  it('gives hidden when the filters hide each Pin the map can show (D1)', () => {
    expect(result([pinOf('2000', 'a1')], '2000-06-01', () => false)).toEqual({
      kind: 'hidden',
    });
  });

  it('gives none for a Place with no Pin', () => {
    expect(result([], '2000-01-01')).toEqual({ kind: 'none' });
  });

  it('gives none when the map can show no Pin (D8)', () => {
    const outside = pinOf('2000', 'a1', { latitude: 10 });
    const early = pinOf('1600', 'a2');

    expect(result([outside, early], '2000-01-01')).toEqual({ kind: 'none' });
  });

  it('does not count a Pin outside the map for hidden', () => {
    const outside = pinOf('2000', 'a1', { latitude: 10 });

    expect(result([outside], '2000-01-01', () => false)).toEqual({
      kind: 'none',
    });
  });
});
