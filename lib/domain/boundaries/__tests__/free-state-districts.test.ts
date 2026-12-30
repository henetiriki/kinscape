import { describe, expect, it } from 'vitest';

import type { Point, Row } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  DATA,
  expectRowsDocumented,
  expectShapeDays,
  expectShapeStart,
  expectSharedLine,
  over,
  popupRowsAt,
  shapesOf,
  tablesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BETHLEHEM,
  BLOEMFONTEIN,
  EDENBURG,
  FAURESMITH,
  HARRISMITH,
  KROONSTAD,
  POTCHEFSTROOM,
  SENEKAL,
  SMITHFIELD,
  VREDE,
  WEPENER,
  WINBURG,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesOver } from '@ks/lib/domain/boundaries/polities-at.mts';
import { savedText } from '@ks/lib/domain/pins/chain.mts';

const BF = 'bloemfontein-district';
const WB = 'winburg-district';
const SM = 'smithfield-district';
const HS = 'harrismith-district';

const BO = 'borckenhagen-oranjevrijstaat-1892';
const PR = 'orc-proclamations-1902';
const S = 'theal-history-1795';

/** Each shape of the rows of the plan of M4.6.9: the first day, the precision and source of the date, a place inside the shape and one outside it. */
const ROWS: Row[] = [
  [BF, '1848-03-08', 'day', S, BLOEMFONTEIN, WINBURG],
  [BF, '1854-02-23', 'day', S, BLOEMFONTEIN, FAURESMITH],
  [BF, '1884-06-01', 'month', BO, BLOEMFONTEIN, WEPENER],
  [BF, '1902-05-31', 'day', PR, BLOEMFONTEIN, WEPENER],
  [BF, '1902-06-20', 'day', PR, BLOEMFONTEIN, EDENBURG],
  [WB, '1844-04-10', 'day', S, WINBURG, POTCHEFSTROOM],
  [WB, '1847-10-27', 'day', S, WINBURG, POTCHEFSTROOM],
  [WB, '1848-02-03', 'day', S, WINBURG, POTCHEFSTROOM],
  [WB, '1848-03-08', 'day', S, WINBURG, BLOEMFONTEIN],
  [WB, '1848-09-01', 'month', S, WINBURG, HARRISMITH],
  [WB, '1854-02-23', 'day', S, WINBURG, HARRISMITH],
  [WB, '1854-09-13', 'day', S, HARRISMITH, BLOEMFONTEIN],
  [WB, '1856-10-01', 'month', S, WINBURG, HARRISMITH],
  [WB, '1859-08-30', 'day', S, WINBURG, KROONSTAD],
  [WB, '1871-05-01', 'month', S, WINBURG, BETHLEHEM],
  [WB, '1902-05-31', 'day', PR, WINBURG, BETHLEHEM],
  [WB, '1902-06-20', 'day', PR, WINBURG, SENEKAL],
  [SM, '1848-03-22', 'day', S, SMITHFIELD, BLOEMFONTEIN],
  [SM, '1854-02-23', 'day', S, SMITHFIELD, BLOEMFONTEIN],
  [SM, '1884-06-01', 'month', BO, SMITHFIELD, WEPENER],
  [SM, '1902-05-31', 'day', PR, SMITHFIELD, WEPENER],
  [SM, '1902-06-20', 'day', PR, SMITHFIELD, EDENBURG],
  [HS, '1848-09-01', 'month', S, HARRISMITH, WINBURG],
  [HS, '1849-05-16', 'day', S, HARRISMITH, WINBURG],
  [HS, '1854-02-23', 'day', S, HARRISMITH, WINBURG],
  [HS, '1856-10-01', 'month', S, HARRISMITH, WINBURG],
  [HS, '1871-05-01', 'month', S, HARRISMITH, BETHLEHEM],
  [HS, '1890-01-01', 'year', BO, HARRISMITH, VREDE],
  [HS, '1902-05-31', 'day', PR, HARRISMITH, VREDE],
  [HS, '1902-06-20', 'day', PR, HARRISMITH, VREDE],
];

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [BF, '1855-10-01'],
  [BF, '1858-09-29'],
  [BF, '1866-03-26'],
  [BF, '1866-04-03'],
  [BF, '1869-02-12'],
  [BF, '1870-04-11'],
  [BF, '1871-10-27'],
  [BF, '1876-12-11'],
  [WB, '1866-03-26'],
  [WB, '1866-04-03'],
  [WB, '1870-04-11'],
  [WB, '1871-10-27'],
  [WB, '1876-12-11'],
  [SM, '1858-09-29'],
  [SM, '1866-04-03'],
  [SM, '1869-02-12'],
  [HS, '1870-02-19'],
];

const DISTRICT = 'District';

