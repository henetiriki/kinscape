import { describe, expect, it } from 'vitest';

import type { BoundaryVersion } from '@ks/lib/domain/boundaries/types.ts';

import { version as fake } from '@ks/__tests__/boundary-data.ts';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { districtCount, districtDays } from '@ks/lib/domain/map/districts.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

const district = (
  polity: string,
  validFrom: number,
  validTo: null | number,
  level: BoundaryVersion['level'] = 'district'
): BoundaryVersion => ({
  ...fake('1652-01-01', null),
  level,
  polity,
  validFrom: asDay(validFrom),
  validTo: validTo === null ? null : asDay(validTo),
});

describe('districtDays and districtCount', () => {
  // BND-11
  it('counts no district of an empty list', () => {
    expect(districtCount(districtDays([]), asDay(5))).toBe(0);
  });

  // BND-11
  it('counts one district on its days, and none before or after', () => {
    const days = districtDays([district('a', 3, 8)]);

    expect([2, 3, 7, 8].map(day => districtCount(days, asDay(day)))).toEqual([
      0, 1, 1, 0,
    ]);
  });

  // BND-11
  it('counts a district once when two shapes hold one day', () => {
    const days = districtDays([district('a', 1, 9), district('a', 3, 6)]);

    expect(districtCount(days, asDay(4))).toBe(1);
  });

  // BND-11
  it('counts a district once across two versions that touch', () => {
    const days = districtDays([district('a', 1, 5), district('a', 5, 9)]);

    expect(days).toEqual([{ validFrom: 1, validTo: 9 }]);
    expect(districtCount(days, asDay(5))).toBe(1);
  });

  // BND-11
  it('counts each of four districts', () => {
    const days = districtDays([
      district('a', 1, null),
      district('b', 1, null),
      district('c', 1, 9),
      district('d', 2, null),
    ]);

    expect(districtCount(days, asDay(3))).toBe(4);
    expect(districtCount(days, asDay(9))).toBe(3);
  });

  it('ignores a version of another level', () => {
    expect(
      districtDays([district('a', 1, 9, 'polity'), district('b', 1, 9, 'area')])
    ).toEqual([]);
  });

  it('gives the same days for the same list and new days for another list', () => {
    const list = [district('a', 1, 9)];
    const days = districtDays(list);

    expect(districtDays(list)).toBe(days);
    expect(districtDays([...list])).not.toBe(days);
    expect(districtDays([...list])).toEqual(days);
  });
});

describe('districtCount on the data', () => {
  const days = districtDays(loadAppData().boundaries);

  // BND-11
  it('counts no district on 1682-08-30', () => {
    expect(districtCount(days, toDay('1682-08-30'))).toBe(0);
  });

  // BND-11
  it('counts one district on 1685-07-15', () => {
    expect(districtCount(days, toDay('1685-07-15'))).toBe(1);
  });

  // BND-11
  it('counts four districts on 1800-01-01', () => {
    expect(districtCount(days, toDay('1800-01-01'))).toBe(4);
  });

  // BND-11
  it.each([
    ['1910-05-31', 15],
    ['2022-03-31', 15],
    ['2022-04-01', 8],
    ['2025-02-03', 5],
    ['2026-12-31', 5],
  ])('counts the districts on %s', (date, count) => {
    expect(districtCount(days, toDay(date))).toBe(count);
  });
});
