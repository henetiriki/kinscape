import { describe, expect, it } from 'vitest';

import {
  configOf,
  DATA,
  expectInside,
  holds,
  over,
  shapeOn,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  districtSuite,
  itPopups,
  itSharedLines,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  BETHLEHEM,
  BLOEMFONTEIN,
  CALEDON_EAST,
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
const DISTRICT = 'District';

const PLACES_1 = {
  BETHLEHEM,
  BLOEMFONTEIN,
  EDENBURG,
  FAURESMITH,
  HARRISMITH,
  KROONSTAD,
  POTCHEFSTROOM,
};
const PLACES_2 = { SENEKAL, SMITHFIELD, VREDE, WEPENER, WINBURG };

/** Each shape of the rows of the plan of M4.6.9: the district, the first day, the precision and source of the day, a place inside the shape and one outside it. */
const ROWS = rowsFrom(
  `
BF 1848-03-08 day S BLOEMFONTEIN WINBURG
BF 1854-02-23 day S BLOEMFONTEIN FAURESMITH
BF 1884-06-01 month BO BLOEMFONTEIN WEPENER
BF 1902-05-31 day PR BLOEMFONTEIN WEPENER
BF 1902-06-20 day PR BLOEMFONTEIN EDENBURG
WB 1844-04-10 day S WINBURG POTCHEFSTROOM
WB 1847-10-27 day S WINBURG POTCHEFSTROOM
WB 1848-02-03 day S WINBURG POTCHEFSTROOM
WB 1848-03-08 day S WINBURG BLOEMFONTEIN
WB 1848-09-01 month S WINBURG HARRISMITH
WB 1854-02-23 day S WINBURG HARRISMITH
WB 1854-09-13 day S HARRISMITH BLOEMFONTEIN
WB 1856-10-01 month S WINBURG HARRISMITH
WB 1859-08-30 day S WINBURG KROONSTAD
WB 1871-05-01 month S WINBURG BETHLEHEM
WB 1902-05-31 day PR WINBURG BETHLEHEM
WB 1902-06-20 day PR WINBURG SENEKAL
SM 1848-03-22 day S SMITHFIELD BLOEMFONTEIN
SM 1854-02-23 day S SMITHFIELD BLOEMFONTEIN
SM 1884-06-01 month BO SMITHFIELD WEPENER
SM 1902-05-31 day PR SMITHFIELD WEPENER
SM 1902-06-20 day PR SMITHFIELD EDENBURG
HS 1848-09-01 month S HARRISMITH WINBURG
HS 1849-05-16 day S HARRISMITH WINBURG
HS 1854-02-23 day S HARRISMITH WINBURG
HS 1856-10-01 month S HARRISMITH WINBURG
HS 1871-05-01 month S HARRISMITH BETHLEHEM
HS 1890-01-01 year BO HARRISMITH VREDE
HS 1902-05-31 day PR HARRISMITH VREDE
HS 1902-06-20 day PR HARRISMITH VREDE
`,
  { ...PLACES_1, ...PLACES_2 },
  { BF, BO, HS, PR, S, SM, WB }
);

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

describe('the first districts of the Free State', () => {
  districtSuite({
    count: 30,
    districts: [BF, WB, SM, HS],
    moves: MOVES,
    parent: 'Orange River Colony',
    rows: ROWS,
    tables: {
      [BF]: `
name|Bloemfontein|1848-03-08|2022-04-01
name|Mangaung|2022-04-01|
parent|orange-river-sovereignty|1848-03-08|1854-02-23
parent|orange-free-state-republic|1854-02-23|1902-05-31
parent|orange-river-colony|1902-05-31|1910-05-31
parent|orange-free-state|1910-05-31|1994-04-27
parent|free-state|1994-04-27|
type|district|1848-03-08|
`,
      [HS]: `
name|Vaal River|1848-09-01|1849-05-16
name|Harrismith|1849-05-16|1854-09-13
name|Harrismith|1856-10-01|2022-04-01
parent|orange-river-sovereignty|1848-09-01|1854-02-23
parent|orange-free-state-republic|1854-02-23|1854-09-13
parent|orange-free-state-republic|1856-10-01|1902-05-31
parent|orange-river-colony|1902-05-31|1910-05-31
parent|orange-free-state|1910-05-31|1994-04-27
parent|free-state|1994-04-27|2022-04-01
type|district|1848-09-01|1849-05-16
type|district|1849-05-16|1854-09-13
type|district|1856-10-01|2022-04-01
`,
      [SM]: `
name|Caledon River|1848-03-22|1902-06-20
name|Smithfield|1902-06-20|2022-04-01
parent|orange-river-sovereignty|1848-03-22|1854-02-23
parent|orange-free-state-republic|1854-02-23|1902-05-31
parent|orange-river-colony|1902-05-31|1910-05-31
parent|orange-free-state|1910-05-31|1994-04-27
parent|free-state|1994-04-27|2022-04-01
type|district|1848-03-22|1902-06-20
type|district|1902-06-20|2022-04-01
`,
      [WB]: `
name|Winburg|1844-04-10|1846-06-01
name|Winburg|1847-10-27|2022-04-01
parent|winburg-potchefstroom|1844-04-10|1846-06-01
parent|winburg-potchefstroom|1847-10-27|1848-02-03
parent|orange-river-sovereignty|1848-02-03|1854-02-23
parent|orange-free-state-republic|1854-02-23|1902-05-31
parent|orange-river-colony|1902-05-31|1910-05-31
parent|orange-free-state|1910-05-31|1994-04-27
parent|free-state|1994-04-27|2022-04-01
type|district|1844-04-10|1846-06-01
type|district|1847-10-27|2022-04-01
`,
    },
    towns: [
      ['Bloemfontein', BLOEMFONTEIN],
      ['Winburg', WINBURG],
      ['Smithfield', SMITHFIELD],
      ['Harrismith', HARRISMITH],
    ],
  });

  itPopups([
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
      '1901-06-01',
      [
        ['Bloemfontein', DISTRICT],
        ['Orange Free State', 'Republic · contested claim'],
        ['Orange River Colony', 'Colony · contested claim'],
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
  ]);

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

  // BND-11
  it.each([
    [WB, '1871-05-01', '1870-04-11'],
    [WB, '1871-10-27', '1871-05-01'],
    [WB, '1902-05-31', '1876-12-11'],
    [BF, '1884-06-01', '1876-12-11'],
    [BF, '1902-05-31', '1884-06-01'],
    [SM, '1884-06-01', '1869-02-12'],
    [SM, '1902-05-31', '1884-06-01'],
  ])('keeps %s on %s inside its shape of %s', (polity, day, before) => {
    expectInside(shapeOn(polity, day), [shapeOn(polity, before)]);
  });

  // BND-11
  it('keeps the part of Bloemfontein on the Caledon from 1884-06-01, and keeps its lines', () => {
    for (const day of ['1884-06-01', '1902-05-31']) {
      expect(holds(BF, CALEDON_EAST, day)).toBe(true);
      expect(configOf(BF, day).parts).toEqual(configOf(BF, '1876-12-11').parts);
    }
  });

  itSharedLines([
    [
      'L11',
      [BF, WB],
      ['1848-03-08', '1884-06-01'],
      ['fs-bf-wb-4', 'fs-bf-wb-6'],
    ],
    ['L12', [BF, SM], ['1848-03-22', '1902-06-20'], ['fs-bf-sm-9']],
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
  ]);
});
