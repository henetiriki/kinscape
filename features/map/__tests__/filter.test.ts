import { featureFilter } from '@maplibre/maplibre-gl-style-spec';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { dateFilter, spanFilter } from '@ks/features/map/filter';
import { asDay } from '@ks/lib/domain/boundaries/model.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';

const keeps = (day: number, properties: Record<string, unknown>): boolean =>
  featureFilter(dateFilter(asDay(day), 'boundary'), 'filter').filter(
    { zoom: 0 },
    { geometry: [], id: 1, properties, type: 1 }
  );

describe('dateFilter agrees with isCurrentOn', () => {
  const range = { validFrom: asDay(1000), validTo: asDay(2000) };

  it.each([
    [999, false],
    [1000, true],
    [1999, true],
    [2000, false],
  ])('on day %i of 1000–2000', (day, expected) => {
    expect(isCurrentOn(range, asDay(day))).toBe(expected);
    expect(keeps(day, { ...range, kind: 'boundary' })).toBe(expected);
  });

  it.each([999, 1000, 1001, 100_000])(
    'on day %i of a range with no end, null or missing',
    day => {
      const open = { validFrom: asDay(1000), validTo: null };
      const expected = day >= open.validFrom;

      expect(isCurrentOn(open, asDay(day))).toBe(expected);
      expect(keeps(day, { ...open, kind: 'boundary' })).toBe(expected);
      expect(keeps(day, { kind: 'boundary', validFrom: 1000 })).toBe(expected);
    }
  );

  it('drops a label feature under the boundary filter', () => {
    expect(keeps(1500, { ...range, kind: 'label' })).toBe(false);
  });
});

describe('spanFilter agrees with isCurrentOn', () => {
  const range = { validFrom: asDay(1000), validTo: asDay(2000) };
  const open = { validFrom: asDay(1000), validTo: null };
  const spans = (day: number, properties: Record<string, unknown>): boolean =>
    featureFilter(spanFilter(asDay(day)), 'filter').filter(
      { zoom: 0 },
      { geometry: [], id: 1, properties, type: 1 }
    );

  it.each([999, 1000, 1999, 2000])('on day %i of 1000–2000', day => {
    expect(spans(day, range)).toBe(isCurrentOn(range, asDay(day)));
  });

  it.each([999, 1000, 100_000])('on day %i of a range with no end', day => {
    expect(spans(day, open)).toBe(isCurrentOn(open, asDay(day)));
  });

  it('keeps a feature of any kind', () => {
    expect(spans(1500, { ...range, kind: 'label' })).toBe(true);
  });
});

describe('the style-spec under test', () => {
  it("is the copy maplibre-gl runs, so the test checks the map's version", () => {
    const require = createRequire(import.meta.url);
    // maplibre-gl's "exports" has no CommonJS entry, so resolve from its folder.
    const fromMaplibre = createRequire(
      join(process.cwd(), 'node_modules/maplibre-gl/package.json')
    ).resolve('@maplibre/maplibre-gl-style-spec');

    expect(fromMaplibre).toBe(
      require.resolve('@maplibre/maplibre-gl-style-spec')
    );
  });
});

describe('dateFilter', () => {
  it('keeps one kind of feature that is current on the day', () => {
    expect(dateFilter(asDay(100), 'boundary')).toEqual([
      'all',
      ['==', ['get', 'kind'], 'boundary'],
      ['<=', ['get', 'validFrom'], 100],
      ['any', ['==', ['get', 'validTo'], null], ['<', 100, ['get', 'validTo']]],
    ]);
  });

  it('keeps the district label of the day and no other kind', () => {
    const range = { validFrom: asDay(1000), validTo: asDay(2000) };
    const keepsLabel = (day: number, kind: string): boolean =>
      featureFilter(dateFilter(asDay(day), 'district-label'), 'filter').filter(
        { zoom: 0 },
        { geometry: [], id: 1, properties: { ...range, kind }, type: 1 }
      );

    expect(keepsLabel(1500, 'district-label')).toBe(true);
    expect(keepsLabel(2000, 'district-label')).toBe(false);
    expect(keepsLabel(1500, 'label')).toBe(false);
  });

  it('appends extra conditions', () => {
    const extra = ['==', ['get', 'confidence'], 'low'] as never;

    expect(dateFilter(asDay(5), 'label', extra).at(-1)).toBe(extra);
  });
});
