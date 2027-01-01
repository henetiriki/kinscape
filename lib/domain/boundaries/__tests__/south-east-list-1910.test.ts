import { describe, expect, it } from 'vitest';

import type {
  Point,
  Position,
  ListRow as Row,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  areasAt,
  configShapesOf,
  holds,
  noteOf,
  pointOf,
  positionOf,
  startsOf,
  tablesOf,
  testListRows,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BUTTERWORTH,
  CALA,
  COFIMVABA,
  ELLIOTDALE,
  KWANGWANASE,
  MATATIELE,
  MIDDLEDRIFT,
  MOUNT_COKE,
  MTHATHA,
  QUMBU,
  RODE_VALLEY,
  UMZIMKULU,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

/** A place in the Imparani shape of the Tlokwa. */
const IMPARANI: Position = [-28.7, 28.1];
/** A place in the Herschel shape of the Tlokwa. */
const HERSCHEL_SHAPE: Position = [-30.8, 27.25];
/** A place in Nehemiah's ring, outside the Basotho land of 1845 and 1858. */
const NEHEMIAH: Position = [-30.45, 28.75];
/** A place in the Xesibe Country, at least 5 km from its edges. */
const XESIBE_COUNTRY: Position = [-30.83, 29.45];
/** A place in the strip of Spec D2, between the inland edge of 1865 and the south line of Mount Ayliff. */
const STRIP: Position = [-30.96, 29.5];
/** Engcobo: the test place of the Thembu land that the words leave out in 1881. */
const ENGCOBO: Position = [-31.67, 28.0];
const CALA_PLACE = positionOf(CALA);
const QUMBU_PLACE = positionOf(QUMBU);

/** The rows of the Spec table of M4.8.10. */
const ROWS: Row[] = [
  {
    changedStart: false,
    end: ['1853-09-01', 'event'],
    first: '1836-01-01',
    place: IMPARANI,
    polity: 'tlokwa',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1856-07-20',
    next: '1864-01-01',
    place: HERSCHEL_SHAPE,
    polity: 'tlokwa',
    precision: 'day',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1879-09-01',
    polity: 'tlokwa',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1858-01-01',
    next: '1858-09-29',
    place: NEHEMIAH,
    polity: 'basotho',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1858-09-29',
    next: '1865-05-01',
    polity: 'basotho',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1865-05-01',
    next: '1866-04-03',
    polity: 'basotho',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: QUMBU_PLACE,
    polity: 'basotho',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1858-08-01',
    next: '1865-01-01',
    place: positionOf(BUTTERWORTH),
    polity: 'mfengu',
    precision: 'month',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: QUMBU_PLACE,
    polity: 'mfengu',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1858-01-01',
    next: '1878-03-01',
    polity: 'gqunukhwebe',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1878-03-01',
    next: '1878-07-30',
    place: positionOf(MOUNT_COKE),
    polity: 'gqunukhwebe',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1878-07-30',
    polity: 'gqunukhwebe',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1858-01-01',
    polity: 'ngqika',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1878-01-01',
    polity: 'ndlambe',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1855-07-21',
    polity: 'swazi',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1857-04-18',
    next: '1883-06-01',
    place: positionOf(UMZIMKULU),
    polity: 'hlangweni',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: positionOf(MATATIELE),
    polity: 'hlangweni',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1857-01-01',
    next: '1878-02-28',
    polity: 'bomvana',
    precision: 'year',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1878-02-28',
    place: positionOf(ELLIOTDALE),
    polity: 'bomvana',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    end: ['1895-05-30', 'event'],
    first: '1887-07-06',
    place: positionOf(KWANGWANASE),
    polity: 'tonga',
    precision: 'day',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1878-10-28',
    polity: 'xesibe',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1881-02-01',
    next: '1882-09-01',
    polity: 'thembu',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1882-09-01',
    place: CALA_PLACE,
    polity: 'thembu',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1872-01-01',
    next: '1878-07-08',
    place: XESIBE_COUNTRY,
    polity: 'mpondo',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1878-07-08',
    next: '1878-09-04',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1878-09-04',
    next: '1878-09-30',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1878-09-30',
    next: '1881-01-01',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1881-01-01',
    next: '1886-12-09',
    place: positionOf(RODE_VALLEY),
    polity: 'mpondo',
    precision: 'year',
    startKind: 'record',
  },
  {
    changedStart: false,
    first: '1886-12-09',
    next: '1894-03-20',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1894-03-20',
    next: '1894-09-25',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: false,
    first: '1894-09-25',
    polity: 'mpondo',
    precision: 'day',
    startKind: 'event',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: QUMBU_PLACE,
    polity: 'mpondomise',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    polity: 'bhaca',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: QUMBU_PLACE,
    polity: 'hlubi',
    precision: 'month',
    startKind: 'record',
  },
  {
    changedStart: true,
    first: '1883-06-01',
    place: positionOf(MATATIELE),
    polity: 'phuthi',
    precision: 'month',
    startKind: 'record',
  },
];

/** The 20 areas of the south and east, with the works that their last note names. */
const LAST_NOTES: [string, string[]][] = [
  [
    'basotho',
    ['Native Affairs Commission 1905, p. 25', 'Dower 1902, pp. 22 and 29'],
  ],
  ['bhaca', ['Theal 1919, vol. 1, p. 196']],
  ['bomvana', ['Henkel 1903, p. 11']],
  [
    'gcaleka',
    [
      'Henkel 1903, p. 15',
      'Native Affairs Commission 1905, p. 15',
      'Dower 1902, p. 107',
    ],
  ],
  ['gqunukhwebe', ['No work of 1902 to 1905 names the group there']],
  ['hlangweni', ['Dower 1902, p. 101']],
  ['hlubi', ['Theal 1919, vol. 1, p. 163', 'Theal, vol. 5, pp. 200 and 201']],
  ['mfengu', ['Native Affairs Commission 1905, p. 89', 'Henkel 1903, p. 15']],
  ['mpondo', ['Native Affairs Commission 1905, p. 3', 'Dower 1902, p. 102']],
  ['mpondomise', ['Henkel 1903, p. 9']],
  ['ndlambe', ['Henkel 1903, p. 16']],
  ['ngqika', ['Henkel 1903, p. 15']],
  ['phuthi', ['No work of 1902 to 1905 names the group there']],
  [
    'swazi',
    ['War Office 1905, p. 85', 'Native Affairs Commission 1905, pp. 7 and 90'],
  ],
  ['taung', ['Dower 1902, pp. 29 and 115', 'War Office 1905, pp. 17 and 19']],
  ['thembu', ['Henkel 1903, p. 11', 'Native Affairs Commission 1905, p. 17']],
  ['tlokwa', ['Native Affairs Commission 1905, p. 6', 'Henkel 1903, p. 6']],
  [
    'tonga',
    ['Native Affairs Commission 1905, p. 4', 'Theal 1919, vol. 2, p. 28'],
  ],
  ['xesibe', ['Hertslet, vol. 1, pp. 169 to 171']],
  [
    'zulu',
    [
      'Native Affairs Commission 1905, pp. 18 and 21',
      'Dower 1902, pp. 103 and 108',
    ],
  ],
];

/** The id of the row of each work that a last note names, as a prefix of the name. */
const WORK_ROWS: [string, string][] = [
  ['Dower', 'dower-kokstad-1902'],
  ['Henkel', 'henkel-kaffraria-1903'],
  ['Hertslet', 'hertslet-africa'],
  ['Native Affairs Commission', 'native-affairs-commission-1905'],
  ['War Office', 'war-office-native-tribes'],
];

const GROUPS = LAST_NOTES.map(([polity]) => polity);

/** Whether `polity` holds `place` on each of `days`. */
const heldOn = (
  polity: string,
  place: Point | Position,
  days: string[]
): boolean[] =>
  days.map(day =>
    holds(polity, 'latitude' in place ? place : pointOf(place), day)
  );

describe('the areas of the south and east, 1848 to 1910', () => {
  testListRows(ROWS);

  // BND-01
  it('has 35 rows', () => {
    expect(ROWS).toHaveLength(35);
  });

  // BND-01
  it.each(ROWS)(
    'gives the note of $polity on $first a page, and the precision',
    ({ first, polity, precision }) => {
      const note = noteOf(polity, first);

      expect(note).toMatch(/\bpp?\. \d/);
      if (precision !== 'day') {
        expect(note).toContain(`The date is only the ${precision}.`);
      }
    }
  );

  // BND-10
  it('starts no shape of bomvana, gqunukhwebe, mpondo or tonga on 1871-10-27', () => {
    for (const polity of ['bomvana', 'gqunukhwebe', 'mpondo', 'tonga']) {
      expect(startsOf(AREAS, polity)).not.toContain('1871-10-27');
    }
  });

  // BND-10
  it('starts no shape of the 20 areas on 1883-01-01', () => {
    expect(GROUPS).toHaveLength(20);
    expect(
      AREAS.filter(
        ({ polity, validFrom }) =>
          GROUPS.includes(polity) && validFrom === toDay('1883-01-01')
      ).map(({ polity }) => polity)
    ).toEqual([]);
  });

  // BND-10
  it('gives the Tlokwa the Imparani shape to 1853-08-31 and the Herschel shape from 1856-07-20', () => {
    expect(heldOn('tlokwa', IMPARANI, ['1853-08-31', '1853-09-01'])).toEqual([
      true,
      false,
    ]);
    expect(
      heldOn('tlokwa', HERSCHEL_SHAPE, ['1856-07-19', '1856-07-20'])
    ).toEqual([false, true]);
  });

  // BND-10
  it("gives the Basotho Nehemiah's ring from 1858-01-01 to 1865-04-30", () => {
    expect(
      heldOn('basotho', NEHEMIAH, [
        '1857-12-31',
        '1858-01-01',
        '1865-04-30',
        '1865-05-01',
      ])
    ).toEqual([false, true, true, false]);
  });

  // BND-10
  it('gives the Gqunukhwebe Mount Coke from 1878-03-01 to 1878-07-29, and Middledrift on each day', () => {
    const days = ['1878-02-28', '1878-03-01', '1878-07-29', '1878-07-30'];

    expect(heldOn('gqunukhwebe', MOUNT_COKE, days)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(heldOn('gqunukhwebe', MIDDLEDRIFT, days)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  // BND-10
  it('gives the Bomvana Elliotdale from 1878-02-28', () => {
    expect(heldOn('bomvana', ELLIOTDALE, ['1878-02-27', '1878-02-28'])).toEqual(
      [false, true]
    );
  });

  // BND-10
  it('gives the Pondo the Xesibe Country from 1872-01-01 to 1878-07-07', () => {
    expect(
      heldOn('mpondo', XESIBE_COUNTRY, [
        '1871-12-31',
        '1872-01-01',
        '1878-07-07',
        '1878-07-08',
      ])
    ).toEqual([false, true, true, false]);
  });

  // BND-10
  it('gives the Pondo the Rode valley from 1881-01-01 to 1886-12-08', () => {
    expect(
      heldOn('mpondo', RODE_VALLEY, [
        '1880-12-31',
        '1881-01-01',
        '1886-12-08',
        '1886-12-09',
      ])
    ).toEqual([false, true, true, false]);
  });

  // BND-10
  it('gives the Pondo the strip of D2 from 1872-01-01, and it stays', () => {
    expect(
      heldOn('mpondo', STRIP, [
        '1871-12-31',
        '1872-01-01',
        '1878-07-08',
        '1881-01-01',
        '1886-12-09',
      ])
    ).toEqual([false, true, true, true, true]);
  });

  // BND-10
  it('gives the Thembu Engcobo and Cala before 1881-02-01 and from 1882-09-01, and Mthatha and Cofimvaba on each day', () => {
    const days = ['1881-01-31', '1881-02-01', '1882-08-31', '1882-09-01'];

    for (const place of [ENGCOBO, CALA_PLACE]) {
      expect(heldOn('thembu', place, days)).toEqual([true, false, false, true]);
    }
    for (const place of [MTHATHA, COFIMVABA]) {
      expect(heldOn('thembu', place, days)).toEqual([true, true, true, true]);
    }
  });

  // BND-10
  it('gives none of four areas Qumbu on 1883-05-31, and each on 1883-06-01', () => {
    for (const polity of ['hlubi', 'mfengu', 'mpondomise', 'basotho']) {
      expect(heldOn(polity, QUMBU, ['1883-05-31', '1883-06-01'])).toEqual([
        false,
        true,
      ]);
    }
  });

  // BND-10
  it('gives the Tonga Kwangwanase from 1887-07-06, with the name row and the type row', () => {
    expect(heldOn('tonga', KWANGWANASE, ['1887-07-05', '1887-07-06'])).toEqual([
      false,
      true,
    ]);
    expect(
      [...tablesOf('tonga').names, ...tablesOf('tonga').types].map(
        ([, from]) => from
      )
    ).toEqual(['1887-07-06', '1887-07-06']);
  });

  // BND-01
  it('starts the name row and the type row of hlangweni on 1857-04-18', () => {
    expect(
      [...tablesOf('hlangweni').names, ...tablesOf('hlangweni').types].map(
        ([, from]) => from
      )
    ).toEqual(['1857-04-18', '1857-04-18']);
  });

  // BND-01
  it.each(LAST_NOTES)(
    'ends the last note of %s on "no move found", with its page and its work',
    (polity, works) => {
      const last = configShapesOf([polity]).at(-1)!;

      expect(last.note).toContain('no move found');
      expect(last.note).not.toContain('11 October 1899');
      expect(last.note).not.toMatch(/\bleaf\b|\bleaves\b/);
      for (const work of works) {
        expect(last.note).toContain(work);
        for (const [name, id] of WORK_ROWS) {
          if (work.startsWith(name)) {
            expect([last.source, ...(last.cites ?? [])]).toContain(id);
          }
        }
      }
    }
  );

  // BND-01
  it('names the clans of Nelani, Izeli and Maqubo at Qumbu in the note of the Mfengu of 1883-06-01, and not Ludidi', () => {
    const note = noteOf('mfengu', '1883-06-01');

    for (const clan of ['Nelani', 'Izeli', 'Maqubo', 'Qumbu']) {
      expect(note).toContain(clan);
    }
    expect(note).not.toContain('Ludidi');
  });

  // BND-01
  it('shows a Pondo area on Mount Ayliff only from 1872-01-01 to 1878-07-07, and the Xesibe from 1878-10-28', () => {
    expect(areasAt(XESIBE_COUNTRY, '1878-07-07')).toContain('mpondo');
    expect(areasAt(XESIBE_COUNTRY, '1878-07-08')).not.toContain('mpondo');
    expect(areasAt(XESIBE_COUNTRY, '1878-10-28')).toContain('xesibe');
  });
});
