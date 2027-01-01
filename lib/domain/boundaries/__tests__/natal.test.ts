import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  DATA,
  expectShapeStart,
  namesAt,
  shapesOfAny,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  ESHOWE,
  HARDING,
  IXOPO,
  KOKSTAD,
  LADYSMITH,
  NATAL,
  NEWCASTLE,
  PIETERMARITZBURG,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesOver } from '@ks/lib/domain/boundaries/polities-at.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';

const natalAt = (point: Point, date: string): string[] =>
  namesAt(NATAL, point, date);

const chain = (point: Point, date: string) =>
  chainOn(point, toDay(date), DATA).map(({ name, type }) => [name, type]);

/** The shapes that start before 1871-10-27. M4.4.8 (#1723) adds the shape of 1897-12-30 to Natal. */
const SHAPES = shapesOfAny(NATAL).filter(
  ({ validFrom }) => validFrom < toDay('1871-10-27')
);

describe('Natalia and Natal from 1839 to 1871', () => {
  // BND-01
  it.each([
    ['1839-02-28', []],
    ['1839-03-01', ['Republic of Natalia']],
    ['1843-05-11', ['Republic of Natalia']],
    ['1843-05-12', ['Republic of Natalia', 'Natal']],
    ['1843-08-07', ['Republic of Natalia', 'Natal']],
    ['1843-08-08', ['Natal']],
    ['1856-07-14', ['Natal']],
    ['1856-07-15', ['Colony of Natal']],
    ['1871-10-26', ['Colony of Natal']],
    ['1871-10-27', ['Colony of Natal']],
  ])('names Pietermaritzburg on %s: %j', (date, names) => {
    expect(natalAt(PIETERMARITZBURG, date)).toEqual(names);
  });

  // BND-05, BND-03
  it('gives the popup of Pietermaritzburg in 1841 as a Republic with no parent', () => {
    expect(chain(PIETERMARITZBURG, '1841-01-01')).toEqual([
      ['Pietermaritzburg', 'District'],
      ['Republic of Natalia', 'Republic'],
    ]);
    expect(
      SHAPES.find(({ validFrom }) => validFrom === toDay('1839-03-01'))
        ?.confidence
    ).toBe('low');
  });

  // BND-03
  it.each([
    [
      '1844-05-30',
      [
        ['Pietermaritzburg', 'District'],
        ['Natal', 'Colony'],
      ],
    ],
    [
      '1844-05-31',
      [
        ['Pietermaritzburg', 'District'],
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      '1850-01-01',
      [
        ['Pietermaritzburg', 'District'],
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      '1856-07-14',
      [
        ['Pietermaritzburg', 'District'],
        ['Natal', 'Colony'],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      '1856-07-15',
      [
        ['Pietermaritzburg', 'District'],
        ['Colony of Natal', 'Colony'],
      ],
    ],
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
    ['1843-05-12', 'natalia', KOKSTAD, LADYSMITH],
    ['1843-05-12', 'colony-of-natal', KOKSTAD, LADYSMITH],
    ['1843-08-08', 'colony-of-natal', KOKSTAD, LADYSMITH],
    ['1843-10-05', 'colony-of-natal', NEWCASTLE, ESHOWE],
    ['1844-11-23', 'colony-of-natal', IXOPO, KOKSTAD],
    ['1845-08-21', 'colony-of-natal', IXOPO, HARDING],
    ['1865-09-13', 'colony-of-natal', HARDING, KOKSTAD],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-01
  it('gives a residence at Pietermaritzburg from 1838 to 1860 its seven parts', () => {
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
      [['Pietermaritzburg', 'Republic of Natalia'], []],
      [['Pietermaritzburg', 'Republic of Natalia', 'Natal'], []],
      [['Pietermaritzburg', 'Natal'], []],
      [['Pietermaritzburg', 'Natal'], ['Cape Colony (British)']],
      [['Pietermaritzburg', 'Colony of Natal'], []],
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
      ['colony-of-natal', '1843-05-12', '1843-08-08', 'low'],
      ['natalia', '1843-05-12', '1843-08-08', 'low'],
      ['colony-of-natal', '1843-08-08', '1843-10-05', 'low'],
      ['colony-of-natal', '1843-10-05', '1844-11-23', 'low'],
      ['colony-of-natal', '1844-11-23', '1845-08-21', 'low'],
      ['colony-of-natal', '1845-08-21', '1865-09-13', 'high'],
      ['colony-of-natal', '1865-09-13', '1897-12-30', 'high'],
    ]);
  });

  // BND-01, NFR-08
  it('cites Theal for each shape, and says "only the month" for 1839', () => {
    const shapes = configShapesOf(NATAL).filter(
      ({ from }) => from < '1871-10-27'
    );

    expect(shapes.map(({ precision }) => precision)).toEqual([
      'month',
      ...Array<string>(7).fill('day'),
    ]);
    expect(shapes.map(({ source }) => source)).toEqual(
      Array<string>(8).fill('theal-history-1795')
    );
    expect(shapes[0].note).toContain('only the month');
    expect(shapes.map(({ note }) => /\bvol\. \d, pp?\. \d/.test(note))).toEqual(
      Array<boolean>(8).fill(true)
    );
    expect(shapes[5].note).toMatch(/395 and 396/);
  });
});
