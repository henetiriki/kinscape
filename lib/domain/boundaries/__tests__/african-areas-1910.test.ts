import { describe, expect, it } from 'vitest';

import type {
  AreaRow,
  Point,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  AREAS,
  configOf,
  configShapesOf,
  DATA,
  drawnOf,
  expectHoldsOnNotOff,
  expectRowHolds,
  expectRowsDocumented,
  holds,
  noticeNames,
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

/** The Polity of the area that returns in 1905. It ends before 1899-10-11 on `main`, so it is not in `AFRICAN_AREAS_1910`. */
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
    [BERSEBA, GOBABIS, WARMBAD],
    [GIBEON, BETHANY],
  ],
  [
    'great-namaqua',
    '1907-01-01',
    'year',
    LEUTWEIN,
    [BERSEBA, GOBABIS, WARMBAD],
    [GIBEON, BETHANY, BONDELZWARTS_WEST],
  ],
];

const namesAt = (place: Point, date: string) =>
  noticeNames(place, date).map(([name]) => name);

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
    expect(noticeNames(ESHOWE, '1905-01-01').map(([name]) => name)).toEqual([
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
    expect(namesAt(MTHATHA, '1905-01-01')).toEqual([
      'Cape Colony (British)',
      'Tembu (Thembu)',
    ]);
  });

  // BND-10
  it('names the republic, the colony and the Swazi at Barberton on 1901-06-01, and only Swaziland at Mbabane', () => {
    expect(namesAt(BARBERTON, '1901-06-01')).toEqual([
      'South African Republic',
      'Transvaal Colony',
      'Swazi',
    ]);
    expect(namesAt(MBABANE, '1901-06-01')).toEqual(['Swaziland']);
  });

  // BND-01
  it('names Mapoch at Roossenekal on 1905-01-01 and not on 1904-12-31', () => {
    expect(namesAt(ROOSSENEKAL, '1904-12-31')).not.toContain(
      'Mapoch (Ndzundza Ndebele)'
    );
    expect(namesAt(ROOSSENEKAL, '1905-01-01')).toContain(
      'Mapoch (Ndzundza Ndebele)'
    );
  });

  // BND-01 (#1772 plan D3)
  it("gives the shape of the Bavenda from 1904-01-01 the part of Mpefu's new location, and the shape before none", () => {
    expect(configOf('venda', '1904-01-01').parts).toContainEqual([
      'venda-mpefu-1904',
    ]);
    expect(configOf('venda', '1898-01-01').parts).not.toContainEqual([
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
  it('says "no move found" in the last note of each of the 36 groups that run on', () => {
    const moved = ['great-namaqua', 'hananwa', 'venda'];
    const runOn = AFRICAN_AREAS_1910.filter(id => !moved.includes(id));

    expect(runOn).toHaveLength(36);
    for (const polity of runOn) {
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
