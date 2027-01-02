import { describe, expect, it } from 'vitest';

import {
  configOf,
  expectInside,
  heldShapeOn,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  cellsOf,
  districtSuite,
  itPopups,
  itSharedLines,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  BARBERTON,
  HEIDELBERG,
  KRUGERSDORP,
  LOUIS_TRICHARDT,
  LYDENBURG,
  MIDDELBURG,
  MODIMOLLE,
  NELSPRUIT,
  PHALABORWA,
  POTCHEFSTROOM,
  PRETORIA,
  RUSTENBURG,
  SCHWEIZER_RENEKE,
  UTRECHT,
  WINBURG,
  WOLMARANSSTAD,
  ZEERUST,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';

const PO = 'potchefstroom-district';
const LY = 'lydenburg-district';
const ZB = 'zoutpansberg-district';
const RU = 'rustenburg-district';
const WB = 'winburg-district';
const HS = 'harrismith-district';
const SAR = 'south-african-republic';
const LYDENBURG_REPUBLIC = 'lydenburg';

const AL = 'natal-almanac-1897';
const EY = 'eybers-select-documents';
const H = 'hertslet-africa';
const S = 'theal-history-1795';
const SP = 'transvaal-proclamations-1900-1902';
const T73 = 'theal-history-1873';
const DISTRICT = 'District';

const PLACES_1 = {
  BARBERTON,
  HEIDELBERG,
  KRUGERSDORP,
  LOUIS_TRICHARDT,
  LYDENBURG,
  MIDDELBURG,
  MODIMOLLE,
  NELSPRUIT,
  PHALABORWA,
  POTCHEFSTROOM,
};
const PLACES_2 = {
  PRETORIA,
  RUSTENBURG,
  SCHWEIZER_RENEKE,
  UTRECHT,
  WINBURG,
  WOLMARANSSTAD,
  ZEERUST,
};

/** Each shape of the rows of the plan of M4.6.9: the district, the first day, the precision and source of the day, a place inside the shape and one outside it. */
const ROWS = rowsFrom(
  `
PO 1844-04-10 day S POTCHEFSTROOM WINBURG
PO 1852-01-17 day S POTCHEFSTROOM WINBURG
PO 1852-11-20 day S POTCHEFSTROOM RUSTENBURG
PO 1853-08-08 day S POTCHEFSTROOM LOUIS_TRICHARDT
PO 1856-12-17 day S POTCHEFSTROOM LYDENBURG
PO 1866-03-01 month S POTCHEFSTROOM HEIDELBERG
PO 1869-11-12 day S POTCHEFSTROOM SCHWEIZER_RENEKE
PO 1877-04-12 day T73 POTCHEFSTROOM HEIDELBERG
PO 1881-08-08 day EY WOLMARANSSTAD SCHWEIZER_RENEKE
PO 1897-01-01 year AL POTCHEFSTROOM WOLMARANSSTAD
PO 1900-09-01 day EY POTCHEFSTROOM HEIDELBERG
LY 1853-08-08 day S LYDENBURG POTCHEFSTROOM
LY 1855-11-01 month S LYDENBURG PRETORIA
LY 1860-04-04 day S NELSPRUIT UTRECHT
LY 1872-02-24 day S LYDENBURG MIDDELBURG
LY 1877-04-12 day T73 LYDENBURG MIDDELBURG
LY 1881-08-08 day H LYDENBURG MIDDELBURG
LY 1900-09-01 day EY LYDENBURG MIDDELBURG
LY 1902-04-10 day SP LYDENBURG BARBERTON
ZB 1853-08-08 day S LOUIS_TRICHARDT RUSTENBURG
ZB 1858-01-01 month S LOUIS_TRICHARDT LYDENBURG
ZB 1866-03-01 month S LOUIS_TRICHARDT MODIMOLLE
ZB 1871-07-10 day S PHALABORWA MODIMOLLE
ZB 1877-04-12 day T73 LOUIS_TRICHARDT MODIMOLLE
ZB 1881-08-08 day H LOUIS_TRICHARDT MODIMOLLE
ZB 1900-09-01 day EY LOUIS_TRICHARDT MODIMOLLE
RU 1852-11-20 day S RUSTENBURG POTCHEFSTROOM
RU 1855-11-01 month S RUSTENBURG PRETORIA
RU 1866-03-01 month S RUSTENBURG MODIMOLLE
RU 1872-02-24 day S RUSTENBURG ZEERUST
RU 1877-04-12 day T73 RUSTENBURG ZEERUST
RU 1881-08-08 day EY RUSTENBURG ZEERUST
RU 1897-01-01 year AL RUSTENBURG KRUGERSDORP
RU 1900-09-01 day EY RUSTENBURG KRUGERSDORP
`,
  { ...PLACES_1, ...PLACES_2 },
  { AL, EY, H, LY, PO, RU, S, SP, T73, ZB }
);

/** The shapes that a district gets on a day when its parent moves a border: the district loses the land that the new border leaves out. */
const MOVES: [string, string][] = [
  [PO, '1845-01-01'],
  [PO, '1848-02-03'],
  [ZB, '1856-12-17'],
  [PO, '1871-10-17'],
  [RU, '1871-10-17'],
];

const DISTRICT_OF: Record<string, string> = { LY, PO, RU, ZB };

describe('the first districts of the Transvaal', () => {
  districtSuite({
    count: 34,
    districts: [PO, LY, ZB, RU],
    moves: MOVES,
    parent: 'Transvaal Colony',
    rows: ROWS,
    tables: {
      [LY]: `
name|Lydenburg|1853-08-08|1856-12-17
name|Lydenburg|1860-04-04|2016-01-25
name|Thaba Chweu|2016-01-25|2025-02-03
parent|south-african-republic|1853-08-08|1856-12-17
parent|south-african-republic|1860-04-04|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1900-09-01
parent|transvaal-colony|1900-09-01|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|mpumalanga|1994-04-27|2025-02-03
type|district|1853-08-08|1856-12-17
type|district|1860-04-04|2025-02-03
`,
      [PO]: `
name|Potchefstroom|1844-04-10|2014-08-01
name|Tlokwe|2014-08-01|2025-02-03
parent|winburg-potchefstroom|1844-04-10|1852-01-17
parent|south-african-republic|1852-01-17|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1900-09-01
parent|transvaal-colony|1900-09-01|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|north-west|1994-04-27|2025-02-03
type|district|1844-04-10|2025-02-03
`,
      [RU]: `
name|Rustenburg|1852-11-20|2025-02-03
name|Bojanala Platinum|2025-02-03|
parent|south-african-republic|1852-11-20|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1900-09-01
parent|transvaal-colony|1900-09-01|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|north-west|1994-04-27|
type|district|1852-11-20|
`,
      [ZB]: `
name|Zoutpansberg|1853-08-08|1857-01-29
name|Zoutpansberg|1858-01-01|1953-04-01
name|Soutpansberg|1953-04-01|2016-01-25
name|Makhado|2016-01-25|2025-02-03
parent|south-african-republic|1853-08-08|1857-01-29
parent|south-african-republic|1858-01-01|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1900-09-01
parent|transvaal-colony|1900-09-01|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|limpopo|1994-04-27|2025-02-03
type|district|1853-08-08|1857-01-29
type|district|1858-01-01|2025-02-03
`,
    },
    towns: [
      ['Potchefstroom', POTCHEFSTROOM],
      ['Lydenburg', LYDENBURG],
      ['Zoutpansberg', LOUIS_TRICHARDT],
      ['Rustenburg', RUSTENBURG],
    ],
  });

  itPopups([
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
      '1858-01-01',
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
  ]);

  itSharedLines([
    ['L14', [WB, PO], ['1844-04-10', '1859-11-19'], ['vaal-lower-4']],
    [
      'L15',
      [PO, RU],
      ['1852-11-20', '1869-11-12'],
      ['tv-po-ru-2', 'tv-po-ru-n', 'tv-po-ru-n-b', 'tv-po-ru-n-c'],
    ],
    ['L15', [PO, RU], ['1869-11-12', '1897-01-01'], ['tv-po-ru-n-c']],
    [
      'L16',
      [RU, ZB],
      ['1853-08-08', '1866-03-01'],
      ['waterberg-range-c', 'waterberg-range-d', 'crocodile'],
    ],
    [
      'L17',
      [LY, ZB],
      ['1853-08-08', '1856-12-17'],
      [
        'olifants-bend-1',
        'olifants-bend-2',
        'olifants-bend-3',
        'waterberg-olifants-4',
        'waterberg-olifants-5',
      ],
    ],
    [
      'L17',
      [LY, ZB],
      ['1881-08-08', '1910-05-31'],
      [
        'olifants-bend-1',
        'olifants-bend-2',
        'olifants-bend-3',
        'olifants-pokioenskop',
        'waterberg-olifants-5',
      ],
    ],
    [
      'L18',
      [HS, PO],
      ['1848-09-01', '1859-11-19'],
      ['vaal-middle-2', 'vaal-lower-2', 'vaal-lower-3'],
    ],
  ]);

  // BND-11
  it('takes the land of Rustenburg, Lydenburg and Zoutpansberg from Potchefstroom on 1852-11-20 and 1853-08-08', () => {
    expect(heldShapeOn(PO, '1852-01-17').validTo).toBe(
      heldShapeOn(PO, '1852-11-20').validFrom
    );
    expectInside(heldShapeOn(PO, '1852-01-17'), [
      heldShapeOn(PO, '1852-11-20'),
      heldShapeOn(RU, '1852-11-20'),
    ]);
    for (const district of [LY, ZB]) {
      expectInside(heldShapeOn(district, '1853-08-08'), [
        heldShapeOn(PO, '1852-11-20'),
      ]);
    }
  });

  // BND-11
  it.each(['1852-01-17', '1856-12-17', '1857-01-29', '1858-01-01'])(
    'keeps Potchefstroom inside the South African Republic on %s',
    day => {
      expectInside(heldShapeOn(PO, day), [heldShapeOn(SAR, day)]);
    }
  );

  // BND-11
  it('gives the republic of Lydenburg the land that Potchefstroom loses on 1856-12-17', () => {
    const lost = heldShapeOn(PO, '1856-12-16');
    const holders = [
      heldShapeOn(PO, '1856-12-17'),
      heldShapeOn(LYDENBURG_REPUBLIC, '1856-12-17'),
      heldShapeOn(LY, '1856-12-16'),
    ];

    expect(lost.validTo).toBe(holders[0].validFrom);
    expectInside(lost, holders);
  });

  // BND-11
  it('keeps Zoutpansberg on 1866-03-01 inside its shape of 1858-01-01', () => {
    expect(heldShapeOn(ZB, '1858-01-01').validTo).toBe(
      heldShapeOn(ZB, '1866-03-01').validFrom
    );
    expectInside(heldShapeOn(ZB, '1866-03-01'), [
      heldShapeOn(ZB, '1858-01-01'),
    ]);
  });

  // BND-11
  it('gives Lydenburg the lowveld on 1860-04-04, and Zoutpansberg its part on 1871-07-10', () => {
    expectInside(heldShapeOn(LY, '1855-11-01'), [
      heldShapeOn(LY, '1860-04-04'),
    ]);
    expectInside(heldShapeOn(ZB, '1866-03-01'), [
      heldShapeOn(ZB, '1871-07-10'),
    ]);
    expect(configOf(LY, '1860-04-04').note).toContain('lowveld joins');
  });

  // NFR-08
  const STARRED = cellsOf(`
    PO|1877-04-12|theal-history-1873|Theal, vol. 1, p. 273|Hertslet, vol. 1, pp. 222 and 223
    PO|1900-09-01|eybers-select-documents|Eybers, p. 514|Transvaal Colony
    LY|1877-04-12|theal-history-1873|Theal, vol. 1, p. 273|Hertslet, vol. 1, pp. 222 and 223
    LY|1900-09-01|eybers-select-documents|Eybers, p. 514|Transvaal Colony
    ZB|1877-04-12|theal-history-1873|Theal, vol. 1, p. 273|Hertslet, vol. 1, pp. 222 and 223
    ZB|1900-09-01|eybers-select-documents|Eybers, p. 514|Transvaal Colony
    RU|1877-04-12|theal-history-1873|Theal, vol. 1, p. 273|Hertslet, vol. 1, pp. 222 and 223
    RU|1900-09-01|eybers-select-documents|Eybers, p. 514|Transvaal Colony
  `);

  it.each(STARRED)(
    'gives the shape of %s on %s the source and the page of its row, and the page of the parent shape',
    (code, from, source, page, parentPage) => {
      const shape = configOf(DISTRICT_OF[code], from);

      expect(shape.source).toBe(source);
      expect(shape.note).toContain(page);
      expect(shape.note).toContain('Only the parent changes.');
      expect(shape.note).toContain(parentPage);
    }
  );
});
