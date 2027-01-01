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
const SAR = 'south-african-republic';
const LYDENBURG_REPUBLIC = 'lydenburg';

const H = 'hertslet-africa';
const S = 'theal-history-1795';
const DISTRICT = 'District';

const PLACES_1 = {
  HEIDELBERG,
  LOUIS_TRICHARDT,
  LYDENBURG,
  MIDDELBURG,
  MODIMOLLE,
  POTCHEFSTROOM,
};
const PLACES_2 = { PRETORIA, RUSTENBURG, UTRECHT, WINBURG, ZEERUST };

/** Each shape of the rows of the plan of M4.6.9: the district, the first day, the precision and source of the day, a place inside the shape and one outside it. */
const ROWS = rowsFrom(
  `
PO 1844-04-10 day S POTCHEFSTROOM WINBURG
PO 1851-01-01 month S POTCHEFSTROOM RUSTENBURG
PO 1852-01-17 day S POTCHEFSTROOM RUSTENBURG
PO 1856-12-17 day S POTCHEFSTROOM LYDENBURG
PO 1866-03-01 month S POTCHEFSTROOM HEIDELBERG
PO 1877-04-12 day S POTCHEFSTROOM HEIDELBERG
PO 1881-08-08 day S POTCHEFSTROOM HEIDELBERG
PO 1902-05-31 day S POTCHEFSTROOM HEIDELBERG
LY 1851-01-01 month S LYDENBURG POTCHEFSTROOM
LY 1852-01-17 day S LYDENBURG POTCHEFSTROOM
LY 1855-11-01 month S LYDENBURG PRETORIA
LY 1860-04-04 day S LYDENBURG UTRECHT
LY 1872-02-24 day S LYDENBURG MIDDELBURG
LY 1877-04-12 day S LYDENBURG MIDDELBURG
LY 1881-08-08 day H LYDENBURG MIDDELBURG
LY 1902-05-31 day H LYDENBURG MIDDELBURG
ZB 1851-01-01 month S LOUIS_TRICHARDT RUSTENBURG
ZB 1852-01-17 day S LOUIS_TRICHARDT RUSTENBURG
ZB 1858-01-01 month S LOUIS_TRICHARDT LYDENBURG
ZB 1866-03-01 month S LOUIS_TRICHARDT MODIMOLLE
ZB 1877-04-12 day S LOUIS_TRICHARDT MODIMOLLE
ZB 1881-08-08 day H LOUIS_TRICHARDT MODIMOLLE
ZB 1902-05-31 day H LOUIS_TRICHARDT MODIMOLLE
RU 1851-01-01 month S RUSTENBURG POTCHEFSTROOM
RU 1852-01-17 day S RUSTENBURG POTCHEFSTROOM
RU 1855-11-01 month S RUSTENBURG PRETORIA
RU 1866-03-01 month S RUSTENBURG MODIMOLLE
RU 1872-02-24 day S RUSTENBURG ZEERUST
RU 1877-04-12 day S RUSTENBURG ZEERUST
RU 1881-08-08 day S RUSTENBURG ZEERUST
RU 1902-05-31 day S RUSTENBURG ZEERUST
`,
  { ...PLACES_1, ...PLACES_2 },
  { H, LY, PO, RU, S, ZB }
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
    count: 31,
    districts: [PO, LY, ZB, RU],
    moves: MOVES,
    parent: 'Transvaal Colony',
    rows: ROWS,
    tables: {
      [LY]: `
name|Lydenburg|1851-01-01|1856-12-17
name|Lydenburg|1860-04-04|2016-01-25
name|Thaba Chweu|2016-01-25|2025-02-03
parent|winburg-potchefstroom|1851-01-01|1852-01-17
parent|south-african-republic|1852-01-17|1856-12-17
parent|south-african-republic|1860-04-04|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1902-05-31
parent|transvaal-colony|1902-05-31|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|mpumalanga|1994-04-27|2025-02-03
type|district|1851-01-01|1856-12-17
type|district|1860-04-04|2025-02-03
`,
      [PO]: `
name|Potchefstroom|1844-04-10|2014-08-01
name|Tlokwe|2014-08-01|2025-02-03
parent|winburg-potchefstroom|1844-04-10|1852-01-17
parent|south-african-republic|1852-01-17|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1902-05-31
parent|transvaal-colony|1902-05-31|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|north-west|1994-04-27|2025-02-03
type|district|1844-04-10|2025-02-03
`,
      [RU]: `
name|Rustenburg|1851-01-01|2025-02-03
name|Bojanala Platinum|2025-02-03|
parent|winburg-potchefstroom|1851-01-01|1852-01-17
parent|south-african-republic|1852-01-17|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1902-05-31
parent|transvaal-colony|1902-05-31|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|north-west|1994-04-27|
type|district|1851-01-01|
`,
      [ZB]: `
name|Zoutpansberg|1851-01-01|1857-01-29
name|Zoutpansberg|1858-01-01|1953-04-01
name|Soutpansberg|1953-04-01|2016-01-25
name|Makhado|2016-01-25|2025-02-03
parent|winburg-potchefstroom|1851-01-01|1852-01-17
parent|south-african-republic|1852-01-17|1857-01-29
parent|south-african-republic|1858-01-01|1877-04-12
parent|british-transvaal|1877-04-12|1881-08-08
parent|south-african-republic|1881-08-08|1902-05-31
parent|transvaal-colony|1902-05-31|1910-05-31
parent|transvaal|1910-05-31|1994-04-27
parent|limpopo|1994-04-27|2025-02-03
type|district|1851-01-01|1857-01-29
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
  ]);

  // BND-11
  it('holds the land that Potchefstroom loses on 1851-01-01 with Rustenburg, Zoutpansberg or Lydenburg', () => {
    const lost = heldShapeOn(PO, '1848-02-03');
    const holders = [PO, RU, ZB, LY].map(polity =>
      heldShapeOn(polity, '1851-01-01')
    );

    expect(lost.validTo).toBe(holders[0].validFrom);
    expectInside(lost, holders);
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
  it.each(['1866-03-01', '1877-04-12'])(
    'keeps Zoutpansberg on %s inside its shape of 1858-01-01',
    day => {
      expectInside(heldShapeOn(ZB, day), [heldShapeOn(ZB, '1858-01-01')]);
    }
  );

  // BND-11
  it.each(['1881-08-08', '1902-05-31'])(
    'draws the south side of Zoutpansberg on %s west of Lydenburg with its own line, not the Waterberg claim',
    from => {
      const { lines, note } = configOf(ZB, from);

      expect(lines).toContain('tv-zb-south-14');
      expect(lines).not.toContain('tv-zb-south-5');
      expect(note).toContain('west side is that of 1866-03-01');
    }
  );

  // BND-11
  it('gives Lydenburg on 1860-04-04 the east side of 1855-11-01', () => {
    for (const day of ['1860-04-04', '1872-02-24', '1877-04-12']) {
      expectInside(heldShapeOn(LY, day), [heldShapeOn(LY, '1855-11-01')]);
    }
    expect(configOf(LY, '1860-04-04').note).toContain(
      'the east side is the line of 1855-11-01'
    );
  });

  // NFR-08
  const STARRED = cellsOf(`
    PO|1877-04-12|theal-history-1795|Theal, vol. 4, p. 391|Hertslet, vol. 1, pp. 222 and 223
    PO|1881-08-08|theal-history-1795|Theal, vol. 4, p. 391|Hertslet, vol. 1, pp. 224 to 227
    PO|1902-05-31|theal-history-1795|Theal, vol. 4, p. 391|Eybers, pp. 345 and 347
    LY|1877-04-12|theal-history-1795|Theal, vol. 4, p. 392|Hertslet, vol. 1, pp. 222 and 223
    LY|1902-05-31|hertslet-africa|Hertslet, vol. 1, p. 226|Eybers, pp. 345 and 347
    ZB|1877-04-12|theal-history-1795|Theal, vol. 4, p. 237|Hertslet, vol. 1, pp. 222 and 223
    ZB|1902-05-31|hertslet-africa|Hertslet, vol. 1, p. 226|Eybers, pp. 345 and 347
    RU|1877-04-12|theal-history-1795|Theal, vol. 4, p. 392|Hertslet, vol. 1, pp. 222 and 223
    RU|1881-08-08|theal-history-1795|Theal, vol. 4, p. 392|Hertslet, vol. 1, pp. 224 to 227
    RU|1902-05-31|theal-history-1795|Theal, vol. 4, p. 392|Eybers, pp. 345 and 347
  `);

  it.each(STARRED)(
    'gives the shape of %s on %s the source and the page of the row before, and the page of the parent shape',
    (code, from, source, page, parentPage) => {
      const shape = configOf(DISTRICT_OF[code], from);

      expect(shape.source).toBe(source);
      expect(shape.note).toContain(`${page}. Only the parent changes.`);
      expect(shape.note).toContain(`${parentPage}`);
    }
  );
});
