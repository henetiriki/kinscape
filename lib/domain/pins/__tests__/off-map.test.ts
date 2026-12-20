import { describe, expect, it } from 'vitest';

import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { pinOf, unmappedOf } from '@ks/lib/domain/pins/__tests__/map-pin.ts';
import { offMapReasonOf } from '@ks/lib/domain/pins/off-map.mts';

const WINDOWS = [0, 1, 5, 10, 25];

const died = (date: string) => ({ death: fuzzyDateOf('EXACT', date) });

describe('offMapReasonOf', () => {
  // EXP-05
  it('gives no reason for a Pin that the map shows', () => {
    expect(
      offMapReasonOf(pinOf('residence', 'EXACT', '1850-01-01'), 5)
    ).toBeUndefined();
  });

  // EXP-05
  it('gives outside-life for a Residence after the death', () => {
    const pin = pinOf('residence', 'EXACT', '1930-01-01', {
      life: died('1921-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBe('outside-life');
  });

  // EXP-05
  it('gives no reason for a Baptism after the death', () => {
    const pin = pinOf('baptism', 'EXACT', '1930-01-01', {
      life: died('1921-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBeUndefined();
  });

  // EXP-05
  it.each(WINDOWS)(
    'gives before-map for a Residence dated 1640, window %i',
    years => {
      expect(offMapReasonOf(pinOf('residence', 'EXACT', '1640'), years)).toBe(
        'before-map'
      );
    }
  );

  // EXP-05
  it.each(WINDOWS)(
    'gives before-map for a Baptism dated 1648, window %i',
    years => {
      expect(offMapReasonOf(pinOf('baptism', 'EXACT', '1648'), years)).toBe(
        'before-map'
      );
    }
  );

  // EXP-05
  it('gives no reason for a Baptism dated 1652', () => {
    expect(
      offMapReasonOf(pinOf('baptism', 'EXACT', '1652-01-01'), 0)
    ).toBeUndefined();
  });

  // EXP-05
  it('gives outside-map for a Residence at a Place outside the bounds', () => {
    const pin = pinOf('residence', 'EXACT', '1900', { longitude: 60 });

    expect(offMapReasonOf(pin, 5)).toBe('outside-map');
  });

  // EXP-05
  it('gives outside-life before before-map', () => {
    const pin = pinOf('residence', 'EXACT', '1640', {
      life: died('1630-01-01'),
    });

    expect(offMapReasonOf(pin, 5)).toBe('outside-life');
  });

  // PIN-10, EXP-05
  it('gives no outside-map for an Unmapped pin', () => {
    const pin = unmappedOf(pinOf('residence', 'EXACT', '1900'));

    expect(offMapReasonOf(pin, 5)).toBeUndefined();
  });

  // PIN-10, EXP-05
  it('gives before-map for an Unmapped residence dated 1640', () => {
    const pin = unmappedOf(pinOf('residence', 'EXACT', '1640'));

    expect(offMapReasonOf(pin, 5)).toBe('before-map');
  });

  // EXP-05
  it('gives before-map before outside-map', () => {
    const pin = pinOf('residence', 'EXACT', '1640', { longitude: 60 });

    expect(offMapReasonOf(pin, 5)).toBe('before-map');
  });
});
