import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  holds,
  namesAt,
  noticeNames,
  rowsOfAt,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BUTTERWORTH,
  COFIMVABA,
  ELLIOTDALE,
  HARDING,
  IDUTYWA,
  KEI_NATAL,
  KENTANI,
  KOKSTAD,
  LIBODE,
  LUSIKISIKI,
  MACLEAR,
  MATATIELE,
  MOUNT_AYLIFF,
  MOUNT_FLETCHER,
  MOUNT_FRERE,
  MTHATHA,
  PORT_ST_JOHNS,
  QUMBU,
  RIVER_MOUTH,
  RODE_VALLEY,
  TSOLO,
  WILLOWVALE,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';

const EAST = 'griqualand-east';
const TRANSKEI = 'transkeian-territories';
const PONDOLAND = 'pondoland';

const SHAPES = sortedShapesOf(KEI_NATAL);
const CONFIGS = configShapesOf(KEI_NATAL);

/** The Polity, the first day, the places inside and the places outside of each of the 14 shapes of the Spec. */
const STARTS: [string, string, Point[], Point[]][] = [
  ['1873-10-22', EAST, [QUMBU, TSOLO], [KOKSTAD, MACLEAR]],
  ['1874-10-16', EAST, [KOKSTAD, MATATIELE], [MACLEAR, MOUNT_FRERE]],
  ['1875-11-01', EAST, [MACLEAR, MOUNT_FLETCHER], [MOUNT_FRERE]],
  ['1876-03-01', EAST, [MOUNT_FRERE], [MOUNT_AYLIFF]],
  ['1878-10-28', EAST, [MOUNT_AYLIFF], [HARDING]],
  ['1879-10-01', EAST, [MOUNT_AYLIFF], [KOKSTAD]],
  ['1875-12-24', TRANSKEI, [MTHATHA, BUTTERWORTH], [ELLIOTDALE, WILLOWVALE]],
  ['1878-02-28', TRANSKEI, [ELLIOTDALE], [WILLOWVALE, COFIMVABA]],
  ['1878-09-01', TRANSKEI, [KENTANI, COFIMVABA], [RIVER_MOUTH]],
  ['1878-09-04', TRANSKEI, [RIVER_MOUTH], [PORT_ST_JOHNS]],
  ['1878-09-30', TRANSKEI, [PORT_ST_JOHNS], [LIBODE]],
  ['1879-10-01', TRANSKEI, [KENTANI, PORT_ST_JOHNS], [BUTTERWORTH, IDUTYWA]],
  ['1884-09-15', TRANSKEI, [KENTANI], [PORT_ST_JOHNS]],
  [
    '1894-03-20',
    PONDOLAND,
    [LUSIKISIKI, LIBODE],
    [MOUNT_AYLIFF, PORT_ST_JOHNS],
  ],
];

