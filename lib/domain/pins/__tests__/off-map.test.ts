import { describe, expect, it } from 'vitest';

import type { Qualifier } from '@ks/lib/domain/dates/types.ts';
import type { EventType, MapPin } from '@ks/lib/domain/pins/types.ts';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import {
  parsePersonId,
  parsePinId,
  parsePlaceId,
} from '@ks/lib/domain/ids/ids.mts';
import { offMapReasonOf } from '@ks/lib/domain/pins/off-map.mts';
import { spanOf } from '@ks/lib/domain/pins/span.mts';

const WINDOWS = [0, 1, 5, 10, 25];

type Options = {
  latitude?: number;
  life?: Parameters<typeof spanOf>[1];
  longitude?: number;
};

const pinOf = (
  eventType: EventType,
  qualifier: Qualifier,
  date1: string,
  { latitude = -33, life = {}, longitude = 18 }: Options = {}
): MapPin => ({
  date1,
  eventType,
  id: parsePinId('01900000-0000-7000-8000-0000000000a1')!,
  latitude,
  longitude,
  personId: parsePersonId('01900000-0000-7000-9000-0000000000d1')!,
  placeId: parsePlaceId('01900000-0000-7000-a000-0000000000c1')!,
  qualifier,
  span: spanOf(fuzzyDateOf(qualifier, date1), life),
});

const died = (date: string) => ({ death: fuzzyDateOf('EXACT', date) });

describe('offMapReasonOf', () => {
  // EXP-05
  it('gives no reason for a Pin that the map shows', () => {
    expect(
      offMapReasonOf(pinOf('residence', 'EXACT', '1850-01-01'), 5)
    ).toBeUndefined();
  });

  it('gives outside-life for a Residence after the death', () => {
    const pin = pinOf('residence', 'EXACT', '1930-01-01', {
      life: died('1921-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBe('outside-life');
  });

  it('gives no reason for a Baptism after the death', () => {
    const pin = pinOf('baptism', 'EXACT', '1930-01-01', {
      life: died('1921-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBeUndefined();
  });

  it.each(WINDOWS)(
    'gives before-map for a Residence dated 1640, window %i',
    years => {
      expect(offMapReasonOf(pinOf('residence', 'EXACT', '1640'), years)).toBe(
        'before-map'
      );
    }
  );

  it.each(WINDOWS)(
    'gives before-map for a Baptism dated 1648, window %i',
    years => {
      expect(offMapReasonOf(pinOf('baptism', 'EXACT', '1648'), years)).toBe(
        'before-map'
      );
    }
  );

  it('gives no reason for a Baptism dated 1652', () => {
    expect(
      offMapReasonOf(pinOf('baptism', 'EXACT', '1652-01-01'), 0)
    ).toBeUndefined();
  });

  it('gives outside-map for a Residence at a Place outside the bounds', () => {
    const pin = pinOf('residence', 'EXACT', '1900', { longitude: 60 });

    expect(offMapReasonOf(pin, 5)).toBe('outside-map');
  });

  it('gives outside-life before before-map', () => {
    const pin = pinOf('residence', 'EXACT', '1640', {
      life: died('1630-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBe('outside-life');
  });

  it('gives before-map before outside-map', () => {
    const pin = pinOf('residence', 'EXACT', '1640', { longitude: 60 });

    expect(offMapReasonOf(pin, 5)).toBe('before-map');
  });
});
