import { expect, it } from 'vitest';

import type {
  BoundaryData,
  BoundaryVersion,
} from '@ks/lib/domain/boundaries/types.ts';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  contestedAreas,
  contestedCount,
} from '@ks/lib/domain/map/contested.mts';
import { merge } from '@ks/lib/domain/validity/validity.mts';

const version = (
  polity: string,
  from: string,
  to: null | string,
  extra: Partial<BoundaryVersion> = {}
): BoundaryVersion => ({
  confidence: 'high',
  contested: true,
  file: 'f',
  geometry: { coordinates: [[[[0, 0]]]] as never, type: 'MultiPolygon' },
  level: 'polity',
  polity,
  source: 's',
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
  ...extra,
});

const dataOf = (boundaries: BoundaryVersion[]): BoundaryData => ({
  ...DATA,
  boundaries,
});

// BND-04
it('finds the two contested areas of the data', () => {
  expect(contestedAreas(DATA)).toEqual([
    { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
    { validFrom: toDay('1900-09-01'), validTo: toDay('1902-05-31') },
  ]);
});

// BND-04
it('finds one span of the two areas', () => {
  expect(merge(contestedAreas(DATA))).toEqual([
    { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
  ]);
});

// BND-04
it.each([
  ['1900-05-23', 0],
  ['1900-05-24', 1],
  ['1900-09-01', 2],
  ['1902-05-30', 2],
  ['1902-05-31', 0],
])('counts the contested areas on %s: %i', (date, count) => {
  expect(contestedCount(contestedAreas(DATA), toDay(date))).toBe(count);
});

it('makes one area of two claims with the same shape and days', () => {
  const data = dataOf([
    version('a', '1900-01-01', '1901-01-01'),
    version('b', '1900-01-01', '1901-01-01'),
  ]);

  expect(contestedAreas(data)).toHaveLength(1);
});

it('keeps two shapes with the same days apart', () => {
  const data = dataOf([
    version('a', '1900-01-01', '1901-01-01'),
    version('b', '1900-01-01', '1901-01-01', {
      geometry: { coordinates: [[[[1, 1]]]] as never, type: 'MultiPolygon' },
    }),
  ]);

  expect(contestedAreas(data)).toHaveLength(2);
});

it('keeps the same shape on other days apart, and an open end', () => {
  const data = dataOf([
    version('a', '1900-01-01', '1901-01-01'),
    version('b', '1900-01-01', null),
  ]);

  expect(contestedAreas(data)).toEqual([
    { validFrom: toDay('1900-01-01'), validTo: toDay('1901-01-01') },
    { validFrom: toDay('1900-01-01'), validTo: null },
  ]);
});

it('skips a version that is not contested or not a Polity', () => {
  const data = dataOf([
    version('a', '1900-01-01', '1901-01-01', { contested: false }),
    version('b', '1900-01-01', '1901-01-01', { level: 'area' }),
  ]);

  expect(contestedAreas(data)).toEqual([]);
});

it('gives the same array for the same data', () => {
  const data = dataOf([version('a', '1900-01-01', '1901-01-01')]);

  expect(contestedAreas(data)).toBe(contestedAreas(data));
});
