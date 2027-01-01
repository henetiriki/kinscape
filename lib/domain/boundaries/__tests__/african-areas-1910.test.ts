import { describe, expect, it } from 'vitest';

import type {
  AreaRow,
  Point,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  configShapesOf,
  DATA,
  drawnOf,
  expectHoldsOnNotOff,
  expectRowHolds,
  expectRowsDocumented,
  holds,
  noticeNames,
  noticeNamesOnly,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  AFRICAN_AREAS_1910,
  BARBERTON,
  BERSEBA,
  BETHANY,
  BLOUBERG_WEST,
  BONDELZWARTS_WEST,
  ESHOWE,
  GIBEON,
  GOBABIS,
  LOUIS_TRICHARDT,
  MBABANE,
  MIDDELBURG,
  MTHATHA,
  POLOKWANE,
  ROOSSENEKAL,
  SINTHUMULE,
  THOHOYANDOU,
  VRYHEID,
  WARMBAD,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { AREA_TYPE_TEXT } from '@ks/lib/domain/pins/chain.mts';

const WAR_OFFICE = 'war-office-native-tribes';
/** The Blue Book of 1918 on the natives of South-West Africa. */
const BLUE_BOOK = 'south-west-africa-natives-1918';
const LEUTWEIN = 'leutwein-elf-jahre';

/** The Polity of the area that the map draws again from 1905. The map does not draw it on 1899-10-10, so it is not in `AFRICAN_AREAS_1910`. */
const MAPOCH = 'ndzundza-ndebele';

/** The new shapes of the Spec: the Polity, the first day, the precision, the source, the places inside and the places outside. */
const ROWS: AreaRow[] = [
  ['hananwa', '1900-06-01', 'month', WAR_OFFICE, [BLOUBERG_WEST], [POLOKWANE]],
  [
    'venda',
    '1904-01-01',
    'year',
    WAR_OFFICE,
    [SINTHUMULE, THOHOYANDOU],
    [LOUIS_TRICHARDT],
  ],
  [MAPOCH, '1905-01-01', 'year', WAR_OFFICE, [ROOSSENEKAL], [MIDDELBURG]],
  [
    'great-namaqua',
    '1906-01-01',
    'year',
    BLUE_BOOK,
    [BERSEBA, WARMBAD],
    [GIBEON, BETHANY, GOBABIS],
  ],
  [
    'great-namaqua',
    '1907-01-01',
    'year',
    LEUTWEIN,
    [BERSEBA, WARMBAD],
    [GIBEON, BETHANY, BONDELZWARTS_WEST, GOBABIS],
  ],
];

/** The parts of the config shape of a Polity that is in effect on a day. */
const partsOn = (polity: string, date: string) =>
  configShapesOf([polity])
    .filter(({ from }) => from <= date)
    .at(-1)!.parts ?? [];

const drawn = (date: string) => drawnOf(AREAS, date);

const ALL_1910 = [...AFRICAN_AREAS_1910, MAPOCH].toSorted((a, b) =>
  a.localeCompare(b)
);

describe('the African areas, 1899 to 1910', () => {
  // BND-01
  it.each(ROWS)(
    'holds the places inside and not the places outside for %s on %s',
    (...row) => {
      expectRowHolds(row);
    }
  );

  // BND-10, MAP-07
  it('names the Zulu with "Approximate area" after Natal at Eshowe on 1905-01-01', () => {
    expect(noticeNamesOnly(ESHOWE, '1905-01-01')).toEqual([
      'Colony of Natal',
      'Zulu',
    ]);
    expect(noticeNames(ESHOWE, '1905-01-01')[1]).toEqual([
      'Zulu',
      AREA_TYPE_TEXT,
    ]);
  });

  // BND-10
  it('names the Cape and the Tembu at Mthatha on 1905-01-01', () => {
    expect(noticeNamesOnly(MTHATHA, '1905-01-01')).toEqual([
      'Cape Colony (British)',
      'Tembu (Thembu)',
    ]);
  });

  // BND-10
  it('names the district, the republic, the colony and the Swazi at Barberton on 1901-06-01, and only Swaziland at Mbabane', () => {
    expect(noticeNamesOnly(BARBERTON, '1901-06-01')).toEqual([
      'Lydenburg',
      'South African Republic',
      'Transvaal Colony',
      'Swazi',
    ]);
    expect(noticeNamesOnly(MBABANE, '1901-06-01')).toEqual(['Swaziland']);
  });

  // BND-01
  it('names Mapoch at Roossenekal on 1905-01-01 and not on 1904-12-31', () => {
    expect(noticeNamesOnly(ROOSSENEKAL, '1904-12-31')).not.toContain(
      'Mapoch (Ndzundza Ndebele)'
    );
    expect(noticeNamesOnly(ROOSSENEKAL, '1905-01-01')).toContain(
      'Mapoch (Ndzundza Ndebele)'
    );
  });

  // BND-01 (#1772 plan D3)
  it("gives the Bavenda the part of Mpefu's new location on 1904-01-01 and not on 1903-12-31", () => {
    expect(partsOn('venda', '1904-01-01')).toContainEqual(['venda-mpefu-1904']);
    expect(partsOn('venda', '1903-12-31')).not.toContainEqual([
      'venda-mpefu-1904',
    ]);
  });

  // BND-01
  it.each<[string, Point, string, string]>([
    ['hananwa', BLOUBERG_WEST, '1900-06-01', '1900-05-31'],
    [MAPOCH, ROOSSENEKAL, '1905-01-01', '1904-12-31'],
  ])('holds the place of %s on %s and not on %s', (polity, place, on, off) => {
    expectHoldsOnNotOff(polity, place, on, off);
  });

  // BND-01
  it.each<[Point, string, string]>([
    [GIBEON, '1905-12-31', '1906-01-01'],
    [BETHANY, '1905-12-31', '1906-01-01'],
    [BONDELZWARTS_WEST, '1906-12-31', '1907-01-01'],
  ])(
    'holds the place of the Great Namaqua on %s and not on %s',
    (place, on, off) => {
      expectHoldsOnNotOff('great-namaqua', place, on, off);
    }
  );

  // BND-10
  it('holds Vryheid for the Zulu on 1903-01-26 and 1903-01-27', () => {
    expect(holds('zulu', VRYHEID, '1903-01-26')).toBe(true);
    expect(holds('zulu', VRYHEID, '1903-01-27')).toBe(true);
  });

  // BND-01
  it('draws the 39 areas of 1899-10-10 on 1899-10-11', () => {
    expect(AFRICAN_AREAS_1910).toHaveLength(39);
    expect(drawn('1899-10-10')).toEqual(
      [...AFRICAN_AREAS_1910].toSorted((a, b) => a.localeCompare(b))
    );
    expect(drawn('1899-10-11')).toEqual(drawn('1899-10-10'));
  });

  // BND-01
  it('draws the 39 areas and Mapoch on 1910-05-30, and no area on 1910-05-31', () => {
    expect(drawn('1910-05-30')).toEqual(ALL_1910);
    expect(drawn('1910-05-31')).toEqual([]);
  });

  // NFR-08
  it('says "no move found" in the last note of each of the 36 groups that last to 1910-05-31', () => {
    const moved = ['great-namaqua', 'hananwa', 'venda'];
    const unmoved = AFRICAN_AREAS_1910.filter(id => !moved.includes(id));

    expect(unmoved).toHaveLength(36);
    for (const polity of unmoved) {
      const last = configShapesOf([polity]).at(-1)!;

      expect(last.note, polity).toContain('no move found');
    }
  });

  // BND-01, NFR-08
  it('gives each new shape low confidence, the source and the precision of its row, and a note with a page', () => {
    expect(ROWS).toHaveLength(5);
    expectRowsDocumented(ROWS);
  });

  // NFR-08
  it('has a source row for each source of a new shape', () => {
    expect(DATA.sources.map(({ id }) => id)).toEqual(
      expect.arrayContaining([BLUE_BOOK, LEUTWEIN])
    );
  });
});
