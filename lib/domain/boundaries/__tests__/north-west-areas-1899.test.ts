import { describe, expect, it } from 'vitest';

import type {
  AreaRow,
  Point,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  configOf,
  drawnOf,
  expectDrawnFromFirstDay,
  expectHoldsOnNotOff,
  expectRowHolds,
  expectRowsDocumented,
  GRIQUATOWN as GRIQUATOWN_POSITION,
  noticeNames,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BARBERTON,
  BARKLY_WEST,
  BLOUBERG_EAST,
  BLOUBERG_WEST,
  BUSHBUCKRIDGE,
  CAMPBELL,
  DELPORTSHOOP,
  DINOKANA,
  DITHAKONG,
  GIBEON,
  GIYANI,
  GOBABIS,
  GOEDEWENSCH,
  GROOT_MARICO,
  HANGLIP,
  HEUNINGVLEI,
  KANYE,
  KENHARDT,
  KOKSTAD,
  KUNANA,
  KURUMAN,
  LETSITELE,
  LOUIS_TRICHARDT,
  MAHIKENG,
  MAKAPANS_GAT,
  MAPELA_MOUNTAIN,
  MAPELA_VILLAGE,
  MATATIELE,
  MIDDELBURG,
  MOCHUDI,
  MODJADJI,
  MOLEPOLOLE,
  PILANESBERG,
  POLFONTEIN,
  POLOKWANE,
  POTCHEFSTROOM,
  ROOSSENEKAL,
  RUSTENBURG,
  SCHWEIZER_RENEKE,
  SHOSHONG,
  SINTHUMULE,
  TAUNG,
  THABA_NCHU,
  THABINA,
  THOHOYANDOU,
  UPINGTON,
  VALTYN,
  VRYBURG,
  WALVIS_BAY,
  WINDHOEK,
  ZEBEDIELA,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';
import { readConfigs } from '@ks/scripts/map-shapes.mts';

const [latitude, longitude] = GRIQUATOWN_POSITION;
const GRIQUATOWN = { latitude, longitude };

const THEAL_1795 = 'theal-history-1795';
const THEAL_1873 = 'theal-history-1873';
const WAR_OFFICE = 'war-office-native-tribes';

/** The new shapes of the Spec, step 3: the Polity, the first day, the precision, the source, a place inside and the places outside. */
const ROWS: AreaRow[] = [
  [
    'griqua',
    '1869-03-01',
    'month',
    THEAL_1795,
    [GRIQUATOWN, KOKSTAD, MATATIELE],
    [CAMPBELL],
  ],
  [
    'koranna',
    '1873-07-17',
    'day',
    THEAL_1795,
    [UPINGTON, BARKLY_WEST, KENHARDT],
    [SCHWEIZER_RENEKE],
  ],
  [
    'koranna',
    '1878-06-11',
    'day',
    THEAL_1873,
    [UPINGTON, BARKLY_WEST, KENHARDT, SCHWEIZER_RENEKE],
    [],
  ],
  [
    'koranna',
    '1879-07-01',
    'day',
    THEAL_1873,
    [SCHWEIZER_RENEKE],
    [UPINGTON, BARKLY_WEST],
  ],
  [
    'great-namaqua',
    '1880-08-23',
    'day',
    THEAL_1795,
    [GIBEON, GOBABIS, WALVIS_BAY],
    [WINDHOEK],
  ],
  [
    'tlhaping',
    '1870-08-25',
    'day',
    THEAL_1795,
    [TAUNG, DELPORTSHOOP, GRIQUATOWN],
    [KURUMAN],
  ],
  [
    'tlhaping',
    '1878-01-01',
    'year',
    THEAL_1873,
    [TAUNG, KURUMAN],
    [DELPORTSHOOP],
  ],
  [
    'rolong',
    '1874-01-01',
    'year',
    THEAL_1873,
    [THABA_NCHU, KUNANA, POTCHEFSTROOM, KANYE],
    [TAUNG, MAHIKENG],
  ],
  [
    'rolong',
    '1875-01-01',
    'year',
    THEAL_1873,
    [THABA_NCHU, KUNANA, POLFONTEIN],
    [POTCHEFSTROOM, MAHIKENG],
  ],
  [
    'rolong',
    '1881-10-01',
    'month',
    THEAL_1873,
    [THABA_NCHU, MAHIKENG, POLFONTEIN],
    [POTCHEFSTROOM],
  ],
  ['hurutshe', '1877-01-01', 'year', WAR_OFFICE, [DINOKANA], [GROOT_MARICO]],
  [
    'kgatla',
    '1837-01-01',
    'year',
    THEAL_1873,
    [PILANESBERG],
    [MOCHUDI, RUSTENBURG],
  ],
  [
    'kgatla',
    '1870-01-01',
    'year',
    THEAL_1873,
    [PILANESBERG, MOCHUDI],
    [RUSTENBURG, MOLEPOLOLE],
  ],
  ['ngwato', '1820-01-01', 'year', THEAL_1795, [SHOSHONG], [MOLEPOLOLE]],
  [
    'tlharo',
    '1878-01-01',
    'year',
    THEAL_1795,
    [KURUMAN, DITHAKONG, HEUNINGVLEI],
    [TAUNG, VRYBURG],
  ],
  ['venda', '1864-01-01', 'year', THEAL_1795, [HANGLIP, THOHOYANDOU], [GIYANI]],
  [
    'venda',
    '1898-01-01',
    'year',
    WAR_OFFICE,
    [THOHOYANDOU, SINTHUMULE],
    [HANGLIP],
  ],
  [
    'tsonga',
    '1868-01-01',
    'year',
    WAR_OFFICE,
    [GOEDEWENSCH, MODJADJI],
    [THABINA],
  ],
  [
    'tsonga',
    '1873-01-01',
    'year',
    WAR_OFFICE,
    [GOEDEWENSCH, THABINA, MODJADJI],
    [BUSHBUCKRIDGE],
  ],
  [
    'tsonga',
    '1876-01-01',
    'year',
    WAR_OFFICE,
    [GOEDEWENSCH, THABINA, MODJADJI, LETSITELE],
    [THOHOYANDOU, BUSHBUCKRIDGE],
  ],
  [
    'tsonga',
    '1896-01-01',
    'year',
    WAR_OFFICE,
    [GOEDEWENSCH, MODJADJI, LETSITELE, BUSHBUCKRIDGE],
    [THOHOYANDOU, THABINA, BARBERTON],
  ],
  [
    'langa-ndebele',
    '1869-02-01',
    'month',
    WAR_OFFICE,
    [MAPELA_VILLAGE],
    [MAPELA_MOUNTAIN],
  ],
  [
    'kekana-ndebele',
    '1869-02-01',
    'month',
    WAR_OFFICE,
    [VALTYN, ZEBEDIELA, MAKAPANS_GAT],
    [MAPELA_VILLAGE, POLOKWANE],
  ],
  [
    'lobedu',
    '1861-01-01',
    'year',
    'junod-life-of-a-tribe',
    [MODJADJI],
    [LETSITELE, POLOKWANE],
  ],
  [
    'hananwa',
    '1834-01-01',
    'year',
    WAR_OFFICE,
    [BLOUBERG_WEST, BLOUBERG_EAST],
    [LOUIS_TRICHARDT],
  ],
  [
    'hananwa',
    '1894-07-31',
    'day',
    WAR_OFFICE,
    [BLOUBERG_EAST],
    [BLOUBERG_WEST],
  ],
  [
    'ndzundza-ndebele',
    '1863-01-01',
    'year',
    WAR_OFFICE,
    [ROOSSENEKAL],
    [MIDDELBURG],
  ],
];

const NEW_GROUPS = [
  'hananwa',
  'kgatla',
  'lobedu',
  'ndzundza-ndebele',
  'ngwato',
];

/** The 16 groups that continue from M4.3, and the five new groups. */
const GROUPS = new Set([
  ...NEW_GROUPS,
  'great-namaqua',
  'griqua',
  'hurutshe',
  'kekana-ndebele',
  'koranna',
  'kwena',
  'langa-ndebele',
  'little-namaqua',
  'ndebele',
  'ngwaketse',
  'pedi',
  'rolong',
  'tlhaping',
  'tlharo',
  'tsonga',
  'venda',
]);

const GROUP_AREAS = AREAS.filter(({ polity }) => GROUPS.has(polity));

const drawn = (date: string) => drawnOf(GROUP_AREAS, date);

describe('the African areas of the north and west, 1871 to 1899', () => {
  // BND-10
  it.each(ROWS)(
    'holds the places inside and not the places outside for %s on %s',
    (...row) => {
      expectRowHolds(row);
    }
  );

  // BND-10, MAP-07
  it('names the Bavenda at Thohoyandou on 1875-01-01, then "Approximate area"', () => {
    expect(noticeNames(THOHOYANDOU, '1875-01-01')).toContainEqual([
      'Bavenda (Venda)',
      AREA_TYPE_TEXT,
    ]);
  });

  // BND-10, MAP-07
  it('names the Barolong at Thaba Nchu on 1883-01-01 and 1885-01-01', () => {
    const names = (date: string) =>
      noticeNames(THABA_NCHU, date).map(([name]) => name);

    expect(names('1883-01-01')).toEqual(['Barolong (Rolong)']);
    expect(names('1885-01-01')).toEqual([
      'Orange Free State',
      'Barolong (Rolong)',
    ]);
  });

  // MAP-06
  it('names British Bechuanaland and the Batlapin at Taung on 1890-01-01', () => {
    const names = noticeNames(TAUNG, '1890-01-01').map(([name]) => name);

    expect(names).toEqual(['British Bechuanaland', 'Batlapin (Tlhaping)']);
  });

  // MAP-06
  it('names Griqualand West and the Griqua at Griquatown, and Nomansland and the Griqua at Kokstad, on 1875-01-01', () => {
    const names = (place: Point) =>
      noticeNames(place, '1875-01-01').map(([name]) => name);

    expect(names(GRIQUATOWN)).toEqual([
      'Griqualand West',
      'Batlapin (Tlhaping)',
      'Griqua',
    ]);
    expect(names(KOKSTAD)).toEqual(['Nomansland', 'Griqua', 'Hlubi']);
  });

  // BND-01
  it.each<[string, Point, string, string]>([
    ['ndzundza-ndebele', ROOSSENEKAL, '1883-07-09', '1883-07-10'],
    ['koranna', SCHWEIZER_RENEKE, '1885-12-01', '1885-12-02'],
    ['hananwa', BLOUBERG_WEST, '1894-07-30', '1894-07-31'],
    ['great-namaqua', WINDHOEK, '1880-08-22', '1880-08-23'],
    ['venda', HANGLIP, '1897-12-31', '1898-01-01'],
  ])('holds the place of %s on %s and not on %s', (polity, place, on, off) => {
    expectHoldsOnNotOff(polity, place, on, off);
  });

  // BND-01
  it.each(NEW_GROUPS)('draws %s from its first day and not before', polity => {
    expectDrawnFromFirstDay(polity, ROWS, drawn);
  });

  // BND-01
  it('draws the 21 groups, but not the Koranna and Mapoch, on 1899-10-10 and 1899-10-11, and none on 1910-05-31', () => {
    expect(GROUPS.size).toBe(21);
    expect(new Set(drawn('1899-10-10'))).toEqual(
      new Set(
        [...GROUPS].filter(id => !['koranna', 'ndzundza-ndebele'].includes(id))
      )
    );
    expect(drawn('1899-10-11')).toEqual(drawn('1899-10-10'));
    expect(drawn('1910-05-31')).toEqual([]);
  });

  // BND-01, NFR-08
  it('gives each new shape low confidence, the source and the precision of the Spec, and a note with a page', () => {
    expect(ROWS).toHaveLength(27);
    expectRowsDocumented(ROWS);
  });

  // BND-01
  it('gives the Koranna an end before 1899 and the other groups 1910-05-31', () => {
    const ends = new Map(
      readConfigs('.')
        .filter(({ polity }) => GROUPS.has(polity))
        .map(({ endDay, polity }) => [polity, endDay])
    );

    expect(ends.get('koranna')).toBe('1885-12-02');
    expect([...ends].filter(([, day]) => day === '1910-05-31')).toHaveLength(
      20
    );
  });

  // BND-01: the first shape of Mapoch ends on 1883-07-10, and the shape of 1905 draws the area again.
  it('ends the first shape of Mapoch on 1883-07-10', () => {
    expect(configOf('ndzundza-ndebele', '1863-01-01').to).toBe('1883-07-10');
  });
});
