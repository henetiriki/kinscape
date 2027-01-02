import { describe, expect, it } from 'vitest';

import type {
  ListRow,
  Point,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  DATA,
  expectAreaRow,
  holds,
  noteOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARKLY_WEST,
  BEERSHEBA,
  BETHULIE,
  CAMPBELL,
  DITHAKONG,
  KANYE,
  KUNANA,
  KURRECHANE,
  KURUMAN,
  LOTLAKANA,
  MAHIKENG,
  MAKWASI,
  MOSEGA,
  PLATBERG_ON_VAAL,
  POLFONTEIN,
  POTCHEFSTROOM,
  SETLAGOLI,
  TAUNG,
  THABA_NCHU,
  TURREEHEY,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

const FOUR = ['hurutshe', 'rolong', 'tlhaping', 'tlharo'];

const row = (
  polity: string,
  first: string,
  precision: ListRow['precision'],
  startKind: ListRow['startKind'],
  next: string
): ListRow => ({ first, next, polity, precision, startKind });

const last = (
  polity: string,
  first: string,
  precision: ListRow['precision'],
  startKind: ListRow['startKind']
): ListRow => ({
  end: ['1910-05-31', 'inferred'],
  first,
  polity,
  precision,
  startKind,
});

/** The 28 rows of the Spec table of M4.8.24. */
const ROWS: ListRow[] = [
  row('rolong', '1775-01-01', 'year', 'record', '1791-01-01'),
  row('rolong', '1791-01-01', 'year', 'inferred', '1823-01-01'),
  row('rolong', '1823-01-01', 'year', 'event', '1826-01-01'),
  row('rolong', '1826-01-01', 'year', 'event', '1833-12-01'),
  row('rolong', '1833-12-01', 'month', 'event', '1841-01-01'),
  row('rolong', '1841-01-01', 'year', 'event', '1848-01-01'),
  row('rolong', '1848-01-01', 'year', 'event', '1854-01-01'),
  row('rolong', '1854-01-01', 'year', 'event', '1874-01-01'),
  row('rolong', '1874-01-01', 'year', 'record', '1875-01-01'),
  row('rolong', '1875-01-01', 'year', 'event', '1880-04-27'),
  row('rolong', '1880-04-27', 'day', 'record', '1881-10-01'),
  last('rolong', '1881-10-01', 'month', 'event'),
  row('tlhaping', '1785-01-01', 'year', 'record', '1833-01-01'),
  row('tlhaping', '1833-01-01', 'year', 'event', '1836-01-01'),
  row('tlhaping', '1836-01-01', 'year', 'record', '1853-07-12'),
  row('tlhaping', '1853-07-12', 'day', 'record', '1858-01-01'),
  row('tlhaping', '1858-01-01', 'year', 'record', '1860-01-01'),
  row('tlhaping', '1860-01-01', 'year', 'event', '1870-08-25'),
  row('tlhaping', '1870-08-25', 'day', 'record', '1878-01-01'),
  last('tlhaping', '1878-01-01', 'year', 'event'),
  row('hurutshe', '1820-05-04', 'day', 'record', '1832-09-01'),
  row('hurutshe', '1832-09-01', 'month', 'record', '1835-01-01'),
  row('hurutshe', '1835-01-01', 'year', 'event', '1837-11-01'),
  row('hurutshe', '1837-11-01', 'month', 'record', '1862-06-01'),
  row('hurutshe', '1862-06-01', 'month', 'event', '1877-01-01'),
  last('hurutshe', '1877-01-01', 'year', 'record'),
  row('tlharo', '1820-06-01', 'month', 'record', '1878-01-01'),
  last('tlharo', '1878-01-01', 'year', 'record'),
];

type Place = [string, Point, string, string[], string[]];

const PLACES: Place[] = [
  [
    'Kunana',
    KUNANA,
    'rolong',
    [
      '1790-12-31',
      '1791-01-01',
      '1833-11-30',
      '1848-01-01',
      '1874-01-01',
      '1910-05-30',
    ],
    ['1833-12-01', '1847-12-31'],
  ],
  [
    'the Setlagoli',
    SETLAGOLI,
    'rolong',
    ['1833-11-30', '1874-01-01'],
    ['1833-12-01', '1873-12-31'],
  ],
  [
    'Taung',
    TAUNG,
    'rolong',
    ['1790-12-31', '1848-01-01', '1873-12-31'],
    ['1791-01-01', '1847-12-31', '1874-01-01'],
  ],
  [
    'Makwasi',
    MAKWASI,
    'rolong',
    ['1823-01-01', '1825-12-31'],
    ['1822-12-31', '1826-01-01'],
  ],
  [
    'Platberg on the Vaal',
    PLATBERG_ON_VAAL,
    'rolong',
    ['1826-01-01', '1833-11-30'],
    ['1825-12-31', '1833-12-01'],
  ],
  ['Thaba Nchu', THABA_NCHU, 'rolong', ['1833-12-01'], ['1833-11-30']],
  [
    'Potchefstroom',
    POTCHEFSTROOM,
    'rolong',
    ['1841-01-01', '1850-01-01', '1874-12-31'],
    ['1840-12-31', '1875-01-01'],
  ],
  [
    'Lotlakana',
    LOTLAKANA,
    'rolong',
    ['1848-01-01', '1860-01-01', '1873-12-31', '1874-01-01'],
    ['1847-12-31'],
  ],
  [
    'Kanye',
    KANYE,
    'rolong',
    ['1854-01-01', '1880-04-26'],
    ['1853-12-31', '1880-04-27'],
  ],
  ['Polfontein', POLFONTEIN, 'rolong', ['1875-01-01'], ['1874-12-31']],
  ['Mahikeng', MAHIKENG, 'rolong', ['1881-10-01'], ['1881-09-30']],
  ['Dithakong', DITHAKONG, 'tlhaping', ['1835-12-31'], ['1836-01-01']],
  [
    'Bethulie',
    BETHULIE,
    'tlhaping',
    ['1833-01-01', '1859-12-31'],
    ['1832-12-31', '1860-01-01'],
  ],
  [
    'Taung',
    TAUNG,
    'tlhaping',
    ['1833-01-01', '1858-01-01', '1870-08-25', '1878-01-01'],
    ['1832-12-31'],
  ],
  [
    'Kuruman',
    KURUMAN,
    'tlhaping',
    ['1817-06-01', '1836-01-01', '1853-07-11', '1878-01-01'],
    ['1853-07-12', '1877-12-31'],
  ],
  [
    'Barkly West',
    BARKLY_WEST,
    'tlhaping',
    ['1836-01-01', '1858-01-01', '1877-12-31'],
    ['1835-12-31', '1878-01-01'],
  ],
  [
    'Campbell',
    CAMPBELL,
    'tlhaping',
    ['1870-08-25', '1877-12-31'],
    ['1859-10-08', '1870-08-24', '1878-01-01'],
  ],
  [
    'Kurrechane',
    KURRECHANE,
    'hurutshe',
    ['1820-05-04', '1832-08-31', '1837-11-01', '1876-12-31'],
    ['1820-05-03', '1832-09-01', '1837-10-31', '1877-01-01'],
  ],
  [
    'Mosega',
    MOSEGA,
    'hurutshe',
    ['1820-05-04', '1832-09-01', '1837-11-01', '1877-01-01'],
    ['1820-05-03'],
  ],
  [
    'Beersheba',
    BEERSHEBA,
    'hurutshe',
    ['1835-01-01', '1862-05-31'],
    ['1834-12-31', '1862-06-01'],
  ],
  [
    'Turreehey',
    TURREEHEY,
    'tlharo',
    ['1820-06-01', '1877-12-31'],
    ['1820-05-31', '1878-01-01'],
  ],
  ['Kuruman', KURUMAN, 'tlharo', ['1878-01-01'], ['1877-12-31']],
];

/** The shapes of the config of a Polity, with their notes. */
const shapesOf = (polity: string) =>
  readConfigs('.').find(config => config.polity === polity)!.shapes;

const lastOf = (polity: string) => shapesOf(polity).at(-1)!.note!;

describe('the Rolong, Tlhaping, Hurutshe and Tlharo areas of the List of M4.8.11', () => {
  // BND-01, BND-02
  it('has the 28 rows of the Spec table', () => {
    expect(ROWS).toHaveLength(28);
    expect(AREAS.filter(({ polity }) => FOUR.includes(polity))).toHaveLength(
      28
    );
  });

  // BND-01, BND-02
  it.each(ROWS)(
    'gives $polity on $first its precision, start kind, end day, end kind and low confidence',
    expectAreaRow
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
    for (const { endKind, polity, startKind, validFrom } of AREAS.filter(
      ({ polity }) => FOUR.includes(polity)
    )) {
      expect(startKind, `${polity} ${validFrom}`).not.toBe('unknown');
      expect(endKind, `${polity} ${validFrom}`).not.toBe('unknown');
    }
  });

  // BND-01
  it.each(FOUR)('shows %s from its first day to 1910-05-30 with no gap', id => {
    const shapes = AREAS.filter(({ polity }) => polity === id).toSorted(
      (a, b) => a.validFrom - b.validFrom
    );

    for (const [index, shape] of shapes.entries()) {
      const next = shapes[index + 1];

      expect(shape.validTo, `${id} ${shape.validFrom}`).toBe(
        next === undefined ? toDay('1910-05-31') : next.validFrom
      );
    }
  });

  // BND-01
  it.each(PLACES)('gives %s and %s by day', (_name, place, polity, on, off) => {
    for (const day of on) {
      expect(holds(polity, place, day), `${polity} on ${day}`).toBe(true);
    }
    for (const day of off) {
      expect(holds(polity, place, day), `${polity} on ${day}`).toBe(false);
    }
  });

  // BND-10
  it.each([
    [
      'rolong',
      '1791-01-01',
      [
        'Makrakka',
        '1813',
        'pp. 259 and 296',
        'Mashow',
        '24 April 1820',
        'p. 171',
        'Pitsane',
        '1824',
        'p. 413',
        'Lithako',
        '1801',
        'pp. 88 and 89',
        'gives the day of the move to the Molopo',
      ],
    ],
    [
      'rolong',
      '1848-01-01',
      ['Setlagoli', 'Gontse', 'Taung', '1871', 'p. 405'],
    ],
    [
      'rolong',
      '1880-04-27',
      ['Sehuba', 'Kunana', 'Morokwane', 'Pitsani', '27 April 1880', 'p. 145'],
    ],
    ['tlhaping', '1785-01-01', ['Kuruman river', 'June 1817', 'p. 165']],
    ['hurutshe', '1862-06-01', ['Mohilo', '15 November 1870', 'p. 378']],
  ])(
    'names the place, its date and its page in the note of %s on %s',
    (polity, from, words) => {
      for (const word of words) {
        expect(noteOf(polity, from)).toContain(word);
      }
    }
  );

  // BND-10
  it('says in the notes what Behaviour 7 says', () => {
    expect(noteOf('tlhaping', '1833-01-01')).toContain(
      'No page dates the move to Taung'
    );
    expect(noteOf('tlhaping', '1870-08-25')).toContain('is a claim');
    expect(noteOf('hurutshe', '1837-11-01')).not.toContain('Mabotsa');
    expect(noteOf('hurutshe', '1862-06-01')).toContain('23 March 1858');
    expect(noteOf('hurutshe', '1877-01-01')).toContain(
      'gives no year for the grant'
    );
    for (const from of ['1832-09-01', '1835-01-01']) {
      expect(noteOf('hurutshe', from)).toContain(
        'Hurutshe and the Matabele both show at Mosega'
      );
    }
    expect(noteOf('rolong', '1775-01-01')).not.toContain('A gap follows');
  });

  // BND-10
  it('ends the note of each precision with the words of its precision', () => {
    for (const polity of FOUR) {
      for (const { note, precision } of shapesOf(polity)) {
        if (precision === 'year') {
          expect(note).toContain('The date is only the year.');
        }
        if (precision === 'month') {
          expect(note).toContain('The date is only the month.');
        }
      }
    }
  });

  // BND-10
  it('gives the last note of each area no seam day, a last record and "no move found"', () => {
    for (const polity of FOUR) {
      const note = lastOf(polity);

      expect(note).toContain('no move found');
      expect(note).not.toMatch(/11 October 1899|leaf|leaves/);
    }
    expect(lastOf('rolong')).toContain('War Office 1905, p. 18');
    expect(lastOf('rolong')).toContain('Native Affairs Commission 1905, p. 21');
    expect(lastOf('rolong')).toContain('Potchefstroom');
    expect(lastOf('tlhaping')).toContain('p. 158');
    expect(lastOf('tlhaping')).toContain('1884');
    expect(lastOf('tlhaping')).not.toMatch(/Henkel|Dower/);
    expect(lastOf('hurutshe')).toContain('War Office 1905, p. 19');
    expect(lastOf('tlharo')).toContain('p. 145');
    expect(lastOf('tlharo')).toContain('1880');
    expect(lastOf('tlharo')).not.toMatch(
      /Henkel|Dower|Native Affairs Commission/
    );
  });

  // NFR-08
  it('lists the two new source rows, in public domain', () => {
    for (const id of ['campbell-travels-1822', 'moffat-missionary-labours']) {
      expect(DATA.sources.find(source => source.id === id)).toMatchObject({
        layer: 'Polities',
        licence: 'Public domain',
      });
    }
  });
});
