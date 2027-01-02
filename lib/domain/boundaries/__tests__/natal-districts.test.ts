import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  areaOn,
  areaOutside,
  configShapesOf,
  expectInside,
  expectStep,
  heldShapeOn,
  holds,
  itHoldsSameLand,
  lowKnownShapes,
  over,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  districtSuite,
  itNotesSay,
  itPopups,
  itSharedLines,
  itStartsWithItsKind,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  BERGVILLE,
  DURBAN,
  ESTCOURT,
  GREYTOWN,
  HOWICK,
  MOOI_TUGELA,
  MSINGA,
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
const NA = 'natal-almanac-1897';
const DISTRICT = 'District';
const COLONY = 'Colony';

const PLACES_1 = {
  BERGVILLE,
  DURBAN,
  ESTCOURT,
  GREYTOWN,
  MOOI_TUGELA,
  MSINGA,
  PIETERMARITZBURG,
  RICHMOND_NATAL,
  STANGER,
  UMZINTO,
  WEENEN,
};

/** Each shape of the rows of the plan of M4.6.9: the district, the first day, the precision and source of the day, a place inside the shape and one outside it. */
const ROWS = rowsFrom(
  `
PM 1839-03-01 month S PIETERMARITZBURG DURBAN
PM 1843-05-12 day BI PIETERMARITZBURG DURBAN
PM 1854-06-24 day S PIETERMARITZBURG GREYTOWN
PM 1855-02-01 day NB PIETERMARITZBURG RICHMOND_NATAL
PM 1874-05-23 day NB PIETERMARITZBURG RICHMOND_NATAL
DU 1839-03-01 month S DURBAN PIETERMARITZBURG
DU 1843-05-12 day BI DURBAN PIETERMARITZBURG
DU 1853-04-29 day NB DURBAN STANGER
DU 1860-08-07 day NB DURBAN UMZINTO
DU 1874-05-23 day NB DURBAN UMZINTO
WE 1840-01-01 year S WEENEN PIETERMARITZBURG
WE 1843-05-12 day BI WEENEN PIETERMARITZBURG
WE 1854-06-24 day S WEENEN MOOI_TUGELA
WE 1874-06-22 day NB WEENEN MSINGA
WE 1877-01-23 day NB WEENEN BERGVILLE
WE 1897-01-01 year NA WEENEN ESTCOURT
`,
  { ...PLACES_1 },
  { BI, DU, NA, NB, PM, S, WE }
);

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [PM, '1844-11-23'],
  [DU, '1844-11-23'],
];

