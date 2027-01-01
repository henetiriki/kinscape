import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  DATA,
  expectShapeStart,
  GRIQUATOWN as GRIQUATOWN_POSITION,
  holds,
  noticeNames,
  pinDateOf,
  popupNamesAt,
  popupRowsAt,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BLOEMFONTEIN,
  BOETSAP,
  BOSHOF,
  FICKSBURG,
  GRIQUALAND_WEST,
  KIMBERLEY,
  KURUMAN,
  MASERU,
  STRIP,
  THABA_NCHU,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const [latitude, longitude] = GRIQUATOWN_POSITION;
const GRIQUATOWN = { latitude, longitude };

/** Two places that the east line of 1871 and the border of 1876 keep in Griqualand West on both days. */
const NORTH_OF_KIMBERLEY = { latitude: -28.64, longitude: 24.868 };
const NEAR_POINT_G = { latitude: -28.1, longitude: 25.009 };

const WEST = 'griqualand-west';
const REPUBLIC = 'orange-free-state-republic';
const BASUTOLAND = 'lesotho';

/** The six shapes of the Spec: from 1871-10-27, and before the shapes of 1900. */
const SHAPES = sortedShapesOf(GRIQUALAND_WEST).filter(
  ({ validFrom }) =>
    validFrom >= toDay('1871-10-27') && validFrom < toDay('1900-01-01')
);

const CONFIGS = configShapesOf(GRIQUALAND_WEST).filter(
  ({ from }) => from >= '1871-10-27' && from < '1900-01-01'
);

