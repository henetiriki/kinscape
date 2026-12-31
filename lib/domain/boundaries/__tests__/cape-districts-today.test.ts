import { describe, expect, it } from 'vitest';

import {
  configShapesOf,
  holds,
  noteOf,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  itPopups,
  laterDistrictSuite,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  ABERDEEN,
  BELLVILLE,
  BREDASDORP,
  CAPE_TOWN,
  GOODWOOD,
  GRAAFF_REINET,
  HEIDELBERG_CAPE,
  JANSENVILLE,
  KHAYELITSHA,
  KUILS_RIVER,
  MILNERTON,
  MURRAYSBURG,
  NIEU_BETHESDA,
  PAARL,
  RIVERSDALE,
  SOMERSET_WEST,
  STELLENBOSCH,
  SWELLENDAM,
  WOODSTOCK,
  WYNBERG,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const CD = 'cape-district';
const ST = 'stellenbosch-district';
const SW = 'swellendam-district';
const GR = 'graaff-reinet-district';

const G10 = 'cape-gazette-1910';
const GZ = 'government-gazette-za';
const T20 = 'tso-3420-riversdale-1961';
const T24 = 'tso-3124-middelburg-1960';
const Y6 = 'union-year-book-6';
const ZA = 'za-acts-1993-2009';

const DISTRICT = 'District';
const PROVINCE = 'Province';
const COUNTRY = 'Country';
const CAPE_PROVINCE = ['Cape of Good Hope/Cape Province', PROVINCE];
const UNION = ['Union of South Africa', COUNTRY];
const REPUBLIC = ['Republic of South Africa', COUNTRY];
const WESTERN_CAPE = ['Western Cape', PROVINCE];

const PLACES = {
  ABERDEEN,
  BELLVILLE,
  BREDASDORP,
  CAPE_TOWN,
  GOODWOOD,
  GRAAFF_REINET,
  HEIDELBERG_CAPE,
  JANSENVILLE,
  KHAYELITSHA,
  KUILS_RIVER,
  MILNERTON,
  MURRAYSBURG,
  NIEU_BETHESDA,
  PAARL,
  RIVERSDALE,
  SOMERSET_WEST,
  STELLENBOSCH,
  SWELLENDAM,
  WOODSTOCK,
  WYNBERG,
};

/** Each shape of the plan of M4.6.10, "The Cape": the district, the first day, the precision and source of the day, a place inside the shape, one outside it, and the confidence. Only CD17 has a line that comes from data: the municipal outline of `hdx-cod-ab-zaf`. */
const ROWS = rowsFrom(
  `
CD 1910-05-31 day G10 BELLVILLE STELLENBOSCH low
CD 1921-01-01 year Y6 WOODSTOCK STELLENBOSCH low
CD 1929-01-01 year GZ CAPE_TOWN BELLVILLE low
CD 1931-08-21 day GZ MILNERTON GOODWOOD low
CD 1980-12-12 day GZ CAPE_TOWN WYNBERG low
CD 1994-03-01 day ZA CAPE_TOWN GOODWOOD low
CD 1994-04-27 day ZA CAPE_TOWN BELLVILLE low
CD 2022-04-01 day GZ KHAYELITSHA STELLENBOSCH high
ST 1910-05-31 day G10 SOMERSET_WEST PAARL low
ST 1928-11-01 day GZ STELLENBOSCH SOMERSET_WEST low
ST 1961-03-24 day GZ STELLENBOSCH BELLVILLE low
ST 1974-04-19 day GZ STELLENBOSCH KUILS_RIVER low
ST 1994-04-27 day ZA STELLENBOSCH PAARL low
SW 1910-05-31 day Y6 HEIDELBERG_CAPE RIVERSDALE low
SW 1960-01-01 year T20 SWELLENDAM HEIDELBERG_CAPE low
SW 1994-04-27 day ZA SWELLENDAM BREDASDORP low
GR 1910-05-31 day Y6 GRAAFF_REINET ABERDEEN low
GR 1960-01-01 year T24 NIEU_BETHESDA MURRAYSBURG low
GR 1994-04-27 day ZA GRAAFF_REINET JANSENVILLE low
`,
  PLACES,
  { CD, G10, GR, GZ, ST, SW, T20, T24, Y6, ZA }
);

/** The shape that a district gets on a day when the outline of its province moves over it and no border moves (Spec step 7). */
const MOVES: [string, string][] = [[GR, '2006-03-01']];

const DISTRICTS = [CD, ST, SW, GR];

describe('the first districts of the Cape from 1910-05-31', () => {
  laterDistrictSuite({
    areas: { [CD]: 943, [GR]: 6672, [ST]: 824, [SW]: 5556 },
    districts: DISTRICTS,
    moves: MOVES,
    rows: ROWS,
    tables: {
      [CD]: `
name|Cape District|1685-07-16|1910-05-31
name|The Cape|1910-05-31|2022-04-01
name|City of Cape Town|2022-04-01|
parent|cape-colony|1685-07-16|1910-05-31
parent|cape-of-good-hope|1910-05-31|1994-04-27
parent|western-cape|1994-04-27|
type|district|1685-07-16|
`,
      [GR]: `
name|Graaff-Reinet|1785-12-13|2022-04-01
parent|cape-colony|1785-12-13|1910-05-31
parent|cape-of-good-hope|1910-05-31|1994-04-27
parent|eastern-cape|1994-04-27|2022-04-01
type|district|1785-12-13|2022-04-01
`,
      [ST]: `
name|Stellenbosch|1685-07-16|2022-04-01
parent|cape-colony|1685-07-16|1910-05-31
parent|cape-of-good-hope|1910-05-31|1994-04-27
parent|western-cape|1994-04-27|2022-04-01
type|district|1685-07-16|2022-04-01
`,
      [SW]: `
name|Swellendam|1745-08-31|2022-04-01
parent|cape-colony|1745-08-31|1910-05-31
parent|cape-of-good-hope|1910-05-31|1994-04-27
parent|western-cape|1994-04-27|2022-04-01
type|district|1745-08-31|2022-04-01
`,
    },
  });

  itPopups([
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '1910-05-30',
      [
        ['Graaff-Reinet', DISTRICT],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '1910-05-31',
      [['Graaff-Reinet', DISTRICT], CAPE_PROVINCE, UNION],
    ],
    [
      'Aberdeen',
      ABERDEEN,
      '1910-05-30',
      [
        ['Graaff-Reinet', DISTRICT],
        ['Cape Colony (British)', 'Colony'],
      ],
    ],
    ['Aberdeen', ABERDEEN, '1910-05-31', [CAPE_PROVINCE, UNION]],
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '1994-04-26',
      [['Graaff-Reinet', DISTRICT], CAPE_PROVINCE, REPUBLIC],
    ],
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '1994-04-27',
      [['Graaff-Reinet', DISTRICT], ['Eastern Cape', PROVINCE], REPUBLIC],
    ],
    [
      'Cape Town',
      CAPE_TOWN,
      '1910-05-31',
      [['The Cape', DISTRICT], CAPE_PROVINCE, UNION],
    ],
    [
      'Cape Town',
      CAPE_TOWN,
      '2022-03-31',
      [['The Cape', DISTRICT], WESTERN_CAPE, REPUBLIC],
    ],
    [
      'Cape Town',
      CAPE_TOWN,
      '2022-04-01',
      [['City of Cape Town', DISTRICT], WESTERN_CAPE, REPUBLIC],
    ],
    [
      'Cape Town',
      CAPE_TOWN,
      '2026-12-31',
      [['City of Cape Town', DISTRICT], WESTERN_CAPE, REPUBLIC],
    ],
    [
      'Stellenbosch',
      STELLENBOSCH,
      '2022-03-31',
      [['Stellenbosch', DISTRICT], WESTERN_CAPE, REPUBLIC],
    ],
    ['Stellenbosch', STELLENBOSCH, '2022-04-01', [WESTERN_CAPE, REPUBLIC]],
    [
      'Swellendam',
      SWELLENDAM,
      '2022-03-31',
      [['Swellendam', DISTRICT], WESTERN_CAPE, REPUBLIC],
    ],
    ['Swellendam', SWELLENDAM, '2022-04-01', [WESTERN_CAPE, REPUBLIC]],
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '2022-03-31',
      [['Graaff-Reinet', DISTRICT], ['Eastern Cape', PROVINCE], REPUBLIC],
    ],
    [
      'Graaff-Reinet',
      GRAAFF_REINET,
      '2022-04-01',
      [['Eastern Cape', PROVINCE], REPUBLIC],
    ],
  ]);

  // BND-01
  it('gives the Cape District no last day, and Stellenbosch, Swellendam and Graaff-Reinet the last day 2022-04-01', () => {
    expect(shapesOf(CD).at(-1)!.validTo).toBeNull();
    for (const polity of [ST, SW, GR]) {
      expect(shapesOf(polity).at(-1)!.validTo, polity).toBe(
        toDay('2022-04-01')
      );
    }
  });

  // BND-01
  it('says in the first row of each district that the border changed on unknown days before 1910', () => {
    for (const polity of DISTRICTS) {
      expect(noteOf(polity, '1910-05-31'), polity).toContain(
        'unknown days before 1910'
      );
    }
  });

  // BND-07
  it('says in the note of the move of Graaff-Reinet on 2006-03-01 that only the drawn outline changes', () => {
    expect(noteOf(GR, '2006-03-01')).toContain('only the drawn outline');
  });

  // BND-01
  it('names the islands in the note of each shape of the Cape District', () => {
    for (const { from, note } of configShapesOf([CD]).filter(
      ({ from: day }) => day >= '1910-05-31'
    )) {
      expect(note, from).toMatch(/Robben Island|Dassen Island|island/i);
    }
  });

  // NFR-08
  it('cites the municipal outline of `hdx-cod-ab-zaf` in the note of the shape of 2022-04-01', () => {
    expect(noteOf(CD, '2022-04-01')).toContain('hdx-cod-ab-zaf');
  });

  // BND-01
  it('gives the Cape District Khayelitsha on 2022-04-01 and not on 2022-03-31', () => {
    expect(holds(CD, KHAYELITSHA, '2022-03-31')).toBe(false);
    expect(holds(CD, KHAYELITSHA, '2022-04-01')).toBe(true);
  });
});
