import { describe, expect, it } from 'vitest';

import type {
  ListRow,
  PlacedListRow,
  Point,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  configShapesOf,
  DATA,
  expectHoldsByDay,
  expectNoteWords,
  holds,
  itHasNoSeamStartOrUnknownKind,
  lastNoteOf,
  noteOf,
  noticeNamesOnly,
  positionOf,
  testListRows,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BAKONE_COUNTRY,
  BLOUBERG_EAST,
  BLOUBERG_WEST,
  BULTFONTEIN_HAMMANSKRAAL,
  BUSHBUCKRIDGE,
  EAST_OF_STEELPOORT,
  GIYANI,
  KANYE,
  KOLOBENG,
  LEEUWKRAAL,
  LEYDSDORP,
  LULU_MOUNTAINS,
  MABOTSA,
  MAPELA_MOUNTAIN,
  MASHASHAAN,
  MATOPO,
  MOCHUDI,
  MODJADJI,
  MOLEPOLOLE,
  MOSEGA,
  NYL_WEST,
  PALAPYE_1889,
  PILANESBERG,
  PLAIN_WEST,
  ROOSSENEKAL,
  SCHOEMANSDAL,
  SEROWE,
  SHIVASA_EAST,
  SHOKUANE,
  SHOSHONG,
  SPELONKEN,
  THABINA,
  VALTYN,
  ZEBEDIELA,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const THIRTEEN = [
  'hananwa',
  'kekana-ndebele',
  'kgatla',
  'kwena',
  'langa-ndebele',
  'lobedu',
  'ndebele',
  'ndzundza-ndebele',
  'ngwaketse',
  'ngwato',
  'pedi',
  'tsonga',
  'venda',
];

/** The four works of the Spec that are in copyright: each can stand in `cites`, and none as a `source`. */
const IN_COPYRIGHT = [
  'bergh-white-farmers-2010',
  'davison-mahashe-lobedu-2012',
  'knight-shoshong-2014',
  'mbenga-bakgatla-1996',
];

/** A row of the Spec table, with a test place and whether its first day is new or changed. */
const row = (
  polity: string,
  first: string,
  precision: ListRow['precision'],
  startKind: ListRow['startKind'],
  rest: Pick<ListRow, 'end' | 'next'>,
  place: Point,
  changedStart: boolean
): PlacedListRow => ({
  changedStart,
  first,
  place: positionOf(place),
  polity,
  precision,
  startKind,
  ...rest,
});

const until = (next: string) => ({ next });
const ENDS: Pick<ListRow, 'end'> = { end: ['1910-05-31', 'inferred'] };
const gap = (day: string, kind: 'event' | 'record') => ({
  end: [day, kind] as [string, typeof kind],
});

/** The 43 rows of the Spec table of M4.8.25. */
const ROWS: PlacedListRow[] = [
  row(
    'ngwaketse',
    '1808-01-01',
    'year',
    'record',
    gap('1832-01-01', 'record'),
    KANYE,
    true
  ),
  row('ngwaketse', '1837-11-01', 'month', 'inferred', ENDS, KANYE, false),
  row(
    'kwena',
    '1808-01-01',
    'year',
    'record',
    gap('1832-01-01', 'record'),
    SHOKUANE,
    true
  ),
  row(
    'kwena',
    '1837-11-01',
    'month',
    'inferred',
    until('1847-01-01'),
    SHOKUANE,
    false
  ),
  row(
    'kwena',
    '1847-01-01',
    'year',
    'record',
    until('1852-09-01'),
    KOLOBENG,
    true
  ),
  row('kwena', '1852-09-01', 'month', 'event', ENDS, MOLEPOLOLE, false),
  row(
    'kgatla',
    '1837-01-01',
    'year',
    'record',
    until('1843-01-01'),
    PILANESBERG,
    true
  ),
  row(
    'kgatla',
    '1843-01-01',
    'year',
    'record',
    until('1853-01-01'),
    MABOTSA,
    true
  ),
  row(
    'kgatla',
    '1853-01-01',
    'year',
    'record',
    until('1870-01-01'),
    PILANESBERG,
    false
  ),
  row('kgatla', '1870-01-01', 'year', 'record', ENDS, MOCHUDI, true),
  row(
    'ngwato',
    '1820-01-01',
    'year',
    'record',
    until('1889-01-01'),
    SHOSHONG,
    true
  ),
  row(
    'ngwato',
    '1889-01-01',
    'year',
    'record',
    until('1902-01-01'),
    PALAPYE_1889,
    true
  ),
  row('ngwato', '1902-01-01', 'year', 'record', ENDS, SEROWE, true),
  row(
    'ndebele',
    '1823-01-01',
    'year',
    'record',
    until('1832-09-01'),
    BAKONE_COUNTRY,
    true
  ),
  row(
    'ndebele',
    '1832-09-01',
    'month',
    'record',
    gap('1837-11-01', 'event'),
    MOSEGA,
    true
  ),
  row('ndebele', '1838-01-01', 'year', 'record', ENDS, MATOPO, true),
  row(
    'venda',
    '1820-01-01',
    'year',
    'record',
    until('1864-01-01'),
    SCHOEMANSDAL,
    true
  ),
  row(
    'venda',
    '1864-01-01',
    'year',
    'record',
    until('1898-01-01'),
    SHIVASA_EAST,
    true
  ),
  row(
    'venda',
    '1898-01-01',
    'year',
    'event',
    until('1904-01-01'),
    SHIVASA_EAST,
    false
  ),
  row('venda', '1904-01-01', 'year', 'event', ENDS, SHIVASA_EAST, false),
  row(
    'tsonga',
    '1836-01-01',
    'year',
    'record',
    until('1855-01-01'),
    GIYANI,
    true
  ),
  row(
    'tsonga',
    '1855-01-01',
    'year',
    'event',
    until('1860-01-01'),
    LEYDSDORP,
    true
  ),
  row(
    'tsonga',
    '1860-01-01',
    'year',
    'record',
    until('1868-01-01'),
    SPELONKEN,
    true
  ),
  row(
    'tsonga',
    '1868-01-01',
    'year',
    'event',
    until('1873-01-01'),
    MODJADJI,
    false
  ),
  row(
    'tsonga',
    '1873-01-01',
    'year',
    'event',
    until('1876-01-01'),
    THABINA,
    true
  ),
  row(
    'tsonga',
    '1876-01-01',
    'year',
    'inferred',
    until('1886-01-01'),
    LEYDSDORP,
    true
  ),
  row(
    'tsonga',
    '1886-01-01',
    'year',
    'event',
    until('1896-01-01'),
    MODJADJI,
    false
  ),
  row(
    'tsonga',
    '1896-01-01',
    'year',
    'event',
    until('1905-01-01'),
    BUSHBUCKRIDGE,
    true
  ),
  row('tsonga', '1905-01-01', 'year', 'record', ENDS, SHIVASA_EAST, true),
  row(
    'pedi',
    '1846-01-01',
    'year',
    'record',
    until('1857-11-17'),
    LULU_MOUNTAINS,
    false
  ),
  row('pedi', '1857-11-17', 'day', 'event', ENDS, LULU_MOUNTAINS, false),
  row('lobedu', '1861-01-01', 'year', 'record', ENDS, MODJADJI, true),
  row(
    'hananwa',
    '1834-01-01',
    'year',
    'record',
    until('1894-07-31'),
    BLOUBERG_WEST,
    false
  ),
  row(
    'hananwa',
    '1894-07-31',
    'day',
    'event',
    until('1900-06-01'),
    BLOUBERG_EAST,
    false
  ),
  row('hananwa', '1900-06-01', 'month', 'event', ENDS, BLOUBERG_WEST, false),
  row(
    'kekana-ndebele',
    '1836-01-01',
    'year',
    'event',
    until('1867-10-01'),
    NYL_WEST,
    true
  ),
  row(
    'kekana-ndebele',
    '1867-10-01',
    'month',
    'record',
    until('1869-02-01'),
    MAPELA_MOUNTAIN,
    true
  ),
  row(
    'kekana-ndebele',
    '1869-02-01',
    'month',
    'record',
    until('1905-01-01'),
    ZEBEDIELA,
    false
  ),
  row('kekana-ndebele', '1905-01-01', 'year', 'record', ENDS, MASHASHAAN, true),
  row(
    'langa-ndebele',
    '1854-01-01',
    'year',
    'record',
    until('1869-02-01'),
    MAPELA_MOUNTAIN,
    false
  ),
  row('langa-ndebele', '1869-02-01', 'month', 'record', ENDS, PLAIN_WEST, true),
  row(
    'ndzundza-ndebele',
    '1863-01-01',
    'year',
    'record',
    gap('1883-07-10', 'event'),
    ROOSSENEKAL,
    false
  ),
  row(
    'ndzundza-ndebele',
    '1905-01-01',
    'year',
    'record',
    ENDS,
    BULTFONTEIN_HAMMANSKRAAL,
    true
  ),
];

/** The four gaps of Spec Behaviour 4, as the polity and the last day and the next first day. */
const GAPS = new Set([
  'kwena 1832-01-01 1837-11-01',
  'ndebele 1837-11-01 1838-01-01',
  'ndzundza-ndebele 1883-07-10 1905-01-01',
  'ngwaketse 1832-01-01 1837-11-01',
]);

type Place = [string, Point, string, string[], string[]];

const PLACES: Place[] = [
  [
    'Kanye',
    KANYE,
    'ngwaketse',
    ['1808-01-01', '1831-12-31', '1837-11-01', '1910-05-30'],
    ['1807-12-31', '1832-01-01', '1837-10-31'],
  ],
  [
    'Shokuane',
    SHOKUANE,
    'kwena',
    ['1808-01-01', '1831-12-31', '1837-11-01', '1846-12-31'],
    ['1807-12-31', '1832-01-01', '1837-10-31', '1847-01-01'],
  ],
  [
    'the Kolobeng',
    KOLOBENG,
    'kwena',
    ['1847-01-01', '1852-08-31', '1910-05-30'],
    ['1846-12-31'],
  ],
  [
    'the Pilanesberg',
    PILANESBERG,
    'kgatla',
    ['1837-01-01', '1869-12-31', '1910-05-30'],
    ['1836-12-31'],
  ],
  [
    'Mabotsa',
    MABOTSA,
    'kgatla',
    ['1843-01-01', '1852-12-31'],
    ['1842-12-31', '1853-01-01'],
  ],
  ['Mochudi', MOCHUDI, 'kgatla', ['1870-01-01'], ['1869-12-31']],
  [
    'Shoshong',
    SHOSHONG,
    'ngwato',
    ['1820-01-01', '1889-01-01', '1910-05-30'],
    ['1819-12-31'],
  ],
  [
    'Palapye',
    PALAPYE_1889,
    'ngwato',
    ['1889-01-01', '1901-12-31'],
    ['1888-12-31', '1902-01-01'],
  ],
  ['Serowe', SEROWE, 'ngwato', ['1902-01-01'], ['1901-12-31']],
  [
    'the Bakone country',
    BAKONE_COUNTRY,
    'ndebele',
    ['1823-01-01', '1832-08-31'],
    ['1822-12-31', '1832-09-01'],
  ],
  [
    'Mosega',
    MOSEGA,
    'ndebele',
    ['1832-09-01', '1837-10-31'],
    ['1832-08-31', '1837-11-01'],
  ],
  ['the Matopo hills', MATOPO, 'ndebele', ['1838-01-01'], ['1837-12-31']],
  [
    'Schoemansdal',
    SCHOEMANSDAL,
    'venda',
    ['1820-01-01', '1871-10-27', '1897-12-31'],
    ['1819-12-31', '1898-01-01'],
  ],
  [
    'the east of the Shivasa district',
    SHIVASA_EAST,
    'venda',
    ['1864-01-01', '1910-05-30'],
    ['1863-12-31'],
  ],
  [
    'the east of the Shivasa district',
    SHIVASA_EAST,
    'tsonga',
    ['1905-01-01'],
    ['1904-12-31'],
  ],
  [
    'Giyani',
    GIYANI,
    'tsonga',
    ['1836-01-01', '1859-12-31'],
    ['1835-12-31', '1860-01-01'],
  ],
  [
    'Leydsdorp',
    LEYDSDORP,
    'tsonga',
    ['1855-01-01', '1867-12-31', '1876-01-01', '1910-05-30'],
    ['1854-12-31', '1868-01-01', '1875-12-31'],
  ],
  [
    'the Spelonken',
    SPELONKEN,
    'tsonga',
    ['1860-01-01', '1896-01-01', '1910-05-30'],
    ['1859-12-31'],
  ],
  [
    'Modjadji',
    MODJADJI,
    'tsonga',
    ['1860-01-01', '1873-01-01', '1910-05-30'],
    ['1859-12-31'],
  ],
  [
    'the Thabina',
    THABINA,
    'tsonga',
    ['1873-01-01', '1885-12-31'],
    ['1872-12-31', '1886-01-01'],
  ],
  ['Bushbuckridge', BUSHBUCKRIDGE, 'tsonga', ['1896-01-01'], ['1895-12-31']],
  [
    'the Lulu mountains',
    LULU_MOUNTAINS,
    'pedi',
    ['1846-01-01', '1857-11-17', '1910-05-30'],
    ['1845-12-31'],
  ],
  [
    'a place east of the Steelpoort',
    EAST_OF_STEELPOORT,
    'pedi',
    ['1857-11-16'],
    ['1857-11-17'],
  ],
  ['Modjadji', MODJADJI, 'lobedu', ['1861-01-01'], ['1860-12-31']],
  [
    'the Nyl valley',
    NYL_WEST,
    'kekana-ndebele',
    ['1836-01-01', '1869-01-31'],
    ['1835-12-31', '1869-02-01'],
  ],
  [
    "Mapela's mountain",
    MAPELA_MOUNTAIN,
    'kekana-ndebele',
    ['1867-10-01', '1869-01-31'],
    ['1867-09-30', '1869-02-01'],
  ],
  [
    "Mapela's mountain",
    MAPELA_MOUNTAIN,
    'langa-ndebele',
    ['1854-01-01', '1869-01-31'],
    ['1853-12-31', '1869-02-01'],
  ],
  [
    'the west of the plain',
    PLAIN_WEST,
    'langa-ndebele',
    ['1869-02-01'],
    ['1869-01-31'],
  ],
  [
    'Zebedela',
    ZEBEDIELA,
    'kekana-ndebele',
    ['1836-01-01', '1869-02-01', '1871-10-27', '1910-05-30'],
    [],
  ],
  [
    "Mashashaan's Location",
    MASHASHAAN,
    'kekana-ndebele',
    ['1905-01-01'],
    ['1904-12-31'],
  ],
  ['Leeuwkraal', LEEUWKRAAL, 'kekana-ndebele', ['1905-01-01'], ['1904-12-31']],
  [
    'Roossenekal',
    ROOSSENEKAL,
    'ndzundza-ndebele',
    ['1863-01-01', '1883-07-09', '1905-01-01'],
    ['1883-07-10', '1904-12-31'],
  ],
  [
    'Bultfontein',
    BULTFONTEIN_HAMMANSKRAAL,
    'ndzundza-ndebele',
    ['1905-01-01'],
    ['1904-12-31'],
  ],
];

/** The ten areas of Spec Behaviour 8 with the words of the last record that their last note holds. */
const LAST_NOTES: [string, string[]][] = [
  ['ngwaketse', ['Native Affairs Commission 1905, p. 9']],
  ['kwena', ['Native Affairs Commission 1905, p. 9']],
  ['ngwato', ['Native Affairs Commission 1905, p. 9']],
  ['ndebele', ['Native Affairs Commission 1905, p. 9']],
  ['kgatla', ['War Office 1905, p. 30']],
  ['tsonga', ['War Office 1905, pp. 65, 66 and 88']],
  ['pedi', ['War Office 1905, p. 90']],
  ['lobedu', ['War Office 1905, p. 140']],
  ['kekana-ndebele', ['War Office 1905, p. 41']],
  ['langa-ndebele', ['War Office 1905, p. 41']],
];

/** The notes of Spec Behaviour 6 and 7: the polity, the first day and the words that the note holds. */
const NOTE_WORDS: [string, string, string[]][] = [
  ['kwena', '1837-11-01', ['Lepelole', '1842', 'Livingstone, pp. 9 and 10']],
  [
    'kwena',
    '1847-01-01',
    ['Dimawe', '1851', 'Knight 2014, ch. 3', 'Theal, vol. 5, p. 309', '1849'],
  ],
  [
    'venda',
    '1864-01-01',
    ["Makhato's mountain", '1865', 'War Office 1905, p. 61'],
  ],
  [
    'tsonga',
    '1860-01-01',
    [
      'Pisang Kop',
      '1861',
      'War Office 1905, p. 64',
      'Goedewensch',
      '1864',
      'Theal, vol. 4, p. 217',
      'The War Office gives no year for the Baloyi',
      'Junod, vol. 2, p. 545',
    ],
  ],
  ['ngwaketse', '1837-11-01', ['Theal, vol. 5, p. 305', 'fled to the desert']],
  [
    'kgatla',
    '1870-01-01',
    ['April', 'Mbenga 1996, p. 42', 'September', 'Bergh 2010, p. 29'],
  ],
  [
    'ngwato',
    '1820-01-01',
    ['Pitsane Hill', '1842', 'Shoshong', '1850', 'Knight 2014, ch. 3 and 4'],
  ],
  [
    'venda',
    '1820-01-01',
    [
      'dispersed',
      'no source dates the return',
      'History and Ethnography, vol. 1, p. 61',
    ],
  ],
  [
    'tsonga',
    '1855-01-01',
    [
      'Junod dates the move of the Nkuna to 1835 to 1840',
      '(vol. 1, p. 27)',
      'no place',
    ],
  ],
  [
    'lobedu',
    '1861-01-01',
    ['1892', 'less than a tenth', 'Davison and Mahashe 2012, p. 71'],
  ],
  [
    'kekana-ndebele',
    '1869-02-01',
    ['no page dates the old fight', 'War Office 1905, p. 39'],
  ],
  ['langa-ndebele', '1869-02-01', ['Matshem', 'Mapela', 'vol. 4, p. 228']],
  [
    'kekana-ndebele',
    '1905-01-01',
    ['Leeuwkraal (p. 34)', 'probably lived', 'before 1905'],
  ],
  [
    'ndzundza-ndebele',
    '1905-01-01',
    [
      'Bultfontein near Hammanskraal (pp. 34 and 86)',
      'probably lived',
      'before 1905',
    ],
  ],
];

describe('the northern Tswana, Matabele and Transvaal areas of the List of M4.8.11', () => {
  // BND-01, BND-02
  it('has the 43 rows of the Spec table', () => {
    expect(ROWS).toHaveLength(43);
    expect(
      AREAS.filter(({ polity }) => THIRTEEN.includes(polity))
    ).toHaveLength(43);
  });

  testListRows(ROWS);

  itHasNoSeamStartOrUnknownKind(THIRTEEN, ['1847-12-17', '1871-10-27'], 42);

  // BND-01
  it('shows each area from its first day to 1910-05-30 but in the four gaps', () => {
    const found = THIRTEEN.flatMap(id => {
      const shapes = AREAS.filter(({ polity }) => polity === id).toSorted(
        (a, b) => a.validFrom - b.validFrom
      );

      return shapes.flatMap((shape, index) => {
        const to = shapes[index + 1]?.validFrom ?? toDay('1910-05-31');

        return shape.validTo === to
          ? []
          : [`${id} ${fromDay(shape.validTo!)} ${fromDay(to)}`];
      });
    });

    expect(found.toSorted()).toEqual([...GAPS].toSorted());
  });

  // BND-01
  it.each(PLACES)('gives %s and %s by day', (_name, place, polity, on, off) => {
    expectHoldsByDay(polity, place, on, off);
  });

  // BND-01
  it('keeps the Kekana ring of 1905 off Bultfontein and the Ndzundza ring off Leeuwkraal', () => {
    expect(
      holds('kekana-ndebele', BULTFONTEIN_HAMMANSKRAAL, '1910-05-30')
    ).toBe(false);
    expect(holds('ndzundza-ndebele', LEEUWKRAAL, '1910-05-30')).toBe(false);
    expect(holds('kgatla', PILANESBERG, '1850-01-01')).toBe(true);
    expect(holds('kgatla', MABOTSA, '1850-01-01')).toBe(true);
  });

  // BND-10
  it('names the Kekana and the Ndzundza before and from 1905-01-01', () => {
    expect(noticeNamesOnly(ZEBEDIELA, '1904-12-31')).toContain(
      'Batlou (Kekana Ndebele)'
    );
    expect(noticeNamesOnly(ZEBEDIELA, '1905-01-01')).toContain(
      'Kekaan (Kekana Ndebele)'
    );
    expect(noticeNamesOnly(VALTYN, '1836-01-01')).toContain(
      'Batlou (Kekana Ndebele)'
    );
    expect(noticeNamesOnly(ROOSSENEKAL, '1883-07-09')).toContain(
      'Mapoch (Ndzundza Ndebele)'
    );
    expect(noticeNamesOnly(ROOSSENEKAL, '1905-01-01')).toContain(
      'Nzunza (Ndzundza Ndebele)'
    );
  });

  // BND-10
  it.each(NOTE_WORDS)(
    'says what the Spec says in the note of %s on %s',
    (polity, from, words) => {
      expectNoteWords(polity, from, words);
    }
  );

  // BND-10
  it('gives the note of each shape the words of its precision', () => {
    for (const { note, precision } of configShapesOf(THIRTEEN)) {
      if (precision === 'year') {
        expect(note).toContain('The date is only the year.');
      }
      if (precision === 'month') {
        expect(note).toContain('The date is only the month.');
      }
    }
    expect(noteOf('ngwaketse', '1837-11-01')).not.toContain('vol. 2, p. 293');
    expect(noteOf('ngwaketse', '1837-11-01')).not.toContain('Henkel');
  });

  // BND-10
  it.each(LAST_NOTES)(
    'gives the last note of %s no seam day, a last record and "no move found"',
    (polity, words) => {
      const note = lastNoteOf(polity);

      expect(note).toContain('no move found');
      expect(note).toContain('1905');
      for (const word of words) {
        expect(note).toContain(word);
      }
      expect(note).not.toContain('11 October 1899');
    }
  );

  // NFR-08
  it('gives no shape a work in copyright as its source, and lists the six new rows', () => {
    const sources = configShapesOf(THIRTEEN).map(({ source }) => source);

    for (const id of IN_COPYRIGHT) {
      expect(sources).not.toContain(id);
      expect(DATA.sources.find(source => source.id === id)).toMatchObject({
        layer: 'Polities',
        licence: 'In copyright: cited for facts',
      });
    }
    for (const id of [
      'junod-life-of-a-tribe',
      'livingstone-missionary-travels',
    ]) {
      expect(DATA.sources.find(source => source.id === id)).toMatchObject({
        layer: 'Polities',
        licence: 'Public domain',
      });
    }
    expect(
      configShapesOf(['kwena']).find(({ from }) => from === '1847-01-01')
    ).toMatchObject({ source: 'theal-history-1795' });
    expect(
      configShapesOf(['kgatla']).map(({ source }) => source)
    ).not.toContain('mbenga-bakgatla-1996');
  });
});
