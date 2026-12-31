import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  holds,
  noteOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  itPopups,
  laterDistrictSuite,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import * as POINTS from '@ks/lib/domain/boundaries/__tests__/points.ts';

const PO = 'potchefstroom-district';
const LY = 'lydenburg-district';
const ZB = 'zoutpansberg-district';
const RU = 'rustenburg-district';

const GZ = 'government-gazette-za';
const Y6 = 'union-year-book-6';
const ZA = 'za-acts-1993-2009';

const DISTRICT = 'District';
const LAST = '2025-02-03';

/** The places of `points.ts`; its lists of ids are left out. */
const PLACES: Record<string, Point> = Object.fromEntries(
  Object.entries(POINTS).filter(
    (entry): entry is [string, Point] => !Array.isArray(entry[1])
  )
);

/** Each shape of the plan of M4.6.10, "The Transvaal": the district, the first day, the precision and source of the day, a place inside the shape, one outside it, and the confidence. Each line comes from words that the build cannot place, or from a municipal outline of `hdx-cod-ab-zaf` that stands for a notice of farms, so each row is `low`. */
const ROWS = rowsFrom(
  `
PO 1910-05-31 day Y6 VENTERSDORP HEIDELBERG low
PO 1920-06-18 day GZ KLERKSDORP HEIDELBERG low
PO 1924-01-01 day GZ KLERKSDORP VENTERSDORP low
PO 1925-01-01 day GZ POTCHEFSTROOM KLERKSDORP low
PO 1953-09-01 day GZ POTCHEFSTROOM CARLETONVILLE low
PO 1978-09-01 day GZ FOCHVILLE CARLETONVILLE low
PO 1982-05-14 day GZ FOCHVILLE CARLETONVILLE low
PO 1994-04-27 day ZA FOCHVILLE KLERKSDORP low
PO 2009-04-03 day ZA POTCHEFSTROOM FOCHVILLE low
PO 2014-08-01 day GZ POTCHEFSTROOM FOCHVILLE low
PO 2014-12-01 day GZ POTCHEFSTROOM KLERKSDORP low
LY 1910-05-31 day Y6 PILGRIMS_REST MIDDELBURG low
LY 1924-05-01 day GZ LYDENBURG PILGRIMS_REST low
LY 1926-02-01 day GZ LYDENBURG BELFAST low
LY 1948-04-30 day GZ LYDENBURG BELFAST low
LY 1963-12-01 day GZ OHRIGSTAD WATERVAL_BOVEN low
LY 1972-06-01 day GZ LYDENBURG WATERVAL_BOVEN low
LY 1976-03-26 day GZ OHRIGSTAD ROOSSENEKAL low
LY 1994-04-27 day ZA OHRIGSTAD BELFAST low
LY 2006-03-01 day ZA LYDENBURG OHRIGSTAD low
LY 2016-01-25 day GZ SABIE OHRIGSTAD low
ZB 1910-05-31 day GZ THOHOYANDOU POLOKWANE low
ZB 1953-04-01 day GZ LOUIS_TRICHARDT THOHOYANDOU low
ZB 1963-10-01 day GZ LOUIS_TRICHARDT MUSINA low
ZB 1972-06-01 day GZ LOUIS_TRICHARDT MUSINA low
ZB 1984-01-01 day GZ LOUIS_TRICHARDT SINTHUMULE low
ZB 1994-04-27 day ZA LOUIS_TRICHARDT MUSINA low
ZB 2008-02-01 day GZ LOUIS_TRICHARDT MOREBENG low
ZB 2016-01-25 day GZ LOUIS_TRICHARDT THOHOYANDOU low
RU 1910-05-31 day Y6 SWARTRUGGENS ZEERUST low
RU 1963-08-01 day GZ RUSTENBURG KOSTER low
RU 1972-06-01 day GZ RUSTENBURG SWARTRUGGENS low
RU 1977-06-01 day GZ RUSTENBURG THABAZIMBI low
RU 1983-04-29 day GZ RUSTENBURG KOSTER low
RU 1984-01-01 day GZ RUSTENBURG KOSTER low
RU 1990-03-16 day GZ RUSTENBURG KOSTER low
RU 1994-04-27 day ZA RUSTENBURG BRITS low
RU 2014-08-01 day GZ RUSTENBURG BRITS low
RU 2014-12-01 day GZ RUSTENBURG BRITS low
RU 2025-02-03 day GZ BRITS ZEERUST low
`,
  PLACES,
  { GZ, LY, PO, RU, Y6, ZA, ZB }
);

const DISTRICTS = [PO, LY, ZB, RU];

/** The days on which the drawn outline of a province moves over a district, inside a row. */
const MOVES: [string, string][] = [
  [PO, '2006-03-01'],
  [RU, '2006-03-01'],
  [RU, '2009-04-03'],
];

