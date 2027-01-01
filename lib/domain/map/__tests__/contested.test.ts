import { describe, expect, it } from 'vitest';

import type { BoundaryVersion } from '@ks/lib/domain/boundaries/types.ts';

import { version as fake } from '@ks/__tests__/boundary-data.ts';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  contestedAreas,
  contestedCount,
  contestedDays,
} from '@ks/lib/domain/map/contested.mts';
import { merge } from '@ks/lib/domain/validity/validity.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

const SHAPE = (x: number): BoundaryVersion['geometry'] => ({
  coordinates: [
    [
      [
        [x, 0],
        [x + 1, 0],
        [x + 1, 1],
        [x, 0],
      ],
    ],
  ],
  type: 'MultiPolygon',
});

const version = (
  polity: string,
  validFrom: number,
  validTo: null | number,
  options: { contested?: boolean; x?: number } = {}
): BoundaryVersion => ({
  ...fake('1652-01-01', null),
  contested: options.contested ?? true,
  geometry: SHAPE(options.x ?? 0),
  polity,
  validFrom: asDay(validFrom),
  validTo: validTo === null ? null : asDay(validTo),
});

describe('contestedDays and contestedCount', () => {
  const days = contestedDays([
    version('a', 1, 9),
    version('b', 3, 8),
    version('c', 5, 7),
  ]);

  // BND-04
  it('gives the days of each area and no geometry', () => {
    expect(days).toEqual([{ validFrom: 5, validTo: 7 }]);
  });

  // BND-04
  it.each([
    [4, 0],
    [5, 1],
    [6, 1],
    [7, 0],
  ])('counts the areas on day %i: %i', (day, count) => {
    expect(contestedCount(days, asDay(day))).toBe(count);
  });
});

describe('contestedDays on the data', () => {
  const { boundaries } = loadAppData();
  const days = contestedDays(boundaries);

  // BND-04
  it('finds four areas: the claims of 1843, of 1880 and the two of 1900, the last two to 1902-05-31', () => {
    expect(days.toSorted((a, b) => a.validFrom - b.validFrom)).toEqual([
      { validFrom: toDay('1843-05-12'), validTo: toDay('1843-08-08') },
      { validFrom: toDay('1880-12-16'), validTo: toDay('1881-08-08') },
      { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
      { validFrom: toDay('1900-09-01'), validTo: toDay('1902-05-31') },
    ]);
  });

  // BND-04
  it('merges the areas into three spans, the last from 1900-05-24 to 1902-05-31', () => {
    expect(merge(days)).toEqual([
      { validFrom: toDay('1843-05-12'), validTo: toDay('1843-08-08') },
      { validFrom: toDay('1880-12-16'), validTo: toDay('1881-08-08') },
      { validFrom: toDay('1900-05-24'), validTo: toDay('1902-05-31') },
    ]);
  });

  // BND-04
  it.each([
    ['1843-05-11', 0],
    ['1843-05-12', 1],
    ['1843-08-07', 1],
    ['1843-08-08', 0],
    ['1880-12-15', 0],
    ['1880-12-16', 1],
    ['1881-08-07', 1],
    ['1881-08-08', 0],
    ['1900-05-23', 0],
    ['1900-05-24', 1],
    ['1900-09-01', 2],
    ['1902-05-30', 2],
    ['1902-05-31', 0],
  ])('counts the areas on %s: %i', (date, count) => {
    expect(contestedCount(days, toDay(date))).toBe(count);
  });

  it('gives the same days for the same list of versions', () => {
    expect(contestedDays(boundaries)).toBe(days);
  });

  it('works out the days again for another list of versions', () => {
    expect(contestedDays([...boundaries])).not.toBe(days);
    expect(contestedDays([...boundaries])).toEqual(days);
  });
});

describe('contestedAreas', () => {
  // BND-04
  it('groups the contested versions of one geometry into one area', () => {
    const areas = contestedAreas([
      version('republic', 30, 90),
      version('colony', 40, 80),
      version('other', 30, 90, { contested: false }),
    ]);

    expect(areas).toHaveLength(1);
    expect(areas[0]).toMatchObject({ validFrom: 40, validTo: 80 });
    expect(areas[0].versions).toHaveLength(2);
  });

  // BND-04
  it('gives one area for each geometry', () => {
    const areas = contestedAreas([
      version('a', 1, 9),
      version('b', 1, 9),
      version('c', 2, 8, { x: 5 }),
      version('d', 2, 8, { x: 5 }),
    ]);

    expect(areas.map(({ validFrom }) => validFrom)).toEqual([1, 2]);
  });

  // BND-04
  it('puts first the claim whose Polity has the earliest first day of all its versions', () => {
    const areas = contestedAreas([
      version('colony', 40, 80),
      version('republic', 50, 80),
      version('republic', 5, 10, { contested: false, x: 9 }),
    ]);

    expect(areas[0].versions.map(({ polity }) => polity)).toEqual([
      'republic',
      'colony',
    ]);
  });

  it('keeps the order of the data for two Polities that started on one day', () => {
    const areas = contestedAreas([version('b', 5, 9), version('a', 5, 9)]);

    expect(areas[0].versions.map(({ polity }) => polity)).toEqual(['b', 'a']);
  });

  it('makes no area of a lone contested version or of a span that does not overlap', () => {
    expect(contestedAreas([version('a', 1, 9)])).toEqual([]);
    expect(contestedAreas([version('a', 1, 5), version('b', 5, 9)])).toEqual(
      []
    );
  });

  // BND-04
  it('holds the versions of one Polity as one claim', () => {
    const [area] = contestedAreas([
      version('republic', 1, 5),
      version('republic', 5, 9),
      version('colony', 3, 8),
    ]);

    expect(area).toMatchObject({ validFrom: 3, validTo: 8 });
    expect(area.versions.map(({ polity }) => polity)).toEqual([
      'republic',
      'colony',
    ]);
  });

  it('gives one area for each run of days that every claim holds, with the version of that run', () => {
    const areas = contestedAreas([
      version('republic', 1, 4),
      version('republic', 6, 9),
      version('colony', 3, 8),
    ]);

    expect(areas.map(({ validFrom, validTo }) => [validFrom, validTo])).toEqual(
      [
        [3, 4],
        [6, 8],
      ]
    );
    expect(areas.map(({ versions }) => versions[0].validFrom)).toEqual([1, 6]);
  });

  it('makes no area of two versions of one Polity', () => {
    expect(contestedAreas([version('a', 1, 5), version('a', 3, 9)])).toEqual(
      []
    );
  });

  it('ends an area never when each claim is current', () => {
    const [area] = contestedAreas([
      version('a', 1, null),
      version('b', 3, null),
    ]);

    expect(area).toMatchObject({ validFrom: 3, validTo: null });
  });

  it('ignores a contested area-level version', () => {
    expect(
      contestedAreas([
        { ...version('a', 1, 9), level: 'area' },
        { ...version('b', 1, 9), level: 'area' },
      ])
    ).toEqual([]);
  });
});
