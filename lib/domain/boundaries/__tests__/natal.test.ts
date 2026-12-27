import { describe, expect, it } from 'vitest';

import type { Place } from '@ks/lib/domain/places/types.ts';

import { DATA } from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  ESHOWE,
  HARDING,
  IXOPO,
  KOKSTAD,
  LADYSMITH,
  NEWCASTLE,
  PIETERMARITZBURG,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  politiesAt,
  politiesOver,
} from '@ks/lib/domain/boundaries/polities-at.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

type Point = Pick<Place, 'latitude' | 'longitude'>;

const NATAL = ['natalia', 'colony-of-natal'];

/** The names of Natalia and Natal at a place on a day. The Cape and the areas are not in it. */
const natalAt = (point: Point, date: string): string[] =>
  politiesAt(point, toDay(date), DATA)
    .filter(({ polity }) => NATAL.includes(polity))
    .map(({ name }) => name);

const chain = (point: Point, date: string) =>
  chainOn(point, toDay(date), DATA).map(({ name, type }) => [name, type]);

const SHAPES = DATA.boundaries
  .filter(({ polity }) => NATAL.includes(polity))
  .toSorted((a, b) => a.validFrom - b.validFrom);

describe('Natalia and Natal from 1839 to 1871', () => {
  // BND-01
  it.each([
    ['1839-02-28', []],
    ['1839-03-01', ['Republic of Natalia']],
    ['1843-05-11', ['Republic of Natalia']],
    ['1843-05-12', ['Natal']],
    ['1856-07-14', ['Natal']],
    ['1856-07-15', ['Colony of Natal']],
    ['1871-10-26', ['Colony of Natal']],
    ['1871-10-27', []],
  ])('names Pietermaritzburg on %s: %j', (date, names) => {
    expect(natalAt(PIETERMARITZBURG, date)).toEqual(names);
  });

  // BND-05, BND-03
  it('gives the popup of Pietermaritzburg in 1841 as a Republic with no parent', () => {
    expect(chain(PIETERMARITZBURG, '1841-01-01')).toEqual([
      ['Republic of Natalia', 'Republic'],
    ]);
    expect(
      SHAPES.find(({ validFrom }) => validFrom === toDay('1839-03-01'))
        ?.confidence
    ).toBe('low');
  });

  // BND-03
  it.each([
    ['1844-05-30', [['Natal', 'Colony']]],
    [
      '1844-05-31',
      [
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      '1850-01-01',
      [
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      '1856-07-14',
      [
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    ['1856-07-15', [['Colony of Natal', 'Colony']]],
  ])('gives the popup of Pietermaritzburg on %s', (date, rows) => {
    expect(chain(PIETERMARITZBURG, date)).toEqual(rows);
  });

  // BND-01
  it.each([
    [NEWCASTLE, '1843-10-04', []],
    [NEWCASTLE, '1843-10-05', ['Natal']],
    [KOKSTAD, '1844-11-22', ['Natal']],
    [KOKSTAD, '1844-11-23', []],
    [HARDING, '1865-09-12', []],
    [HARDING, '1865-09-13', ['Colony of Natal']],
  ])('puts a place on its side of a border on %s', (point, date, names) => {
    expect(natalAt(point, date)).toEqual(names);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1839-03-01', 'natalia', KOKSTAD, LADYSMITH],
    ['1843-05-12', 'colony-of-natal', KOKSTAD, LADYSMITH],
    ['1843-10-05', 'colony-of-natal', NEWCASTLE, ESHOWE],
    ['1844-11-23', 'colony-of-natal', IXOPO, KOKSTAD],
    ['1845-08-21', 'colony-of-natal', IXOPO, HARDING],
    ['1865-09-13', 'colony-of-natal', HARDING, KOKSTAD],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (date, polity, inside, outside) => {
      const holds = (point: Point) =>
        politiesAt(point, toDay(date), DATA).some(row => row.polity === polity);

      expect(SHAPES.map(({ validFrom }) => fromDay(validFrom))).toContain(date);
      expect(holds(inside)).toBe(true);
      expect(holds(outside)).toBe(false);
    }
  );

  // BND-01
  it('gives a residence at Pietermaritzburg from 1838 to 1860 its five parts', () => {
    expect(
      politiesOver(
        PIETERMARITZBURG,
        { validFrom: toDay('1838-01-01'), validTo: toDay('1861-01-01') },
        DATA
      ).map(({ parents, rows }) => [
        rows.map(({ name }) => name),
        parents.map(({ name }) => name),
      ])
    ).toEqual([
      [[], []],
      [['Republic of Natalia'], []],
      [['Natal'], []],
      [['Natal'], ['Cape Colony (British)']],
      [['Colony of Natal'], []],
    ]);
  });

  // BND-05
  it('draws the border dashed until 1845-08-21, and solid from then on', () => {
    expect(
      SHAPES.map(({ confidence, polity, validFrom, validTo }) => [
        polity,
        fromDay(validFrom),
        validTo === null ? null : fromDay(validTo),
        confidence,
      ])
    ).toEqual([
      ['natalia', '1839-03-01', '1843-05-12', 'low'],
      ['colony-of-natal', '1843-05-12', '1843-10-05', 'low'],
      ['colony-of-natal', '1843-10-05', '1844-11-23', 'low'],
      ['colony-of-natal', '1844-11-23', '1845-08-21', 'low'],
      ['colony-of-natal', '1845-08-21', '1865-09-13', 'high'],
      ['colony-of-natal', '1865-09-13', '1871-10-27', 'high'],
    ]);
  });

  // BND-01, NFR-08
  it('cites Theal for each shape, and says "only the month" for 1839', () => {
    const shapes = readConfigs('.')
      .filter(({ polity }) => NATAL.includes(polity))
      .flatMap(({ shapes: rows }) => rows)
      .toSorted((a, b) => a.from.localeCompare(b.from));

    expect(shapes.map(({ precision }) => precision)).toEqual([
      'month',
      ...Array<string>(5).fill('day'),
    ]);
    expect(shapes.map(({ source }) => source)).toEqual(
      Array<string>(6).fill('theal-history-1795')
    );
    expect(shapes[0].note).toContain('only the month');
    expect(shapes.map(({ note }) => /\bvol\. \d, pp?\. \d/.test(note))).toEqual(
      Array<boolean>(6).fill(true)
    );
    expect(shapes[3].note).toMatch(/395 and 396/);
  });
});