describe('the first districts of Natal', () => {
  itStartsWithItsKind(
    ROWS,
    `
PM 1839-03-01 inferred
PM 1854-06-24 record
DU 1839-03-01 inferred
WE 1840-01-01 inferred
WE 1854-06-24 record
WE 1897-01-01 record
`,
    { DU, PM, WE }
  );

  districtSuite({
    count: 16,
    districts: [PM, DU, WE],
    moves: MOVES,
    parent: 'Colony of Natal',
    rows: ROWS,
    tables: {
      [DU]: `
name|Port Natal|1839-03-01|1856-07-15
name|Durban|1856-07-15|2022-04-01
name|eThekwini|2022-04-01|
parent|natalia|1839-03-01|1843-05-12
parent|colony-of-natal|1843-05-12|1910-05-31
parent|natal|1910-05-31|1994-04-27
parent|kwazulu-natal|1994-04-27|
type|district|1839-03-01|
`,
      [PM]: `
name|Pietermaritzburg|1839-03-01|2022-04-01
name|uMgungundlovu|2022-04-01|
parent|natalia|1839-03-01|1843-05-12
parent|colony-of-natal|1843-05-12|1910-05-31
parent|natal|1910-05-31|1994-04-27
parent|kwazulu-natal|1994-04-27|
type|district|1839-03-01|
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
  it('gives a residence at Durban from 1845 to 1860 Port Natal to 1856-07-14, then Durban', () => {
    expect(
      over([DURBAN.latitude, DURBAN.longitude], '1845-01-01', '1860-01-01').map(
        ({ from, rows, to }) => [from, to, rows[0][0]]
      )
    ).toEqual([
      ['1845-01-01', '1856-07-15', 'Port Natal'],
      ['1856-07-15', '1860-01-01', 'Durban'],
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
    ['L10', [PM, DU], ['1839-03-01', '1874-05-23'], ['natal-pm-du-3']],
  ]);

  // BND-01
  it.each<[string, Point, string, string, boolean]>([
    ['Pietermaritzburg', PIETERMARITZBURG, PM, '1839-03-01', false],
    ['Durban', DURBAN, DU, '1839-03-01', false],
    ['Greytown', GREYTOWN, PM, '1854-06-24', true],
    [
      'the place between the Mooi and the Tugela',
      MOOI_TUGELA,
      WE,
      '1854-06-24',
      true,
    ],
    ['Stanger', STANGER, DU, '1853-04-29', true],
    ['Umzinto', UMZINTO, DU, '1860-08-07', true],
    ['Msinga', MSINGA, WE, '1874-06-22', true],
    ['Bergville', BERGVILLE, WE, '1877-01-23', true],
    ['Estcourt', ESTCOURT, WE, '1897-01-01', true],
  ])('holds %s on one side of %s only', (_, place, polity, day, heldBefore) => {
    expectStep(polity, place, day, heldBefore);
  });

  // BND-01
  it('gives Estcourt to Weenen from 1877-01-23 to 1896-12-31, and the town of Weenen from 1897-01-01 to 1910-05-30', () => {
    expect(holds(WE, ESTCOURT, '1877-01-23')).toBe(true);
    expect(holds(WE, ESTCOURT, '1896-12-31')).toBe(true);
    expect(holds(WE, WEENEN, '1897-01-01')).toBe(true);
    expect(holds(WE, WEENEN, '1910-05-30')).toBe(true);
  });

  // BND-11
  it('gives Weenen 5,100 to 6,600 km² on 1877-01-23', () => {
    expect(areaOn(WE, '1877-01-23')).toBeGreaterThan(5100);
    expect(areaOn(WE, '1877-01-23')).toBeLessThan(6600);
  });

  // BND-01
  it('has no shape that starts on 1850-01-01 or 1856-07-15, and no unknown kind', () => {
    const days = configShapesOf([PM, DU, WE]).map(({ from }) => from);

    expect(days).not.toContain('1850-01-01');
    expect(days).not.toContain('1856-07-15');
    expect(lowKnownShapes([PM, DU, WE])).toHaveLength(18);
  });

  itHoldsSameLand([PM, DU, WE]);

  // BND-11
  it('gives Weenen on 1897-01-01 the land of 1910-05-31, carried back', () => {
    expect(
      areaOutside(heldShapeOn(WE, '1910-05-31'), [
        heldShapeOn(WE, '1897-01-01'),
      ])
    ).toBeLessThan(1);
    expectInside(heldShapeOn(WE, '1897-01-01'), [
      heldShapeOn(WE, '1910-05-31'),
    ]);
  });

  itNotesSay([
    [PM, '1854-06-24', [/No text names the loser/, /1,421 square miles/]],
    [WE, '1854-06-24', [/No text names the loser/, /1,421 square miles/]],
    [PM, '1843-05-12', [/1850/]],
    [DU, '1843-05-12', [/1850/]],
    [WE, '1843-05-12', [/1850/]],
    [DU, '1853-04-29', [/Charter of 1856-07-15/, /County of Durban/]],
    [WE, '1897-01-01', [/later source/]],
  ]);

  // BND-01
  it('gives each page of Bird in the volume of its scan: vol. 1 is annalsnatalto01, vol. 2 is annalsnatalto00', () => {
    const pages = configShapesOf([PM, DU, WE])
      .flatMap(({ note }) =>
        [
          ...note.matchAll(/Bird, vol\. (\d), pp?\. (\d+)(?: and (\d+))?/g),
        ].flatMap(([, volume, ...numbers]) =>
          numbers.filter(Boolean).map(page => `vol. ${volume}, p. ${page}`)
        )
      )
      .toSorted();

    expect([...new Set(pages)]).toEqual([
      'vol. 1, p. 307',
      'vol. 1, p. 387',
      'vol. 1, p. 622',
      'vol. 2, p. 353',
      'vol. 2, p. 383',
    ]);
  });
});
