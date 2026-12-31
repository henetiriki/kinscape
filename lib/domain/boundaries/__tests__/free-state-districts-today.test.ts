import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  holds,
  noteOf,
  over,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  itPopups,
  laterDistrictSuite,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import * as POINTS from '@ks/lib/domain/boundaries/__tests__/points.ts';

const BF = 'bloemfontein-district';
const WB = 'winburg-district';
const SM = 'smithfield-district';
const HS = 'harrismith-district';

const GZ = 'government-gazette-za';
const PR = 'orc-proclamations-1902';
const ZA = 'za-acts-1993-2009';

const DISTRICT = 'District';
const PROVINCE = 'Province';
const COUNTRY = 'Country';
const OFS = ['Orange Free State', PROVINCE];
const FS = ['Free State', PROVINCE];
const UNION = ['Union of South Africa', COUNTRY];
const REPUBLIC = ['Republic of South Africa', COUNTRY];

/** The places of `points.ts`; its lists of ids are left out. */
const PLACES: Record<string, Point> = Object.fromEntries(
  Object.entries(POINTS).filter(
    (entry): entry is [string, Point] => !Array.isArray(entry[1])
  )
);

/** Each shape of the plan of M4.6.10, "The Free State": the district, the first day, the precision and source of the day, a place inside the shape, one outside it, and the confidence. Each line comes from words that the build cannot place, so each row is `low`. */
const ROWS = rowsFrom(
  `
BF 1910-05-31 day PR BLOEMFONTEIN EDENBURG low
BF 1921-11-18 day GZ BLOEMFONTEIN REDDERSBURG low
BF 1927-03-01 day GZ BLOEMFONTEIN BRANDFORT low
BF 1928-08-17 day GZ BLOEMFONTEIN DEWETSDORP low
BF 1972-01-01 day GZ BLOEMFONTEIN BRANDFORT low
BF 1983-09-02 day GZ BLOEMFONTEIN THABA_NCHU low
BF 1994-04-27 day ZA BLOEMFONTEIN BOTSHABELO low
BF 2022-04-01 day GZ BOTSHABELO BRANDFORT low
WB 1910-05-31 day PR WINBURG SENEKAL low
WB 1927-03-01 day GZ WINBURG BRANDFORT low
WB 1938-05-27 day GZ WINBURG VENTERSBURG low
WB 1946-07-26 day GZ WINBURG VENTERSBURG low
WB 1949-01-21 day GZ WINBURG CLOCOLAN low
WB 1954-04-01 day GZ WINBURG THEUNISSEN low
WB 1972-01-01 day GZ WINBURG EXCELSIOR low
WB 1994-04-27 day ZA WINBURG THEUNISSEN low
SM 1910-05-31 day PR SMITHFIELD EDENBURG low
SM 1928-08-17 day GZ SMITHFIELD DEWETSDORP low
SM 1994-04-27 day ZA SMITHFIELD ROUXVILLE low
HS 1910-05-31 day PR HARRISMITH VREDE low
HS 1925-06-15 day GZ HARRISMITH REITZ low
HS 1972-01-01 day GZ HARRISMITH PHUTHADITJHABA low
HS 1994-04-27 day ZA HARRISMITH PHUTHADITJHABA low
`,
  PLACES,
  { BF, GZ, HS, PR, SM, WB, ZA }
);

const DISTRICTS = [BF, WB, SM, HS];

/** The case of a popup: the district row is left out where the district has ended. */
const popup = (
  town: string,
  place: string,
  day: string,
  district: string | undefined,
  province: string[],
  country: string[]
): [string, Point, string, string[][]] => [
  town,
  PLACES[place]!,
  day,
  [
    ...(district === undefined ? [] : [[district, DISTRICT]]),
    province,
    country,
  ],
];

const LAST = '2022-04-01';

