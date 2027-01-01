import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  expectDashedSpans,
  expectNoShapeOn,
  expectShapeStart,
  holds,
  popupNamesAt,
  popupRowsAt,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BECHUANALAND,
  GOSHEN_EAST,
  GOSHEN_WEST,
  KIMBERLEY,
  MAHIKENG,
  NORTH_CORNER,
  STELLALAND_EAST,
  TAUNG,
  VRYBURG,
  WEST_OF_MOLOPO,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

const STELLALAND = 'stellaland';
const GOSHEN = 'goshen';
const COLONY = 'british-bechuanaland';

const SHAPES = sortedShapesOf(BECHUANALAND);

/** The note of the shape of a Polity that starts on `from`. */
const noteOf = (polity: string, from: string) =>
  configShapesOf([polity]).find(shape => shape.from === from)!.note;

describe('Stellaland, Goshen and British Bechuanaland, 1882 to 1895', () => {
  // MAP-06
  it.each<[Point, string, string[][]]>([
    [VRYBURG, '1884-01-01', [['Stellaland', 'Republic']]],
    [VRYBURG, '1885-09-30', [['British Bechuanaland', 'Colony']]],
    [MAHIKENG, '1885-03-23', [['Bechuanaland', 'Protectorate']]],
    [GOSHEN_WEST, '1884-01-01', [['Goshen', 'Republic']]],
  ])(
    'gives the popup of %j on %s the rows %j, with no parent',
    (point, date, rows) => {
      expect(popupRowsAt(point, date)).toEqual(rows);
    }
  );

  // BND-01
  it.each<[Point, string, string[]]>([
    [VRYBURG, '1882-07-25', []],
    [VRYBURG, '1882-07-26', ['Stellaland']],
    [VRYBURG, '1885-09-29', ['Stellaland']],
    [VRYBURG, '1890-01-01', ['British Bechuanaland']],
    [VRYBURG, '1895-11-15', ['British Bechuanaland']],
    [VRYBURG, '1895-11-16', ['Cape Colony (British)']],
    [GOSHEN_WEST, '1885-03-09', ['Goshen']],
    [GOSHEN_WEST, '1885-03-10', []],
    [GOSHEN_WEST, '1885-03-22', []],
    [GOSHEN_WEST, '1885-03-23', ['Bechuanaland']],
    [GOSHEN_WEST, '1885-09-30', ['British Bechuanaland']],
    [MAHIKENG, '1884-01-01', []],
    [MAHIKENG, '1885-03-22', []],
    [MAHIKENG, '1885-03-23', ['Bechuanaland']],
    [MAHIKENG, '1885-09-29', ['Bechuanaland']],
    [VRYBURG, '1885-03-23', ['Stellaland']],
    [MAHIKENG, '1885-09-30', ['British Bechuanaland']],
    [WEST_OF_MOLOPO, '1891-05-07', []],
    [WEST_OF_MOLOPO, '1891-05-08', ['British Bechuanaland']],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
  });

  // BND-01
  it.each<[Point, string, boolean]>([
    [STELLALAND_EAST, '1884-08-07', true],
    [STELLALAND_EAST, '1884-08-08', false],
  ])('holds %j in Stellaland on %s: %s', (point, date, held) => {
    expect(popupNamesAt(point, date).includes('Stellaland')).toBe(held);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1882-07-26', STELLALAND, VRYBURG, TAUNG],
    ['1882-07-26', STELLALAND, STELLALAND_EAST, TAUNG],
    ['1882-10-24', GOSHEN, GOSHEN_WEST, MAHIKENG],
    ['1882-10-24', GOSHEN, GOSHEN_EAST, MAHIKENG],
    ['1882-10-24', GOSHEN, GOSHEN_WEST, VRYBURG],
    ['1882-10-24', GOSHEN, GOSHEN_EAST, VRYBURG],
    ['1884-08-08', STELLALAND, VRYBURG, STELLALAND_EAST],
    ['1884-08-08', GOSHEN, GOSHEN_WEST, GOSHEN_EAST],
    ['1885-03-23', COLONY, MAHIKENG, VRYBURG],
    ['1885-09-30', COLONY, VRYBURG, KIMBERLEY],
    ['1885-09-30', COLONY, MAHIKENG, KIMBERLEY],
    ['1885-09-30', COLONY, TAUNG, KIMBERLEY],
    ['1885-09-30', COLONY, VRYBURG, WEST_OF_MOLOPO],
    ['1891-05-08', COLONY, WEST_OF_MOLOPO, NORTH_CORNER],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-01
  it('keeps Taung outside Stellaland, and inside British Bechuanaland, from 1885-03-23', () => {
    expect(holds(STELLALAND, TAUNG, '1882-07-26')).toBe(false);
    expect(holds(STELLALAND, TAUNG, '1884-08-08')).toBe(false);
    expect(holds(COLONY, TAUNG, '1885-03-22')).toBe(false);
    expect(holds(COLONY, TAUNG, '1885-03-23')).toBe(true);
    expect(holds(COLONY, VRYBURG, '1885-09-29')).toBe(false);
    expect(holds(COLONY, VRYBURG, '1885-09-30')).toBe(true);
  });

  // BND-01
  it('keeps Mahikeng outside Goshen on the days of the Spec', () => {
    expect(holds(GOSHEN, MAHIKENG, '1882-10-24')).toBe(false);
    expect(holds(GOSHEN, MAHIKENG, '1884-01-01')).toBe(false);
    expect(holds(GOSHEN, MAHIKENG, '1885-03-09')).toBe(false);
  });

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(7);
    expectDashedSpans(SHAPES, [
      `${STELLALAND} 1882-07-26 to 1884-08-08`,
      `${GOSHEN} 1882-10-24 to 1884-08-08`,
      `${GOSHEN} 1884-08-08 to 1885-03-10`,
      `${STELLALAND} 1884-08-08 to 1885-09-30`,
      `${COLONY} 1885-03-23 to 1885-09-30`,
      `${COLONY} 1885-09-30 to 1891-05-08`,
      `${COLONY} 1891-05-08 to 1895-11-16`,
    ]);
  });

  // BND-01
  it('draws no shape of the Spec on 1899-10-11', () => {
    const points = [VRYBURG, MAHIKENG, GOSHEN_WEST, WEST_OF_MOLOPO];

    expectNoShapeOn(BECHUANALAND, points, SHAPES, '1899-10-10');
    expectNoShapeOn(BECHUANALAND, points, SHAPES, '1899-10-11');
    expect(SHAPES.every(({ validTo }) => validTo! <= toDay('1895-11-16'))).toBe(
      true
    );
  });

  // BND-01, NFR-08
  it('cites a source and a page for each shape, and the precision day', () => {
    const configs = BECHUANALAND.flatMap(polity => configShapesOf([polity]));

    expect(configs).toHaveLength(7);
    expect(configs.map(({ precision }) => precision)).toEqual(
      Array<string>(7).fill('day')
    );
    expect(configShapesOf([COLONY]).map(({ source }) => source)).toEqual([
      'theal-history-1873',
      'hertslet-africa',
      'hertslet-africa',
    ]);
    expect(
      [STELLALAND, GOSHEN].flatMap(polity =>
        configShapesOf([polity]).map(({ source }) => source)
      )
    ).toEqual([
      'theal-history-1873',
      'hertslet-africa',
      'theal-history-1873',
      'hertslet-africa',
    ]);
    expect(
      configs.map(({ note }) =>
        /\b(?:Hertslet|Theal)[^.]*, vol\. \d, pp?\. \d/.test(note)
      )
    ).toEqual(Array<boolean>(7).fill(true));
  });

  // BND-01, NFR-08
  it('says in the notes who placed each border and what no text gives', () => {
    expect(noteOf(STELLALAND, '1882-07-26')).toContain('vol. 2, p. 147');
    expect(noteOf(STELLALAND, '1882-07-26')).toContain('7 August 1883');
    expect(noteOf(STELLALAND, '1882-07-26')).toContain('11 October 1883');
    expect(noteOf(STELLALAND, '1882-07-26')).toContain('Bartholomew');
    expect(noteOf(GOSHEN, '1882-10-24')).toContain('pp. 151–153');
    expect(noteOf(GOSHEN, '1882-10-24')).toContain('Montsiwa kept Mafeking');
    expect(noteOf(GOSHEN, '1882-10-24')).toContain('an estimate');
    expect(noteOf(STELLALAND, '1884-08-08')).toContain('vol. 1, pp. 231–232');
    expect(noteOf(STELLALAND, '1884-08-08')).toContain('About a hundred farms');
    expect(noteOf(STELLALAND, '1884-08-08')).toContain('8 September 1884');
    expect(noteOf(GOSHEN, '1884-08-08')).toContain('30 August 1884');
    expect(noteOf(GOSHEN, '1884-08-08')).toContain('25 September 1884');
    expect(noteOf(GOSHEN, '1884-08-08')).toContain('10 March 1885');
    expect(noteOf(COLONY, '1885-03-23')).toContain('pp. 170 and 171');
    expect(noteOf(COLONY, '1885-03-23')).toContain('23 March 1885');
    expect(noteOf(COLONY, '1885-03-23')).toContain(
      'did not establish sovereignty'
    );
    expect(noteOf(COLONY, '1885-03-23')).toContain('without Stellaland');
    expect(noteOf(COLONY, '1885-09-30')).toContain('vol. 1, p. 179');
    expect(noteOf(COLONY, '1885-09-30')).toContain('vol. 2, p. 172');
    expect(noteOf(COLONY, '1885-09-30')).toContain('23 March 1885');
    expect(noteOf(COLONY, '1885-09-30')).toContain('Stieler');
    expect(noteOf(COLONY, '1885-09-30')).toContain('1910');
    expect(noteOf(COLONY, '1891-05-08')).toContain('vol. 1, p. 191');
    expect(noteOf(COLONY, '1891-05-08')).toContain('3 October 1895');
    expect(noteOf(COLONY, '1891-05-08')).toContain('1910');
  });
});
