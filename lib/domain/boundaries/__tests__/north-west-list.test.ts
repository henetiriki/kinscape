import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Kind as BoundaryKind } from '@ks/lib/domain/boundaries/types.ts';
import type { Precision } from '@ks/lib/domain/map/types.ts';

import {
  AREAS,
  areaVersionOf,
  configOf,
  holds,
  noteOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  AMEIB,
  BARKLY_WEST,
  BRANDFORT,
  CAMPBELL,
  FRANZFONTEIN,
  GIBEON,
  GOBABIS,
  KENHARDT,
  MALAPEETZEE,
  MATATIELE,
  MERUMETSU,
  OKAHANDJA,
  RIET_LAND,
  SCHWEIZER_RENEKE,
  UPINGTON,
  WINDHOEK,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

type Kind = Exclude<BoundaryKind, 'unknown'>;

type Row = {
  /** The end day of a shape that ends the area, with its end kind. */
  end?: [string, Kind];
  first: string;
  /** The first day of the next shape, which starts on the end day of this one. */
  next?: string;
  polity: string;
  precision: Precision;
  startKind: Kind;
};

const FOUR = ['great-namaqua', 'griqua', 'koranna', 'little-namaqua'];

/** The 25 rows of the Spec table of M4.8.12. */
const ROWS: Row[] = [
  {
    first: '1775-01-01',
    next: '1813-07-01',
    polity: 'koranna',
    precision: 'year',
    startKind: 'event',
  },
  {
    first: '1813-07-01',
    next: '1833-12-01',
    polity: 'koranna',
    precision: 'month',
    startKind: 'record',
  },
  {
    first: '1833-12-01',
    next: '1849-12-18',
    polity: 'koranna',
    precision: 'month',
    startKind: 'event',
  },
  {
    first: '1849-12-18',
    next: '1853-10-01',
    polity: 'koranna',
    precision: 'day',
    startKind: 'event',
  },
  {
    first: '1853-10-01',
    next: '1860-01-01',
    polity: 'koranna',
    precision: 'month',
    startKind: 'record',
  },
  {
    first: '1860-01-01',
    next: '1862-01-01',
    polity: 'koranna',
    precision: 'year',
    startKind: 'record',
  },
  {
    first: '1862-01-01',
    next: '1869-02-19',
    polity: 'koranna',
    precision: 'year',
    startKind: 'record',
  },
  {
    first: '1869-02-19',
    next: '1873-07-17',
    polity: 'koranna',
    precision: 'day',
    startKind: 'record',
  },
  {
    first: '1873-07-17',
    next: '1878-06-11',
    polity: 'koranna',
    precision: 'day',
    startKind: 'event',
  },
  {
    first: '1878-06-11',
    next: '1879-01-01',
    polity: 'koranna',
    precision: 'day',
    startKind: 'record',
  },
  {
    first: '1879-01-01',
    next: '1879-07-01',
    polity: 'koranna',
    precision: 'year',
    startKind: 'record',
  },
  {
    end: ['1885-12-02', 'event'],
    first: '1879-07-01',
    polity: 'koranna',
    precision: 'day',
    startKind: 'event',
  },
  {
    first: '1826-01-01',
    next: '1861-12-26',
    polity: 'griqua',
    precision: 'year',
    startKind: 'event',
  },
  {
    first: '1862-12-26',
    next: '1863-01-01',
    polity: 'griqua',
    precision: 'day',
    startKind: 'record',
  },
  {
    end: ['1910-05-31', 'inferred'],
    first: '1869-03-01',
    polity: 'griqua',
    precision: 'month',
    startKind: 'record',
  },
  {
    first: '1840-01-01',
    next: '1860-01-01',
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'event',
  },
  {
    first: '1860-01-01',
    next: '1870-09-23',
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'record',
  },
  {
    first: '1870-09-23',
    next: '1880-08-23',
    polity: 'great-namaqua',
    precision: 'day',
    startKind: 'event',
  },
  {
    first: '1880-08-23',
    next: '1885-01-01',
    polity: 'great-namaqua',
    precision: 'day',
    startKind: 'record',
  },
  {
    first: '1885-01-01',
    next: '1896-04-06',
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'record',
  },
  {
    first: '1896-04-06',
    next: '1898-03-01',
    polity: 'great-namaqua',
    precision: 'day',
    startKind: 'event',
  },
  {
    first: '1898-03-01',
    next: '1906-01-01',
    polity: 'great-namaqua',
    precision: 'month',
    startKind: 'event',
  },
  {
    first: '1906-01-01',
    next: '1907-01-01',
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'event',
  },
  {
    end: ['1910-05-31', 'inferred'],
    first: '1907-01-01',
    polity: 'great-namaqua',
    precision: 'year',
    startKind: 'event',
  },
  {
    end: ['1910-05-31', 'inferred'],
    first: '1652-04-06',
    polity: 'little-namaqua',
    precision: 'day',
    startKind: 'inferred',
  },
];

/** A place, the Polity, and the days on which the map gives it (`on`) and does not (`off`). */
const PLACES: [string, Point, string, string[], string[]][] = [
  [
    'Malapeetzee',
    MALAPEETZEE,
    'koranna',
    ['1813-07-01', '1849-12-17'],
    ['1813-06-30', '1849-12-18'],
  ],
  [
    'Merumetsu',
    MERUMETSU,
    'koranna',
    ['1833-12-01', '1853-09-30'],
    ['1833-11-30', '1853-10-01'],
  ],
  [
    'Upington',
    UPINGTON,
    'koranna',
    ['1775-01-01', '1849-12-18', '1860-01-01', '1862-01-01', '1879-06-30'],
    ['1879-07-01'],
  ],
  [
    'Kenhardt',
    KENHARDT,
    'koranna',
    ['1862-01-01', '1879-06-30'],
    ['1861-12-31', '1879-07-01'],
  ],
  [
    'Barkly West',
    BARKLY_WEST,
    'koranna',
    ['1859-12-31', '1869-02-19', '1873-07-17', '1878-12-31'],
    ['1860-01-01', '1869-02-18', '1879-01-01'],
  ],
  ['the Riet land', RIET_LAND, 'koranna', ['1859-12-31'], ['1860-01-01']],
  [
    'Schweizer-Reneke',
    SCHWEIZER_RENEKE,
    'koranna',
    ['1878-06-11', '1885-12-01'],
    ['1878-06-10', '1885-12-02'],
  ],
  ['Campbell', CAMPBELL, 'griqua', ['1862-12-25'], ['1862-12-26']],
  ['Matatiele', MATATIELE, 'griqua', ['1869-03-01'], ['1869-02-28']],
  [
    'Okahandja',
    OKAHANDJA,
    'great-namaqua',
    ['1840-01-01', '1870-09-22'],
    ['1839-12-31', '1870-09-23'],
  ],
  [
    'Windhoek',
    WINDHOEK,
    'great-namaqua',
    ['1860-01-01', '1880-08-22'],
    ['1859-12-31', '1880-08-23'],
  ],
  ['Gibeon', GIBEON, 'great-namaqua', ['1860-01-01'], ['1859-12-31']],
  [
    'Ameib',
    AMEIB,
    'great-namaqua',
    ['1870-09-22', '1870-09-23', '1880-08-23', '1884-12-31'],
    ['1885-01-01'],
  ],
  [
    'Franzfontein',
    FRANZFONTEIN,
    'great-namaqua',
    ['1885-01-01', '1898-02-28'],
    ['1884-12-31', '1898-03-01'],
  ],
  [
    'Gobabis',
    GOBABIS,
    'great-namaqua',
    ['1896-04-05'],
    ['1896-04-06', '1906-01-01', '1907-01-01'],
  ],
];

const ALL_DAYS = [
  '1679-01-01',
  '1775-01-01',
  '1813-07-01',
  '1849-12-18',
  '1860-01-01',
  '1879-06-30',
  '1879-07-01',
  '1885-12-01',
];

/** The shapes of the config of a Polity, with their notes. */
const shapesOf = (polity: string) =>
  readConfigs('.').find(config => config.polity === polity)!.shapes;

const lastOf = (polity: string) => shapesOf(polity).at(-1)!.note!;

describe('the Koranna, Griqua, Great Namaqua and Little Namaqua areas of the List of M4.8.11', () => {
  // BND-01, BND-02
  it('has the 25 rows of the Spec table', () => {
    expect(ROWS).toHaveLength(25);
  });

  // BND-01, BND-02
  it.each(ROWS)(
    'gives $polity on $first its precision, start kind, end day, end kind and low confidence',
    ({ end, first, next, polity, precision, startKind }) => {
      const ends =
        end === undefined ? {} : { endKind: end[1], validTo: toDay(end[0]) };
      const joins =
        next === undefined ? {} : { endKind: null, validTo: toDay(next) };

      expect(configOf(polity, first).precision).toBe(precision);
      expect(areaVersionOf(polity, first)).toMatchObject({
        confidence: 'low',
        startKind,
        ...ends,
        ...joins,
      });
    }
  );

  // BND-01
  it.each(['1847-12-17', '1871-10-27'])(
    'starts no shape of the four areas on %s',
    day => {
      for (const polity of FOUR) {
        expect(
          shapesOf(polity).map(({ from }) => from),
          polity
        ).not.toContain(day);
      }
    }
  );

  // BND-02
  it('gives no shape of the four areas the start kind or the end kind `unknown`', () => {
    const areas = AREAS.filter(({ polity }) => FOUR.includes(polity));

    expect(areas.length).toBeGreaterThan(25);
    for (const { endKind, polity, startKind, validFrom } of areas) {
      expect(startKind, `${polity} ${validFrom}`).not.toBe('unknown');
      expect(endKind, `${polity} ${validFrom}`).not.toBe('unknown');
    }
  });

  // BND-01
  it.each(PLACES)('gives %s by day', (_name, place, polity, on, off) => {
    for (const day of on) {
      expect(holds(polity, place, day), `${polity} on ${day}`).toBe(true);
    }
    for (const day of off) {
      expect(holds(polity, place, day), `${polity} on ${day}`).toBe(false);
    }
  });

  // BND-01
  it('gives the Koranna at Brandfort on no date', () => {
    for (const day of ALL_DAYS) {
      expect(holds('koranna', BRANDFORT, day), day).toBe(false);
    }
  });

  // BND-10
  it.each([
    ['koranna', '1849-12-18', ['Riet land', 'December 1835', 'p. 281']],
    ['koranna', '1869-02-19', ['islands of the Orange', 'May 1869', 'pp. 98']],
    ['koranna', '1873-07-17', ['Hay', 'p. 279']],
    ['great-namaqua', '1741-01-01', ['Bethany', '1814', 'p. 317']],
    ['great-namaqua', '1860-01-01', ['Bokberg', '1865', 'p. 321']],
  ])(
    'names the place, its date and its page in the note of %s on %s',
    (polity, from, words) => {
      for (const word of words) {
        expect(noteOf(polity, from)).toContain(word);
      }
    }
  );

  // BND-10
  it('gives the last notes of griqua and little-namaqua no seam day, a last record and "no move found"', () => {
    for (const polity of ['griqua', 'little-namaqua']) {
      const note = lastOf(polity);

      expect(note).toContain('no move found');
      expect(note).not.toMatch(/11 October 1899|leaf|leaves/);
    }
    expect(lastOf('griqua')).toContain('2,528 Griqua');
    expect(lastOf('griqua')).toContain('has no printed page');
    expect(lastOf('griqua')).toContain('p. 123');
    expect(lastOf('little-namaqua')).toContain('p. 259');
    expect(lastOf('little-namaqua')).not.toContain('p. 97');
  });

  // BND-10
  it('puts the loan of Windhoek in Theal, vol. 5, p. 325, and says no more that no source ends Gobabis or the Bokberg', () => {
    expect(noteOf('great-namaqua', '1870-09-23')).toContain('vol. 5, p. 325');
    expect(noteOf('great-namaqua', '1880-08-23')).not.toContain('Leutwein');
    for (const { note } of shapesOf('great-namaqua')) {
      expect(note ?? '').not.toMatch(/[Nn]o source ends[^.]*(Gobabis|Bokberg)/);
      expect(note ?? '').not.toContain('Leutwein 1908, pp. 449 and 450');
    }
  });
});