describe('the first districts of the Free State', () => {
  // BND-01
  it.each(ROWS)(
    'starts %s on %s with a place inside it and one outside it',
    (...[polity, from, , , inside, outside]) => {
      expectShapeStart(shapesOf(polity), [from, polity, inside, outside]);
    }
  );

  // BND-01
  it('has the 30 shapes of the rows and the shapes of the moves of the parents, and no other', () => {
    expect(ROWS).toHaveLength(30);
    expectShapeDays([BF, WB, SM, HS], ROWS, MOVES);
  });

  // BND-01
  it('gives each shape low confidence, its source and precision, and a note with a page', () => {
    expect(ROWS).toHaveLength(30);
    expectRowsDocumented(ROWS);
  });

  // BND-01
  it.each<
    [string, { names: unknown[][]; parents: unknown[][]; types: unknown[][] }]
  >([
    [
      BF,
      {
        names: [['Bloemfontein', '1848-03-08', '1910-05-31']],
        parents: [
          ['orange-river-sovereignty', '1848-03-08', '1854-02-23'],
          ['orange-free-state-republic', '1854-02-23', '1902-05-31'],
          ['orange-river-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [['district', '1848-03-08', '1910-05-31']],
      },
    ],
    [
      WB,
      {
        names: [
          ['Winburg', '1844-04-10', '1846-06-01'],
          ['Winburg', '1847-10-27', '1910-05-31'],
        ],
        parents: [
          ['winburg-potchefstroom', '1844-04-10', '1846-06-01'],
          ['winburg-potchefstroom', '1847-10-27', '1848-02-03'],
          ['orange-river-sovereignty', '1848-02-03', '1854-02-23'],
          ['orange-free-state-republic', '1854-02-23', '1902-05-31'],
          ['orange-river-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [
          ['district', '1844-04-10', '1846-06-01'],
          ['district', '1847-10-27', '1910-05-31'],
        ],
      },
    ],
    [
      SM,
      {
        names: [
          ['Caledon River', '1848-03-22', '1902-06-20'],
          ['Smithfield', '1902-06-20', '1910-05-31'],
        ],
        parents: [
          ['orange-river-sovereignty', '1848-03-22', '1854-02-23'],
          ['orange-free-state-republic', '1854-02-23', '1902-05-31'],
          ['orange-river-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [
          ['district', '1848-03-22', '1902-06-20'],
          ['district', '1902-06-20', '1910-05-31'],
        ],
      },
    ],
    [
      HS,
      {
        names: [
          ['Vaal River', '1848-09-01', '1849-05-16'],
          ['Harrismith', '1849-05-16', '1854-09-13'],
          ['Harrismith', '1856-10-01', '1910-05-31'],
        ],
        parents: [
          ['orange-river-sovereignty', '1848-09-01', '1854-02-23'],
          ['orange-free-state-republic', '1854-02-23', '1854-09-13'],
          ['orange-free-state-republic', '1856-10-01', '1902-05-31'],
          ['orange-river-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [
          ['district', '1848-09-01', '1849-05-16'],
          ['district', '1849-05-16', '1854-09-13'],
          ['district', '1856-10-01', '1910-05-31'],
        ],
      },
    ],
  ])(
    'gives %s its names, its type and its parents, with the last day of 1910-05-30',
    (polity, expected) => {
      expect(tablesOf(polity)).toEqual(expected);
    }
  );

  // BND-03
  it.each<[string, Point, string]>([
    [BF, BLOEMFONTEIN, 'Bloemfontein'],
    [WB, WINBURG, 'Winburg'],
    [SM, SMITHFIELD, 'Smithfield'],
    [HS, HARRISMITH, 'Harrismith'],
  ])(
    'names %s and the colony at its town on 1910-05-30',
    (polity, place, name) => {
      expect(polity).toMatch(/-district$/);
      expect(popupRowsAt(place, '1910-05-30')).toEqual([
        [name, DISTRICT],
        ['Orange River Colony', 'Colony'],
      ]);
    }
  );

  // BND-01, BND-03
  it.each<[string, Point, string, string[][]]>([
    ['Winburg', WINBURG, '1844-04-09', [['Winburg', 'Republic']]],
    [
      'Winburg',
      WINBURG,
      '1844-04-10',
      [
        ['Winburg', DISTRICT],
        ['Winburg-Potchefstroom', 'Republic'],
      ],
    ],
    ['Winburg', WINBURG, '1846-12-01', [['Winburg-Potchefstroom', 'Republic']]],
    [
      'Winburg',
      WINBURG,
      '1847-10-27',
      [
        ['Winburg', DISTRICT],
        ['Winburg-Potchefstroom', 'Republic'],
      ],
    ],
    [
      'Winburg',
      WINBURG,
      '1848-02-02',
      [
        ['Winburg', DISTRICT],
        ['Winburg-Potchefstroom', 'Republic'],
      ],
    ],
    [
      'Winburg',
      WINBURG,
      '1848-02-03',
      [
        ['Winburg', DISTRICT],
        ['Orange River Sovereignty', 'Colony'],
      ],
    ],
    [
      'Harrismith',
      HARRISMITH,
      '1849-05-15',
      [
        ['Vaal River', DISTRICT],
        ['Orange River Sovereignty', 'Colony'],
      ],
    ],
    [
      'Harrismith',
      HARRISMITH,
      '1849-05-16',
      [
        ['Harrismith', DISTRICT],
        ['Orange River Sovereignty', 'Colony'],
      ],
    ],
    [
      'Harrismith',
      HARRISMITH,
      '1854-09-12',
      [
        ['Harrismith', DISTRICT],
        ['Orange Free State', 'Republic'],
      ],
    ],
    [
      'Harrismith',
      HARRISMITH,
      '1854-09-13',
      [
        ['Winburg', DISTRICT],
        ['Orange Free State', 'Republic'],
      ],
    ],
    [
      'Harrismith',
      HARRISMITH,
      '1856-10-01',
      [
        ['Harrismith', DISTRICT],
        ['Orange Free State', 'Republic'],
      ],
    ],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1854-02-22',
      [
        ['Bloemfontein', DISTRICT],
        ['Orange River Sovereignty', 'Colony'],
      ],
    ],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1854-02-23',
      [
        ['Bloemfontein', DISTRICT],
        ['Orange Free State', 'Republic'],
      ],
    ],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1902-05-30',
      [
        ['Bloemfontein', DISTRICT],
        ['Orange Free State', 'Republic · contested claim'],
        ['Orange River Colony', 'Colony · contested claim'],
      ],
    ],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1902-05-31',
      [
        ['Bloemfontein', DISTRICT],
        ['Orange River Colony', 'Colony'],
      ],
    ],
    [
      'Kroonstad',
      KROONSTAD,
      '1859-08-29',
      [
        ['Winburg', DISTRICT],
        ['Orange Free State', 'Republic'],
      ],
    ],
    ['Kroonstad', KROONSTAD, '1859-08-30', [['Orange Free State', 'Republic']]],
    [
      'Smithfield',
      SMITHFIELD,
      '1902-06-19',
      [
        ['Caledon River', DISTRICT],
        ['Orange River Colony', 'Colony'],
      ],
    ],
    [
      'Smithfield',
      SMITHFIELD,
      '1902-06-20',
      [
        ['Smithfield', DISTRICT],
        ['Orange River Colony', 'Colony'],
      ],
    ],
  ])('gives the popup of %s on %s', (_place, place, date, rows) => {
    expect(popupRowsAt(place, date)).toEqual(rows);
  });

  // BND-02, PIN-05
  it('gives a residence at Bloemfontein from 1899 to 1905 the district, then the claims, and the toast of the polities', () => {
    expect(
      over(
        [BLOEMFONTEIN.latitude, BLOEMFONTEIN.longitude],
        '1899-01-01',
        '1905-01-01'
      )
    ).toEqual([
      {
        from: '1899-01-01',
        parents: [],
        rows: [
          ['Bloemfontein', 'district'],
          ['Orange Free State', 'republic'],
        ],
        to: '1900-05-24',
      },
      {
        from: '1900-05-24',
        parents: [],
        rows: [
          ['Bloemfontein', 'district'],
          ['Orange Free State', 'republic'],
          ['Orange River Colony', 'colony'],
        ],
        to: '1902-05-31',
      },
      {
        from: '1902-05-31',
        parents: [],
        rows: [
          ['Bloemfontein', 'district'],
          ['Orange River Colony', 'colony'],
        ],
        to: '1905-01-01',
      },
    ]);
    expect(
      savedText(
        politiesOver(
          BLOEMFONTEIN,
          { validFrom: toDay('1899-01-01'), validTo: toDay('1905-01-01') },
          DATA
        )
      )
    ).toBe('Pin saved. 2 polities');
  });

  // BND-02
  it.each<[string, [string, string], [string, string], string[]]>([
    [
      'L11',
      [BF, WB],
      ['1848-03-08', '1910-05-31'],
      ['fs-bf-wb-4', 'fs-bf-wb-6'],
    ],
    ['L12', [BF, SM], ['1848-03-22', '1910-05-31'], ['fs-bf-sm-9']],
    [
      'L13',
      [WB, HS],
      ['1848-09-01', '1854-09-13'],
      ['fs-wb-hs-3', 'fs-wb-hs-4', 'fs-wb-hs-5', 'fs-wb-hs-6'],
    ],
    [
      'L13',
      [WB, HS],
      ['1856-10-01', '1859-08-30'],
      ['fs-wb-hs-3', 'fs-wb-hs-4', 'fs-wb-hs-5', 'fs-wb-hs-6'],
    ],
  ])(
    'draws the border %s of two districts with the same line ids on each day of its span',
    (_, pair, span, ids) => {
      expectSharedLine(pair, span, ids);
    }
  );
});
