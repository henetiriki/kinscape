import { describe, expect, it } from 'vitest';

import type { Point, Row } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  expectRowsDocumented,
  expectShapeDays,
  expectShapeStart,
  expectSharedLine,
  popupRowsAt,
  shapesOf,
  tablesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  HEIDELBERG,
  LOUIS_TRICHARDT,
  LYDENBURG,
  MIDDELBURG,
  MODIMOLLE,
  POTCHEFSTROOM,
  PRETORIA,
  RUSTENBURG,
  UTRECHT,
  WINBURG,
  ZEERUST,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';

const PO = 'potchefstroom-district';
const LY = 'lydenburg-district';
const ZB = 'zoutpansberg-district';
const RU = 'rustenburg-district';
const WB = 'winburg-district';
const HS = 'harrismith-district';

const H = 'hertslet-africa';
const S = 'theal-history-1795';

/** Each shape of the rows of the plan of M4.6.9: the first day, the precision and source of the date, a place inside the shape and one outside it. */
const ROWS: Row[] = [
  [PO, '1844-04-10', 'day', S, POTCHEFSTROOM, WINBURG],
  [PO, '1851-01-01', 'month', S, POTCHEFSTROOM, RUSTENBURG],
  [PO, '1852-01-17', 'day', S, POTCHEFSTROOM, RUSTENBURG],
  [PO, '1866-03-01', 'month', S, POTCHEFSTROOM, HEIDELBERG],
  [PO, '1877-04-12', 'day', S, POTCHEFSTROOM, HEIDELBERG],
  [PO, '1881-08-08', 'day', S, POTCHEFSTROOM, HEIDELBERG],
  [PO, '1902-05-31', 'day', S, POTCHEFSTROOM, HEIDELBERG],
  [LY, '1851-01-01', 'month', S, LYDENBURG, POTCHEFSTROOM],
  [LY, '1852-01-17', 'day', S, LYDENBURG, POTCHEFSTROOM],
  [LY, '1855-11-01', 'month', S, LYDENBURG, PRETORIA],
  [LY, '1860-04-04', 'day', S, LYDENBURG, UTRECHT],
  [LY, '1872-02-24', 'day', S, LYDENBURG, MIDDELBURG],
  [LY, '1877-04-12', 'day', S, LYDENBURG, MIDDELBURG],
  [LY, '1881-08-08', 'day', H, LYDENBURG, MIDDELBURG],
  [LY, '1902-05-31', 'day', H, LYDENBURG, MIDDELBURG],
  [ZB, '1851-01-01', 'month', S, LOUIS_TRICHARDT, RUSTENBURG],
  [ZB, '1852-01-17', 'day', S, LOUIS_TRICHARDT, RUSTENBURG],
  [ZB, '1858-01-15', 'day', S, LOUIS_TRICHARDT, LYDENBURG],
  [ZB, '1866-03-01', 'month', S, LOUIS_TRICHARDT, MODIMOLLE],
  [ZB, '1877-04-12', 'day', S, LOUIS_TRICHARDT, MODIMOLLE],
  [ZB, '1881-08-08', 'day', H, LOUIS_TRICHARDT, MODIMOLLE],
  [ZB, '1902-05-31', 'day', H, LOUIS_TRICHARDT, MODIMOLLE],
  [RU, '1851-01-01', 'month', S, RUSTENBURG, POTCHEFSTROOM],
  [RU, '1852-01-17', 'day', S, RUSTENBURG, POTCHEFSTROOM],
  [RU, '1855-11-01', 'month', S, RUSTENBURG, PRETORIA],
  [RU, '1866-03-01', 'month', S, RUSTENBURG, MODIMOLLE],
  [RU, '1872-02-24', 'day', S, RUSTENBURG, ZEERUST],
  [RU, '1877-04-12', 'day', S, RUSTENBURG, ZEERUST],
  [RU, '1881-08-08', 'day', S, RUSTENBURG, ZEERUST],
  [RU, '1902-05-31', 'day', S, RUSTENBURG, ZEERUST],
];

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [PO, '1845-01-01'],
  [PO, '1848-02-03'],
  [ZB, '1856-12-17'],
];

const DISTRICT = 'District';

