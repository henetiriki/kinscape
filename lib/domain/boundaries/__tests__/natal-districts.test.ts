import { describe, expect, it } from 'vitest';

import {
  expectInside,
  heldShapeOn,
  holds,
  over,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  districtSuite,
  itPopups,
  itSharedLines,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  BERGVILLE,
  DURBAN,
  HOWICK,
  PIETERMARITZBURG,
  PINETOWN,
  RICHMOND_NATAL,
  STANGER,
  UMLAZI,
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
const DISTRICT = 'District';
const COLONY = 'Colony';

const PLACES_1 = {
  BERGVILLE,
  DURBAN,
  PIETERMARITZBURG,
  RICHMOND_NATAL,
  STANGER,
  UMZINTO,
  WEENEN,
};

/** Each shape of the rows of the plan of M4.6.9: the district, the first day, the precision and source of the day, a place inside the shape and one outside it. */
const ROWS = rowsFrom(
  `
PM 1840-01-01 year S PIETERMARITZBURG DURBAN
PM 1843-05-12 day BI PIETERMARITZBURG DURBAN
PM 1850-01-01 year S PIETERMARITZBURG WEENEN
PM 1855-02-01 day NB PIETERMARITZBURG RICHMOND_NATAL
PM 1874-05-23 day NB PIETERMARITZBURG RICHMOND_NATAL
DU 1840-01-01 year S DURBAN PIETERMARITZBURG
DU 1843-05-12 day BI DURBAN PIETERMARITZBURG
DU 1850-01-01 year S DURBAN PIETERMARITZBURG
DU 1853-01-01 year NB DURBAN STANGER
DU 1860-01-01 year NB DURBAN UMZINTO
DU 1874-05-23 day NB DURBAN UMZINTO
WE 1840-01-01 year S WEENEN PIETERMARITZBURG
WE 1843-05-12 day BI WEENEN PIETERMARITZBURG
WE 1850-01-01 year S WEENEN PIETERMARITZBURG
WE 1877-01-23 day NB WEENEN BERGVILLE
`,
  { ...PLACES_1 },
  { BI, DU, NB, PM, S, WE }
);

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [PM, '1844-11-23'],
  [DU, '1844-11-23'],
];

describe('the first districts of Natal', () => {
  districtSuite({
    count: 15,
    districts: [PM, DU, WE],
    moves: MOVES,
    parent: 'Colony of Natal',
    rows: ROWS,
    tables: {
      [DU]: `
name|Port Natal|1840-01-01|1850-01-01
name|Durban|1850-01-01|2022-04-01
name|eThekwini|2022-04-01|
parent|natalia|1840-01-01|1843-05-12
parent|colony-of-natal|1843-05-12|1910-05-31
parent|natal|1910-05-31|1994-04-27
parent|kwazulu-natal|1994-04-27|
type|district|1840-01-01|
`,
      [PM]: `
name|Pietermaritzburg|1840-01-01|2022-04-01
name|uMgungundlovu|2022-04-01|
parent|natalia|1840-01-01|1843-05-12
parent|colony-of-natal|1843-05-12|1910-05-31
parent|natal|1910-05-31|1994-04-27
parent|kwazulu-natal|1994-04-27|
type|district|1840-01-01|
`,
      [WE]: `
name|Weenen|1840-01-01|2022-04-01
parent|natalia|1840-01-01|1843-05-12
parent|colony-of-natal|1843-05-12|1910-05-31
parent|natal|1910-05-31|1994-04-27
parent|kwazulu-natal|1994-04-27|2022-04-01
type|district|1840-01-01|2022-04-01
`,
    },
    towns: [
      ['Pietermaritzburg', PIETERMARITZBURG],
      ['Durban', DURBAN],
      ['Weenen', WEENEN],
    ],
  });

  itPopups([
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
        ['Republic of Natalia', 'Republic · contested claim'],
        ['Natal', 'Colony · contested claim'],
      ],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1843-08-08',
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
  ]);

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
    const shapes = shapesOf(WE).filter(
      ({ validFrom }) => validFrom < toDay('1910-05-31')
    );

    expect(fromDay(shapes[0].validFrom)).toBe('1840-01-01');
    expect(shapes.slice(1).map(({ validFrom }) => validFrom)).toEqual(
      shapes.slice(0, -1).map(({ validTo }) => validTo)
    );
    expect(shapes.at(-1)!.validTo).toBe(toDay('1910-05-31'));
  });

  // BND-11
  it('holds Howick, Pinetown and Umlazi on 1874-05-22 and leaves them to the divisions on 1874-05-23', () => {
    for (const [polity, place] of [
      [PM, HOWICK],
      [DU, PINETOWN],
      [DU, UMLAZI],
    ] as const) {
      expect(holds(polity, place, '1874-05-22')).toBe(true);
      expect(holds(polity, place, '1874-05-23')).toBe(false);
    }
  });

  // BND-11
  it.each([PM, DU])(
    'gives %s on 1874-05-23 the land that it holds on 1910-05-30 and on 1910-05-31',
    polity => {
      const before = heldShapeOn(polity, '1874-05-23');

      for (const day of ['1910-05-30', '1910-05-31']) {
        expectInside(before, [heldShapeOn(polity, day)]);
        expectInside(heldShapeOn(polity, day), [before]);
      }
    }
  );

  itSharedLines([
    [
      'L9',
      [PM, WE],
      ['1840-01-01', '1874-05-23'],
      ['natal-pm-we-2', 'natal-pm-we-3'],
    ],
    ['L10', [PM, DU], ['1840-01-01', '1874-05-23'], ['natal-pm-du-3']],
  ]);
});