describe('Griqualand West, the Orange Free State and Basutoland, 1871 to 1899', () => {
  // BND-01
  it.each<[Point, string, string[]]>([
    [KIMBERLEY, '1871-10-26', ['Winburg', 'Orange Free State']],
    [KIMBERLEY, '1871-10-27', ['Winburg', 'Orange Free State']],
    [KIMBERLEY, '1871-11-03', ['Winburg', 'Orange Free State']],
    [KIMBERLEY, '1871-11-04', ['Griqualand West']],
    [KIMBERLEY, '1880-10-14', ['Griqualand West']],
    [KIMBERLEY, '1880-10-15', ['Cape Colony (British)']],
    [STRIP, '1876-12-10', ['Griqualand West']],
    [STRIP, '1876-12-11', ['Winburg', 'Orange Free State']],
    [THABA_NCHU, '1884-07-11', []],
    [THABA_NCHU, '1884-07-12', ['Orange Free State']],
    [BLOEMFONTEIN, '1899-10-10', ['Bloemfontein', 'Orange Free State']],
    [BLOEMFONTEIN, '1899-10-11', ['Bloemfontein', 'Orange Free State']],
    [MASERU, '1899-10-10', ['Basutoland']],
    [MASERU, '1899-10-11', ['Basutoland']],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
  });

  // MAP-06
  it('gives the popup of Kimberley in 1875 as a Colony with no parent', () => {
    expect(popupRowsAt(KIMBERLEY, '1875-01-01')).toEqual([
      ['Griqualand West', 'Colony'],
    ]);
  });

  // BND-03
  it('gives the popup of Maseru in 1880 as Basutoland, then its parent the Cape', () => {
    expect(noticeNames(MASERU, '1880-01-01')).toEqual([
      ['Basutoland', 'Colony'],
      ['Cape Colony (British)', 'Colony'],
    ]);
  });

  // BND-03
  it.each<[string, string[]]>([
    ['1871-11-02', ['Basutoland']],
    ['1871-11-03', ['Basutoland', 'Cape Colony (British)']],
    ['1884-03-17', ['Basutoland', 'Cape Colony (British)']],
    ['1884-03-18', ['Basutoland']],
  ])('gives the popup of Maseru on %s the rows %j', (date, names) => {
    expect(popupNamesAt(MASERU, date)).toEqual(names);
  });

  // BND-02
  it('gives a Pin at Bloemfontein from 1870 to 1890 one part, with no gap on 1871-10-27', () => {
    const date = pinDateOf('BET', '1870', '1890');
    const rows = chainRowsOf(chainOf({ date }, date, BLOEMFONTEIN, DATA));

    expect(rows.map(({ name }) => name)).toEqual([
      'Bloemfontein',
      'Orange Free State',
    ]);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1871-10-26')).toBe(true);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1871-10-27')).toBe(true);
  });

  // BND-02
  it('gives a Pin at Kimberley from 1870 to 1880-10-14 the Free State, then Griqualand West', () => {
    const date = pinDateOf('BET', '1870', '1880-10-14');

    expect(chainRowsOf(chainOf({ date }, date, KIMBERLEY, DATA))).toEqual([
      {
        days: '1 January 1870 – 3 November 1871',
        name: 'Winburg',
        type: 'District',
      },
      {
        days: '1 January 1870 – 3 November 1871',
        name: 'Orange Free State',
        type: 'Republic',
      },
      {
        days: '4 November 1871 – 14 October 1880',
        name: 'Griqualand West',
        type: 'Colony',
      },
    ]);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1871-10-27', WEST, GRIQUATOWN, BOSHOF],
    ['1871-10-27', WEST, BOETSAP, KURUMAN],
    ['1871-11-03', BASUTOLAND, MASERU, FICKSBURG],
    ['1871-11-04', WEST, KIMBERLEY, BOSHOF],
    ['1871-11-04', REPUBLIC, BOSHOF, KIMBERLEY],
    ['1876-12-11', WEST, KIMBERLEY, STRIP],
    ['1876-12-11', REPUBLIC, STRIP, KIMBERLEY],
    ['1884-07-12', REPUBLIC, THABA_NCHU, MASERU],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-01
  it.each([NORTH_OF_KIMBERLEY, NEAR_POINT_G])(
    'keeps %j in the Free State until 1871-11-03 and in Griqualand West from 1871-11-04 to 1880-10-14, so the strip of 1876 only moves to the Free State',
    point => {
      expect(holds(REPUBLIC, point, '1871-11-03')).toBe(true);
      expect(holds(WEST, point, '1871-11-03')).toBe(false);
      expect(holds(WEST, point, '1871-11-04')).toBe(true);
      expect(holds(WEST, point, '1876-12-10')).toBe(true);
      expect(holds(WEST, point, '1876-12-11')).toBe(true);
      expect(holds(WEST, point, '1880-10-14')).toBe(true);
    }
  );

  // BND-01
  it('holds Thaba Nchu as a hole of the Free State until 1884-07-12', () => {
    expect(holds(REPUBLIC, THABA_NCHU, '1871-10-27')).toBe(false);
    expect(holds(REPUBLIC, THABA_NCHU, '1884-07-11')).toBe(false);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1884-07-11')).toBe(true);
  });

  // BND-05, MAP-01
  it('draws the colony and the republic dashed and Basutoland solid, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(7);
    expect(
      SHAPES.map(
        ({ confidence, polity, validFrom, validTo }) =>
          `${polity} ${fromDay(validFrom)} to ${fromDay(validTo!)} ${confidence}`
      )
    ).toEqual([
      `${WEST} 1871-10-27 to 1871-11-04 low`,
      `${BASUTOLAND} 1871-11-03 to 1910-05-31 high`,
      `${WEST} 1871-11-04 to 1876-12-11 low`,
      `${REPUBLIC} 1871-11-04 to 1876-12-11 low`,
      `${WEST} 1876-12-11 to 1880-10-15 low`,
      `${REPUBLIC} 1876-12-11 to 1884-07-12 low`,
      `${REPUBLIC} 1884-07-12 to 1900-05-24 low`,
    ]);
  });

  // BND-01, NFR-08
  it('cites a source and a page for each shape, and the precision day', () => {
    expect(CONFIGS).toHaveLength(7);
    expect(CONFIGS.map(({ precision }) => precision)).toEqual(
      Array<string>(7).fill('day')
    );
    expect(CONFIGS.map(({ source }) => source)).toEqual([
      'theal-history-1795',
      'hertslet-africa',
      'theal-history-1795',
      'theal-history-1795',
      'hertslet-africa',
      'hertslet-africa',
      'theal-history-1873',
    ]);
    expect(
      CONFIGS.map(({ note }) =>
        /\b(?:Hertslet|Theal)[^.]*, vol\. \d, pp?\. \d/.test(note)
      )
    ).toEqual(Array<boolean>(7).fill(true));
  });

  // BND-01
  it('says in the notes who placed each border and what no text gives', () => {
    const noteOf = (from: string, polity: string) =>
      configShapesOf([polity]).find(shape => shape.from === from)!.note;

    expect(noteOf('1871-10-27', WEST)).toContain('vol. 4, pp. 415 and 416');
    expect(noteOf('1871-10-27', WEST)).toContain('Barkly');
    expect(noteOf('1871-10-27', WEST)).toContain('Vetberg line');
    expect(noteOf('1871-10-27', WEST)).toContain('Bartholomew');
    expect(noteOf('1871-10-27', WEST)).toContain('17 July 1873');
    expect(noteOf('1871-11-04', WEST)).toContain('4 November 1871');
    expect(noteOf('1871-11-04', WEST)).toContain('Ford');
    expect(noteOf('1871-11-04', REPUBLIC)).toContain('19 December 1871');
    expect(noteOf('1871-11-04', REPUBLIC)).toContain('4 November 1871');
    expect(noteOf('1871-11-03', BASUTOLAND)).toContain('18 March 1884');
    expect(noteOf('1871-11-03', BASUTOLAND)).toContain('19 October 1891');
    expect(noteOf('1876-12-11', WEST)).toContain('13 July 1876');
    expect(noteOf('1876-12-11', WEST)).toContain('11 December 1876');
    expect(noteOf('1876-12-11', REPUBLIC)).toContain('Gideon Joubert');
    expect(noteOf('1884-07-12', REPUBLIC)).toContain('an estimate');
    expect(noteOf('1884-07-12', REPUBLIC)).toContain('19 October 1891');
  });
});
