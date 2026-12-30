import { describe, expect, it } from 'vitest';

import type { Point, Row } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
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
  BERGVILLE,
  DURBAN,
  PIETERMARITZBURG,
  RICHMOND_NATAL,
  STANGER,
  UMZINTO,
  WEENEN,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const PM = 'pietermaritzburg-district';
const DU = 'durban-district';
const WE = 'weenen-district';

const BI = 'bird-annals-of-natal';
const NB = 'natal-blue-books';
const S = 'theal-history-1795';

/** Each shape of the rows of the plan of M4.6.9: the first day, the precision and source of the date, a place inside the shape and one outside it. */
const ROWS: Row[] = [
  [PM, '1840-01-01', 'year', S, PIETERMARITZBURG, DURBAN],
  [PM, '1843-05-12', 'day', BI, PIETERMARITZBURG, DURBAN],
  [PM, '1850-01-01', 'year', S, PIETERMARITZBURG, WEENEN],
  [PM, '1855-02-01', 'day', NB, PIETERMARITZBURG, RICHMOND_NATAL],
  [PM, '1874-05-23', 'day', NB, PIETERMARITZBURG, RICHMOND_NATAL],
  [DU, '1840-01-01', 'year', S, DURBAN, PIETERMARITZBURG],
  [DU, '1843-05-12', 'day', BI, DURBAN, PIETERMARITZBURG],
  [DU, '1850-01-01', 'year', S, DURBAN, PIETERMARITZBURG],
  [DU, '1853-01-01', 'year', NB, DURBAN, STANGER],
  [DU, '1860-01-01', 'year', NB, DURBAN, UMZINTO],
  [DU, '1874-05-23', 'day', NB, DURBAN, UMZINTO],
  [WE, '1840-01-01', 'year', S, WEENEN, PIETERMARITZBURG],
  [WE, '1843-05-12', 'day', BI, WEENEN, PIETERMARITZBURG],
  [WE, '1850-01-01', 'year', S, WEENEN, PIETERMARITZBURG],
  [WE, '1877-01-23', 'day', NB, WEENEN, BERGVILLE],
];

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [PM, '1844-11-23'],
  [DU, '1844-11-23'],
];

const DISTRICT = 'District';
const COLONY = 'Colony';

describe('the first districts of Natal', () => {
  // BND-01
  it.each(ROWS)(
    'starts %s on %s with a place inside it and one outside it',
    (...[polity, from, , , inside, outside]) => {
      expectShapeStart(shapesOf(polity), [from, polity, inside, outside]);
    }
  );

  // BND-01
  it('has the 15 shapes of the rows and the shapes of the moves of the parents, and no other', () => {
    expect(ROWS).toHaveLength(15);
    expectShapeDays([PM, DU, WE], ROWS, MOVES);
  });

  // BND-01
  it('gives each shape low confidence, its source and precision, and a note with a page', () => {
    expect(ROWS).toHaveLength(15);
    expectRowsDocumented(ROWS);
  });

  // BND-01
  it.each<
    [string, { names: unknown[][]; parents: unknown[][]; types: unknown[][] }]
  >([
    [
      PM,
      {
        names: [['Pietermaritzburg', '1840-01-01', '1910-05-31']],
        parents: [
          ['natalia', '1840-01-01', '1843-05-12'],
          ['colony-of-natal', '1843-05-12', '1910-05-31'],
        ],
        types: [['district', '1840-01-01', '1910-05-31']],
      },
    ],
    [
      DU,
      {
        names: [
          ['Port Natal', '1840-01-01', '1850-01-01'],
          ['Durban', '1850-01-01', '1910-05-31'],
        ],
        parents: [
          ['natalia', '1840-01-01', '1843-05-12'],
          ['colony-of-natal', '1843-05-12', '1910-05-31'],
        ],
        types: [
          ['district', '1840-01-01', '1850-01-01'],
          ['district', '1850-01-01', '1910-05-31'],
        ],
      },
    ],
    [
      WE,
      {
        names: [['Weenen', '1840-01-01', '1910-05-31']],
        parents: [
          ['natalia', '1840-01-01', '1843-05-12'],
          ['colony-of-natal', '1843-05-12', '1910-05-31'],
        ],
        types: [['district', '1840-01-01', '1910-05-31']],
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
    [PM, PIETERMARITZBURG, 'Pietermaritzburg'],
    [DU, DURBAN, 'Durban'],
    [WE, WEENEN, 'Weenen'],
  ])(
    'names %s and the colony at its town on 1910-05-30',
    (polity, place, name) => {
      expect(polity).toMatch(/-district$/);
      expect(popupRowsAt(place, '1910-05-30')).toEqual([
        [name, DISTRICT],
        ['Colony of Natal', 'Colony'],
      ]);
    }
  );

  // BND-01, BND-03
  it.each<[string, Point, string, string[][]]>([
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1843-05-11',
      [
        ['Pietermaritzburg', DISTRICT],
        ['Republic of Natalia', 'Republic'],
      ],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1843-05-12',
      [
        ['Pietermaritzburg', DISTRICT],
        ['Natal', COLONY],
      ],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1845-01-01',
      [
        ['Pietermaritzburg', DISTRICT],
        ['Natal', COLONY],
        ['Cape Colony (British)', COLONY],
      ],
    ],
    [
      'Weenen',
      WEENEN,
      '1852-01-01',
      [
        ['Weenen', DISTRICT],
        ['Natal', COLONY],
        ['Cape Colony (British)', COLONY],
      ],
    ],
  ])('gives the popup of %s on %s', (_place, place, date, rows) => {
    expect(popupRowsAt(place, date)).toEqual(rows);
  });

  // BND-02
  it('gives a residence at Durban from 1845 to 1855 Port Natal, then Durban', () => {
    expect(
      over([DURBAN.latitude, DURBAN.longitude], '1845-01-01', '1855-01-01')
    ).toEqual([
      {
        from: '1845-01-01',
        parents: [['Cape Colony (British)', 'colony']],
        rows: [
          ['Port Natal', 'district'],
          ['Natal', 'colony'],
        ],
        to: '1850-01-01',
      },
      {
        from: '1850-01-01',
        parents: [['Cape Colony (British)', 'colony']],
        rows: [
          ['Durban', 'district'],
          ['Natal', 'colony'],
        ],
        to: '1855-01-01',
      },
    ]);
  });

  // BND-01
  it('gives Weenen a shape on each day from 1840-01-01 to 1910-05-30', () => {
    const shapes = shapesOf(WE);

    expect(fromDay(shapes[0].validFrom)).toBe('1840-01-01');
    expect(shapes.slice(1).map(({ validFrom }) => validFrom)).toEqual(
      shapes.slice(0, -1).map(({ validTo }) => validTo)
    );
    expect(shapes.at(-1)!.validTo).toBe(toDay('1910-05-31'));
  });

  // BND-02
  it.each<[string, [string, string], [string, string], string[]]>([
    [
      'L9',
      [PM, WE],
      ['1840-01-01', '1877-01-23'],
      ['natal-pm-we-2', 'natal-pm-we-3'],
    ],
    ['L10', [PM, DU], ['1840-01-01', '1874-05-23'], ['natal-pm-du-3']],
  ])(
    'draws the border %s of two districts with the same line ids on each day of its span',
    (_, pair, span, ids) => {
      expectSharedLine(pair, span, ids);
    }
  );
});