/** The case of a popup: the district row is left out where the district has ended. */
const popup = (
  town: string,
  day: string,
  rows: [null | string, string, string]
): [string, Point, string, string[][]] => {
  const [district, province, country] = rows;

  return [
    town,
    PLACES[town.toUpperCase().replace(/ /g, '_')]!,
    day,
    [
      ...(district === null ? [] : [[district, DISTRICT]]),
      [province, 'Province'],
      [country, 'Country'],
    ],
  ];
};

const UNION = 'Union of South Africa';
const REPUBLIC = 'Republic of South Africa';

describe('the first districts of the Transvaal from 1910-05-31', () => {
  laterDistrictSuite({
    areas: { [LY]: 26_356, [PO]: 12_701, [RU]: 24_390, [ZB]: 27_708 },
    districts: DISTRICTS,
    lastDays: { [LY]: LAST, [PO]: LAST, [RU]: null, [ZB]: LAST },
    moves: MOVES,
    rows: ROWS,
  });

  itPopups([
    popup('Louis Trichardt', '1910-05-31', [
      'Zoutpansberg',
      'Transvaal',
      UNION,
    ]),
    popup('Louis Trichardt', '1953-03-31', [
      'Zoutpansberg',
      'Transvaal',
      UNION,
    ]),
    popup('Louis Trichardt', '1953-04-01', [
      'Soutpansberg',
      'Transvaal',
      UNION,
    ]),
    popup('Louis Trichardt', '2016-01-25', ['Makhado', 'Limpopo', REPUBLIC]),
    popup('Louis Trichardt', '2025-02-02', ['Makhado', 'Limpopo', REPUBLIC]),
    popup('Louis Trichardt', '2025-02-03', [null, 'Limpopo', REPUBLIC]),
    popup('Potchefstroom', '1910-05-31', ['Potchefstroom', 'Transvaal', UNION]),
    popup('Potchefstroom', '2014-07-31', [
      'Potchefstroom',
      'North West',
      REPUBLIC,
    ]),
    popup('Potchefstroom', '2014-08-01', ['Tlokwe', 'North West', REPUBLIC]),
    popup('Potchefstroom', '2025-02-02', ['Tlokwe', 'North West', REPUBLIC]),
    popup('Potchefstroom', '2025-02-03', [null, 'North West', REPUBLIC]),
    popup('Lydenburg', '1910-05-31', ['Lydenburg', 'Transvaal', UNION]),
    popup('Lydenburg', '2016-01-24', ['Lydenburg', 'Mpumalanga', REPUBLIC]),
    popup('Lydenburg', '2016-01-25', ['Thaba Chweu', 'Mpumalanga', REPUBLIC]),
    popup('Lydenburg', '2025-02-03', [null, 'Mpumalanga', REPUBLIC]),
    popup('Ohrigstad', '2006-02-28', ['Lydenburg', 'Mpumalanga', REPUBLIC]),
    popup('Ohrigstad', '2006-03-01', [null, 'Limpopo', REPUBLIC]),
    popup('Fochville', '2009-04-02', ['Potchefstroom', 'North West', REPUBLIC]),
    popup('Fochville', '2009-04-03', [null, 'Gauteng', REPUBLIC]),
    popup('Brits', '2025-02-02', [null, 'North West', REPUBLIC]),
    popup('Brits', '2025-02-03', ['Bojanala Platinum', 'North West', REPUBLIC]),
    popup('Rustenburg', '1910-05-31', ['Rustenburg', 'Transvaal', UNION]),
    popup('Rustenburg', '1994-04-26', ['Rustenburg', 'Transvaal', REPUBLIC]),
    popup('Rustenburg', '1994-04-27', ['Rustenburg', 'North-West', REPUBLIC]),
    popup('Rustenburg', '2026-12-31', [
      'Bojanala Platinum',
      'North West',
      REPUBLIC,
    ]),
  ]);

  // BND-01
  it('gives Rustenburg the land of Brits from 2025-02-03 and not before', () => {
    expect(holds(RU, POINTS.BRITS, '2025-02-02')).toBe(false);
    expect(holds(RU, POINTS.BRITS, '2025-02-03')).toBe(true);
  });

  // NFR-08
  it('cites the municipal outline of `hdx-cod-ab-zaf` in the note of each shape that copies one', () => {
    for (const [polity, day] of [
      [PO, '2014-12-01'],
      [LY, '2016-01-25'],
      [ZB, '2016-01-25'],
      [RU, '2014-12-01'],
      [RU, '2025-02-03'],
    ]) {
      expect(noteOf(polity, day), `${polity} ${day}`).toContain(
        'hdx-cod-ab-zaf'
      );
    }
  });
});