describe('the first districts of the Transvaal', () => {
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
    expectShapeDays([PO, LY, ZB, RU], ROWS, MOVES);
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
      PO,
      {
        names: [['Potchefstroom', '1844-04-10', '1910-05-31']],
        parents: [
          ['winburg-potchefstroom', '1844-04-10', '1852-01-17'],
          ['south-african-republic', '1852-01-17', '1877-04-12'],
          ['british-transvaal', '1877-04-12', '1881-08-08'],
          ['south-african-republic', '1881-08-08', '1902-05-31'],
          ['transvaal-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [['district', '1844-04-10', '1910-05-31']],
      },
    ],
    [
      LY,
      {
        names: [
          ['Lydenburg', '1851-01-01', '1856-12-17'],
          ['Lydenburg', '1860-04-04', '1910-05-31'],
        ],
        parents: [
          ['winburg-potchefstroom', '1851-01-01', '1852-01-17'],
          ['south-african-republic', '1852-01-17', '1856-12-17'],
          ['south-african-republic', '1860-04-04', '1877-04-12'],
          ['british-transvaal', '1877-04-12', '1881-08-08'],
          ['south-african-republic', '1881-08-08', '1902-05-31'],
          ['transvaal-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [
          ['district', '1851-01-01', '1856-12-17'],
          ['district', '1860-04-04', '1910-05-31'],
        ],
      },
    ],
    [
      ZB,
      {
        names: [
          ['Zoutpansberg', '1851-01-01', '1857-01-29'],
          ['Zoutpansberg', '1858-01-15', '1910-05-31'],
        ],
        parents: [
          ['winburg-potchefstroom', '1851-01-01', '1852-01-17'],
          ['south-african-republic', '1852-01-17', '1857-01-29'],
          ['south-african-republic', '1858-01-15', '1877-04-12'],
          ['british-transvaal', '1877-04-12', '1881-08-08'],
          ['south-african-republic', '1881-08-08', '1902-05-31'],
          ['transvaal-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [
          ['district', '1851-01-01', '1857-01-29'],
          ['district', '1858-01-15', '1910-05-31'],
        ],
      },
    ],
    [
      RU,
      {
        names: [['Rustenburg', '1851-01-01', '1910-05-31']],
        parents: [
          ['winburg-potchefstroom', '1851-01-01', '1852-01-17'],
          ['south-african-republic', '1852-01-17', '1877-04-12'],
          ['british-transvaal', '1877-04-12', '1881-08-08'],
          ['south-african-republic', '1881-08-08', '1902-05-31'],
          ['transvaal-colony', '1902-05-31', '1910-05-31'],
        ],
        types: [['district', '1851-01-01', '1910-05-31']],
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
    [PO, POTCHEFSTROOM, 'Potchefstroom'],
    [LY, LYDENBURG, 'Lydenburg'],
    [ZB, LOUIS_TRICHARDT, 'Zoutpansberg'],
    [RU, RUSTENBURG, 'Rustenburg'],
  ])(
    'names %s and the colony at its town on 1910-05-30',
    (polity, place, name) => {
      expect(polity).toMatch(/-district$/);
      expect(popupRowsAt(place, '1910-05-30')).toEqual([
        [name, DISTRICT],
        ['Transvaal Colony', 'Colony'],
      ]);
    }
  );

  // BND-01, BND-03
  it.each<[string, Point, string, string[][]]>([
    [
      'Potchefstroom',
      POTCHEFSTROOM,
      '1844-04-09',
      [['Potchefstroom', 'Republic']],
    ],
    [
      'Potchefstroom',
      POTCHEFSTROOM,
      '1844-04-10',
      [
        ['Potchefstroom', DISTRICT],
        ['Winburg-Potchefstroom', 'Republic'],
      ],
    ],
    [
      'Lydenburg',
      LYDENBURG,
      '1857-01-01',
      [['Lydenburg Republic', 'Republic']],
    ],
    [
      'Lydenburg',
      LYDENBURG,
      '1860-04-05',
      [
        ['Lydenburg', DISTRICT],
        ['South African Republic', 'Republic'],
      ],
    ],
    [
      'Zoutpansberg',
      LOUIS_TRICHARDT,
      '1857-06-01',
      [['Zoutpansberg', 'Republic']],
    ],
    [
      'Zoutpansberg',
      LOUIS_TRICHARDT,
      '1858-01-15',
      [
        ['Zoutpansberg', DISTRICT],
        ['South African Republic', 'Republic'],
      ],
    ],
    [
      'Middelburg',
      MIDDELBURG,
      '1872-02-23',
      [
        ['Lydenburg', DISTRICT],
        ['South African Republic', 'Republic'],
      ],
    ],
    [
      'Middelburg',
      MIDDELBURG,
      '1872-02-24',
      [['South African Republic', 'Republic']],
    ],
    [
      'Rustenburg',
      RUSTENBURG,
      '1880-01-01',
      [
        ['Rustenburg', DISTRICT],
        ['British Transvaal', 'Colony'],
      ],
    ],
    [
      'Rustenburg',
      RUSTENBURG,
      '1901-01-01',
      [
        ['Rustenburg', DISTRICT],
        ['South African Republic', 'Republic · contested claim'],
        ['Transvaal Colony', 'Colony · contested claim'],
      ],
    ],
  ])('gives the popup of %s on %s', (_place, place, date, rows) => {
    expect(popupRowsAt(place, date)).toEqual(rows);
  });

  // BND-02
  it.each<[string, [string, string], [string, string], string[]]>([
    ['L14', [WB, PO], ['1844-04-10', '1859-08-30'], ['vaal-lower-4']],
    ['L15', [PO, RU], ['1851-01-01', '1910-05-31'], ['tv-po-ru-4']],
    ['L16', [RU, ZB], ['1851-01-01', '1866-03-01'], ['tv-zb-south-2']],
    [
      'L17',
      [LY, ZB],
      ['1851-01-01', '1856-12-17'],
      ['tv-zb-south-8', 'tv-zb-south-9', 'tv-zb-south-10', 'tv-zb-south-11'],
    ],
    [
      'L17',
      [LY, ZB],
      ['1881-08-08', '1910-05-31'],
      [
        'tv-zb-south-8',
        'tv-zb-south-9',
        'tv-zb-south-10',
        'tv-zb-south-11',
        'tv-zb-south-12',
        'tv-zb-south-13',
      ],
    ],
    [
      'L18',
      [HS, PO],
      ['1848-09-01', '1859-08-30'],
      ['vaal-middle-2', 'vaal-lower-2', 'vaal-lower-3'],
    ],
  ])(
    'draws the border %s of two districts with the same line ids on each day of its span',
    (_, pair, span, ids) => {
      expectSharedLine(pair, span, ids);
    }
  );
});
