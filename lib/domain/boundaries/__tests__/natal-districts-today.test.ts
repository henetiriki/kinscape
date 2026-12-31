import { describe, expect, it } from 'vitest';

import {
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
  DURBAN,
  ESTCOURT,
  GLENASHLEY,
  HOWICK,
  LADYSMITH,
  MSINGA,
  PIETERMARITZBURG,
  PINETOWN,
  RICHMOND_NATAL,
  STANGER,
  UMLAZI,
  WEENEN,
  WESTVILLE,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const PM = 'pietermaritzburg-district';
const DU = 'durban-district';
const WE = 'weenen-district';

const C18 = 'union-census-1918';
const GZ = 'government-gazette-za';
const NL = 'natives-land-commission-1916';
const Y6 = 'union-year-book-6';
const Y8 = 'union-year-book-8';
const ZA = 'za-acts-1993-2009';

const DISTRICT = 'District';
const PROVINCE = 'Province';
const COUNTRY = 'Country';
const NATAL_PROVINCE = ['Natal', PROVINCE];
const KZN_1994 = ['KwaZulu/Natal', PROVINCE];
const KZN = ['KwaZulu-Natal', PROVINCE];
const UNION = ['Union of South Africa', COUNTRY];
const REPUBLIC = ['Republic of South Africa', COUNTRY];

const PLACES = {
  DURBAN,
  ESTCOURT,
  GLENASHLEY,
  HOWICK,
  LADYSMITH,
  MSINGA,
  PIETERMARITZBURG,
  PINETOWN,
  RICHMOND_NATAL,
  STANGER,
  UMLAZI,
  WEENEN,
  WESTVILLE,
};

/** Each shape of the plan of M4.6.10, "Natal": the district, the first day, the precision and source of the day, a place inside the shape, one outside it, and the confidence. Each line comes from words that the build cannot place, or from a municipal outline of `hdx-cod-ab-zaf` that stands for a notice of farms, so each row is `low`. */
const ROWS = rowsFrom(
  `
PM 1910-05-31 day NL PIETERMARITZBURG HOWICK low
PM 1916-01-01 year NL PIETERMARITZBURG HOWICK low
PM 1994-04-27 day ZA PIETERMARITZBURG RICHMOND_NATAL low
PM 2022-04-01 day GZ HOWICK DURBAN low
DU 1910-05-31 day C18 DURBAN STANGER low
DU 1925-01-01 year Y8 DURBAN PINETOWN low
DU 1967-02-17 day GZ DURBAN WESTVILLE low
DU 1968-08-16 day GZ DURBAN UMLAZI low
DU 1982-10-01 day GZ GLENASHLEY PINETOWN low
DU 1994-04-27 day ZA DURBAN PINETOWN low
DU 2022-04-01 day GZ PINETOWN PIETERMARITZBURG low
WE 1910-05-31 day Y6 WEENEN ESTCOURT low
WE 1925-01-01 year Y8 WEENEN MSINGA low
WE 1933-07-07 day GZ WEENEN MSINGA low
WE 1952-01-01 day GZ WEENEN ESTCOURT low
WE 1994-04-27 day ZA WEENEN LADYSMITH low
`,
  PLACES,
  { C18, DU, GZ, NL, PM, WE, Y6, Y8, ZA }
);

const DISTRICTS = [PM, DU, WE];

describe('the first districts of Natal from 1910-05-31', () => {
  laterDistrictSuite({
    areas: { [DU]: 280, [PM]: 1062, [WE]: 1419 },
    districts: DISTRICTS,
    rows: ROWS,
  });

  itPopups([
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1910-05-30',
      [
        ['Pietermaritzburg', DISTRICT],
        ['Colony of Natal', 'Colony'],
      ],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1910-05-31',
      [['Pietermaritzburg', DISTRICT], NATAL_PROVINCE, UNION],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1994-04-26',
      [['Pietermaritzburg', DISTRICT], NATAL_PROVINCE, REPUBLIC],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '1994-04-27',
      [['Pietermaritzburg', DISTRICT], KZN_1994, REPUBLIC],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '2022-03-31',
      [['Pietermaritzburg', DISTRICT], KZN, REPUBLIC],
    ],
    [
      'Pietermaritzburg',
      PIETERMARITZBURG,
      '2022-04-01',
      [['uMgungundlovu', DISTRICT], KZN, REPUBLIC],
    ],
    [
      'Durban',
      DURBAN,
      '1910-05-31',
      [['Durban', DISTRICT], NATAL_PROVINCE, UNION],
    ],
    ['Durban', DURBAN, '2022-03-31', [['Durban', DISTRICT], KZN, REPUBLIC]],
    ['Durban', DURBAN, '2026-12-31', [['eThekwini', DISTRICT], KZN, REPUBLIC]],
    [
      'Weenen',
      WEENEN,
      '1910-05-31',
      [['Weenen', DISTRICT], NATAL_PROVINCE, UNION],
    ],
    ['Weenen', WEENEN, '2022-03-31', [['Weenen', DISTRICT], KZN, REPUBLIC]],
    ['Weenen', WEENEN, '2022-04-01', [KZN, REPUBLIC]],
  ]);

  // BND-01
  it('gives Pietermaritzburg and Durban no last day, and Weenen the last day 2022-04-01', () => {
    expect(shapesOf(PM).at(-1)!.validTo).toBeNull();
    expect(shapesOf(DU).at(-1)!.validTo).toBeNull();
    expect(shapesOf(WE).at(-1)!.validTo).toBe(toDay('2022-04-01'));
  });

  // BND-01
  it('says in the first row of each district that the border changed on unknown days before 1910', () => {
    for (const polity of DISTRICTS) {
      expect(noteOf(polity, '1910-05-31'), polity).toContain(
        'unknown days before 1910'
      );
    }
  });

  // BND-01
  it('names the City Division and the Borough Division in the first row of Durban', () => {
    expect(noteOf(DU, '1910-05-31')).toContain('City Division');
    expect(noteOf(DU, '1910-05-31')).toContain('Borough Division');
  });

  // NFR-08
  it('cites the municipal outline of `hdx-cod-ab-zaf` in the note of each shape of 2022-04-01', () => {
    expect(noteOf(PM, '2022-04-01')).toContain('hdx-cod-ab-zaf');
    expect(noteOf(DU, '2022-04-01')).toContain('hdx-cod-ab-zaf');
  });

  // BND-01
  it('gives Pietermaritzburg the land of the Umgeni Division from 1916-01-01 and not before', () => {
    expect(noteOf(PM, '1916-01-01')).toContain('Umgeni Division');
    expect(noteOf(PM, '1910-05-31')).toContain('Umgeni Division');
  });

  // BND-01
  it('gives Durban Glenashley from 1982-10-01 and not before', () => {
    expect(holds(DU, GLENASHLEY, '1982-09-30')).toBe(false);
    expect(holds(DU, GLENASHLEY, '1982-10-01')).toBe(true);
  });
});