describe('the first districts of the Free State from 1910-05-31', () => {
  laterDistrictSuite({
    areas: { [BF]: 11_398, [HS]: 8174, [SM]: 3784, [WB]: 9606 },
    districts: DISTRICTS,
    lastDays: { [BF]: null, [HS]: LAST, [SM]: LAST, [WB]: LAST },
    rows: ROWS,
  });

  itPopups([
    popup(
      'Bloemfontein',
      'BLOEMFONTEIN',
      '1910-05-31',
      'Bloemfontein',
      OFS,
      UNION
    ),
    popup(
      'Bloemfontein',
      'BLOEMFONTEIN',
      '1994-04-26',
      'Bloemfontein',
      OFS,
      REPUBLIC
    ),
    popup(
      'Bloemfontein',
      'BLOEMFONTEIN',
      '2022-03-31',
      'Bloemfontein',
      FS,
      REPUBLIC
    ),
    popup(
      'Bloemfontein',
      'BLOEMFONTEIN',
      '2026-12-31',
      'Mangaung',
      FS,
      REPUBLIC
    ),
    popup('Winburg', 'WINBURG', '1910-05-31', 'Winburg', OFS, UNION),
    popup('Winburg', 'WINBURG', '2022-03-31', 'Winburg', FS, REPUBLIC),
    popup('Winburg', 'WINBURG', '2022-04-01', undefined, FS, REPUBLIC),
    popup('Smithfield', 'SMITHFIELD', '1910-05-31', 'Smithfield', OFS, UNION),
    popup('Smithfield', 'SMITHFIELD', '2022-03-31', 'Smithfield', FS, REPUBLIC),
    popup('Smithfield', 'SMITHFIELD', '2022-04-01', undefined, FS, REPUBLIC),
    popup('Harrismith', 'HARRISMITH', '1910-05-31', 'Harrismith', OFS, UNION),
    popup('Harrismith', 'HARRISMITH', '2022-03-31', 'Harrismith', FS, REPUBLIC),
    popup('Harrismith', 'HARRISMITH', '2022-04-01', undefined, FS, REPUBLIC),
    [
      'Boshof',
      POINTS.BOSHOF,
      '1902-06-19',
      [
        ['Winburg', DISTRICT],
        ['Orange River Colony', 'Colony'],
      ],
    ],
    [
      'Boshof',
      POINTS.BOSHOF,
      '1902-06-20',
      [
        ['Winburg', DISTRICT],
        ['Orange River Colony', 'Colony'],
      ],
    ],
    ['Boshof', POINTS.BOSHOF, '1910-05-31', [OFS, UNION]],
  ]);

  // NFR-08
  it('cites the municipal outline of `hdx-cod-ab-zaf` in the note of the shape of Bloemfontein on 2022-04-01', () => {
    expect(noteOf(BF, '2022-04-01')).toContain('hdx-cod-ab-zaf');
  });

  // BND-02
  it('keeps the lines of Harrismith from 1910-05-30 to 1910-05-31, and draws the other three districts again', () => {
    expect(configOf(HS, '1910-05-31').lines).toEqual(
      configOf(HS, '1902-06-20').lines
    );

    for (const polity of [BF, SM, WB]) {
      expect(configOf(polity, '1910-05-31').lines, polity).not.toEqual(
        configOf(polity, '1902-06-20').lines
      );
    }
  });

  // BND-02, PIN-05
  it('gives a residence at Bloemfontein from 1900 to 1950 one district row with the days of the whole residence', () => {
    const parts = over(
      [POINTS.BLOEMFONTEIN.latitude, POINTS.BLOEMFONTEIN.longitude],
      '1900-01-01',
      '1950-01-01'
    );

    expect(parts.map(({ rows }) => rows[0])).toEqual(
      Array(parts.length).fill(['Bloemfontein', 'district'])
    );
    expect(parts[0].from).toBe('1900-01-01');
    expect(parts.at(-1)!.to).toBe('1950-01-01');
  });

  // BND-01
  it('takes the west part of Winburg to the District of Brandfort on 1927-03-01 and not before', () => {
    const west = { latitude: -28.5, longitude: 26.4 };

    expect(holds(WB, west, '1927-02-28')).toBe(true);
    expect(holds(WB, west, '1927-03-01')).toBe(false);
  });

  // BND-01
  it('takes the north-west corner of Harrismith to the District of Reitz on 1925-06-15 and not before', () => {
    const corner = { latitude: -27.78, longitude: 28.75 };

    expect(holds(HS, corner, '1925-06-14')).toBe(true);
    expect(holds(HS, corner, '1925-06-15')).toBe(false);
  });

  // BND-01
  it('takes the Witsieshoek reserve from Harrismith on 1972-01-01 and not before', () => {
    expect(holds(HS, POINTS.PHUTHADITJHABA, '1971-12-31')).toBe(true);
    expect(holds(HS, PLACES.PHUTHADITJHABA, '1972-01-01')).toBe(false);
  });
});