describe('Griqualand East, the Transkeian Territories and Pondoland, 1873 to 1894', () => {
  // BND-01
  it.each<[Point, string, string[]]>([
    [KOKSTAD, '1874-10-15', []],
    [KOKSTAD, '1874-10-16', ['Griqualand East']],
    [KOKSTAD, '1879-09-30', ['Griqualand East']],
    [KOKSTAD, '1879-10-01', []],
    [MOUNT_AYLIFF, '1886-10-24', ['Griqualand East']],
    [MOUNT_AYLIFF, '1886-10-25', []],
    [MTHATHA, '1885-08-25', ['Transkeian Territories']],
    [MTHATHA, '1885-08-26', []],
    [BUTTERWORTH, '1879-09-30', ['Transkeian Territories']],
    [BUTTERWORTH, '1879-10-01', []],
    [PORT_ST_JOHNS, '1878-09-29', []],
    [PORT_ST_JOHNS, '1878-09-30', ['Transkeian Territories']],
    [PORT_ST_JOHNS, '1884-09-14', ['Transkeian Territories']],
    [PORT_ST_JOHNS, '1884-09-15', []],
    [LUSIKISIKI, '1894-03-19', []],
    [LUSIKISIKI, '1894-03-20', ['Pondoland']],
    [LUSIKISIKI, '1894-09-24', ['Pondoland']],
    [LUSIKISIKI, '1894-09-25', []],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(namesAt(KEI_NATAL, point, date)).toEqual(names);
  });

  // MAP-06
  it.each<[string, Point, string, string]>([
    ['Griqualand East', KOKSTAD, '1876-01-01', EAST],
    ['Transkeian Territories', MTHATHA, '1880-01-01', TRANSKEI],
    ['Pondoland', LUSIKISIKI, '1894-06-01', PONDOLAND],
  ])(
    'gives the popup of %s as a Colony with no parent',
    (name, point, date) => {
      expect(
        noticeNames(point, date).filter(
          ([, type]) => type !== 'Approximate area'
        )
      ).toEqual([[name, 'Colony']]);
    }
  );

  // BND-01
  it.each(STARTS)(
    'starts the shape of %s (%s) with the places inside and outside',
    (date, polity, inside, outside) => {
      expect(
        SHAPES.filter(shape => shape.polity === polity).map(({ validFrom }) =>
          fromDay(validFrom)
        )
      ).toContain(date);
      for (const place of inside) {
        expect(holds(polity, place, date)).toBe(true);
      }
      for (const place of outside) {
        expect(holds(polity, place, date)).toBe(false);
      }
    }
  );

  // BND-01
  it.each([
    '1873-10-22',
    '1878-10-28',
    '1886-10-24',
    '1875-12-24',
    '1884-09-14',
    '1894-06-01',
  ])('holds no part of the Rode Valley on %s', date => {
    expect(rowsOfAt(KEI_NATAL, RODE_VALLEY, date)).toEqual([]);
  });

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(14);
    expect(
      SHAPES.map(
        ({ confidence, polity, validFrom, validTo }) =>
          `${polity} ${fromDay(validFrom)} to ${fromDay(validTo!)} ${confidence}`
      )
    ).toEqual([
      `${EAST} 1873-10-22 to 1874-10-16 low`,
      `${EAST} 1874-10-16 to 1875-11-01 low`,
      `${EAST} 1875-11-01 to 1876-03-01 low`,
      `${TRANSKEI} 1875-12-24 to 1878-02-28 low`,
      `${EAST} 1876-03-01 to 1878-10-28 low`,
      `${TRANSKEI} 1878-02-28 to 1878-09-01 low`,
      `${TRANSKEI} 1878-09-01 to 1878-09-04 low`,
      `${TRANSKEI} 1878-09-04 to 1878-09-30 low`,
      `${TRANSKEI} 1878-09-30 to 1879-10-01 low`,
      `${EAST} 1878-10-28 to 1879-10-01 low`,
      `${EAST} 1879-10-01 to 1886-10-25 low`,
      `${TRANSKEI} 1879-10-01 to 1884-09-15 low`,
      `${TRANSKEI} 1884-09-15 to 1885-08-26 low`,
      `${PONDOLAND} 1894-03-20 to 1894-09-25 low`,
    ]);
  });

  // BND-01
  it('draws no shape of the Spec on 1899-10-11', () => {
    expect(SHAPES.every(({ validTo }) => validTo! < toDay('1899-10-11'))).toBe(
      true
    );
    expect(rowsOfAt(KEI_NATAL, KOKSTAD, '1899-10-11')).toEqual([]);
  });

  // BND-05
  it('gives Griqualand East and Basutoland one line for their border', () => {
    const uses = (polity: string, from: string) =>
      configShapesOf([polity])
        .find(shape => shape.from === from)!
        .lines.includes('-drakensberg-lesotho') ||
      configShapesOf([polity])
        .find(shape => shape.from === from)!
        .lines.includes('drakensberg-lesotho');

    expect(uses(EAST, '1876-03-01')).toBe(true);
    expect(uses('lesotho', '1871-11-03')).toBe(true);
  });

  // BND-01, NFR-08
  it('cites a source, a page and a precision for each shape', () => {
    expect(CONFIGS).toHaveLength(14);
    expect(CONFIGS.map(({ precision }) => precision)).toEqual([
      'day',
      'day',
      'month',
      'day',
      'month',
      'day',
      'month',
      'day',
      'day',
      'day',
      'day',
      'day',
      'day',
      'day',
    ]);
    expect(CONFIGS.map(({ source }) => source)).toEqual([
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'hertslet-africa',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'theal-history-1873',
      'hertslet-africa',
    ]);
    expect(
      CONFIGS.map(({ note }) =>
        /\b(?:Hertslet|Theal)[^.]*, vol\. \d, pp?\. \d/.test(note)
      )
    ).toEqual(Array<boolean>(14).fill(true));
  });

  // BND-01
  it('says in the notes who placed each border and what no text gives', () => {
    const noteOf = (polity: string, from: string) =>
      configShapesOf([polity]).find(shape => shape.from === from)!.note;

    expect(noteOf(EAST, '1873-10-22')).toContain('Umhlonhlo');
    expect(noteOf(EAST, '1874-10-16')).toContain('16 October 1874');
    expect(noteOf(EAST, '1875-11-01')).toContain('Thomson');
    expect(noteOf(EAST, '1876-03-01')).toContain('Makaula');
    expect(noteOf(EAST, '1878-10-28')).toContain('8 July 1878');
    expect(noteOf(EAST, '1878-10-28')).toContain('April 1883');
    expect(noteOf(EAST, '1879-10-01')).toContain('25 October 1886');
    expect(noteOf(TRANSKEI, '1875-12-24')).toContain('24 December');
    expect(noteOf(TRANSKEI, '1878-02-28')).toContain('Eustace');
    expect(noteOf(TRANSKEI, '1878-09-01')).toContain('Blyth');
    expect(noteOf(TRANSKEI, '1878-09-01')).toContain('16 September 1878');
    expect(noteOf(TRANSKEI, '1878-09-04')).toContain('31 August 1878');
    expect(noteOf(TRANSKEI, '1878-09-30')).toContain('30 September 1878');
    expect(noteOf(TRANSKEI, '1879-10-01')).toContain('1 October 1879');
    expect(noteOf(PONDOLAND, '1894-03-20')).toContain('17 and 19 March 1894');
  });
});
