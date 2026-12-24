import { describe, expect, it } from 'vitest';

import type {
  BoundaryData,
  BoundaryVersion,
} from '@ks/lib/domain/boundaries/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  borderDates,
  boundaryCoverage,
  nearestBorders,
} from '@ks/lib/domain/map/coverage.mts';

const version = (from: string, to: null | string): BoundaryVersion => ({
  confidence: 'high',
  contested: false,
  file: 'f',
  geometry: { coordinates: [], type: 'MultiPolygon' },
  level: 'polity',
  polity: 'p',
  source: 's',
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

const dataOf = (...boundaries: BoundaryVersion[]): BoundaryData => ({
  boundaries,
  names: [],
  parents: [],
  polities: [],
  sources: [],
  types: [],
});

describe('boundaryCoverage', () => {
  it('is empty without Boundary versions', () => {
    expect(boundaryCoverage(dataOf())).toEqual([]);
  });

  it('merges versions that touch or overlap and keeps a gap', () => {
    const coverage = boundaryCoverage(
      dataOf(
        version('1994-04-27', '2006-03-01'),
        version('1910-05-31', '1920-01-01'),
        version('1919-01-01', '1925-01-01'),
        version('1925-01-01', '1930-01-01'),
        version('1930-01-01', '1931-01-01'),
        version('2006-03-01', null)
      )
    );

    expect(coverage).toEqual([
      { validFrom: toDay('1910-05-31'), validTo: toDay('1931-01-01') },
      { validFrom: toDay('1994-04-27'), validTo: null },
    ]);
  });

  it('lets an open-ended version absorb the ones after it', () => {
    expect(
      boundaryCoverage(
        dataOf(version('1994-04-27', null), version('2000-01-01', '2001-01-01'))
      )
    ).toEqual([{ validFrom: toDay('1994-04-27'), validTo: null }]);
  });

  it('keeps a later, shorter version inside an earlier span', () => {
    expect(
      boundaryCoverage(
        dataOf(
          version('1910-05-31', '1990-01-01'),
          version('1950-01-01', '1960-01-01')
        )
      )
    ).toEqual([
      { validFrom: toDay('1910-05-31'), validTo: toDay('1990-01-01') },
    ]);
  });
});

describe('boundaryCoverage levels', () => {
  it('ignores a Boundary version of the level district', () => {
    expect(
      boundaryCoverage(
        dataOf({ ...version('1910-05-31', null), level: 'district' })
      )
    ).toEqual([]);
  });
});

const LAST = toDay('2026-01-01');

// MAP-03
describe('nearestBorders', () => {
  const coverage = boundaryCoverage(
    dataOf(version('1652-04-06', '1847-12-17'), version('1910-05-31', null))
  );

  it('gives the day itself if a span holds it', () => {
    expect(nearestBorders(coverage, toDay('1700-01-01'), LAST)).toBe(
      toDay('1700-01-01')
    );
  });

  it('gives the last day of the span before', () => {
    expect(nearestBorders(coverage, toDay('1850-01-01'), LAST)).toBe(
      toDay('1847-12-16')
    );
  });

  it('gives the first day of the span after', () => {
    expect(nearestBorders(coverage, toDay('1900-01-01'), LAST)).toBe(
      toDay('1910-05-31')
    );
  });

  it('gives the earlier day on a tie', () => {
    const tie = boundaryCoverage(
      dataOf(version('1700-01-01', '1700-01-11'), version('1700-01-21', null))
    );

    expect(nearestBorders(tie, toDay('1700-01-15'), LAST)).toBe(
      toDay('1700-01-10')
    );
  });

  it('skips a span that starts after the last day', () => {
    expect(
      nearestBorders(
        boundaryCoverage(dataOf(version('2030-01-01', null))),
        toDay('2000-01-01'),
        LAST
      )
    ).toBeUndefined();
  });

  it('gives undefined with no spans', () => {
    expect(nearestBorders([], toDay('2000-01-01'), LAST)).toBeUndefined();
  });
});

describe('borderDates', () => {
  it('gives the years for two years', () => {
    expect(borderDates(toDay('1850-01-01'), toDay('1847-12-16'))).toEqual({
      day: '1850',
      nearest: '1847',
    });
  });

  it('gives full dates for one year', () => {
    expect(borderDates(toDay('1652-01-01'), toDay('1652-04-06'))).toEqual({
      day: '1 January 1652',
      nearest: '6 April 1652',
    });
  });
});
