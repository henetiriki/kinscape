import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Pin } from '@ks/lib/domain/pins/types.ts';

import {
  configShapesOf,
  DATA,
  expectShapeStart,
  holds,
  PHILIPPOLIS as PHILIPPOLIS_POSITION,
  shapesOfAny,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BEERSHEBA,
  BETHULIE,
  BLOEMFONTEIN,
  DOUGLAS,
  FICKSBURG,
  KIMBERLEY,
  LERIBE,
  MAFETENG,
  MASERU,
  MEMEL,
  ORANGE_VAAL,
  QUTHING,
  THABA_NCHU,
  VOLKSRUST,
  WEPENER,
  ZASTRON,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { fuzzyDateOf } from '@ks/lib/domain/dates/fuzzy-date.mts';
import { chainOf, chainOn, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const [latitude, longitude] = PHILIPPOLIS_POSITION;
const PHILIPPOLIS = { latitude, longitude };

const SOVEREIGNTY = 'orange-river-sovereignty';
const REPUBLIC = 'orange-free-state-republic';
const BASUTOLAND = 'lesotho';

/** The shapes of the three Polities before the Cape takes Basutoland. Basutoland has later shapes from 1910. */
const SHAPES = shapesOfAny(ORANGE_VAAL)
  .filter(({ validFrom }) => validFrom < toDay('1900-01-01'))
  .toSorted(
    (a, b) => a.validFrom - b.validFrom || a.polity.localeCompare(b.polity)
  );

const CONFIGS = configShapesOf(ORANGE_VAAL);

const noticeNames = (point: Point, date: string) =>
  chainOn(point, toDay(date), DATA).map(({ name, type }) => [name, type]);

/** The names of all Polities in the popup, with no area. */
const orangeVaalAt = (point: Point, date: string): (string | undefined)[] =>
  noticeNames(point, date)
    .filter(([, type]) => type !== 'Approximate area')
    .map(([name]) => name);

describe('the Orange River Sovereignty, the Orange Free State and Basutoland, 1848 to 1871', () => {
  // MAP-06
  it('gives the popup of Bloemfontein in 1850 as a Colony with no parent', () => {
    expect(noticeNames(BLOEMFONTEIN, '1850-01-01')).toEqual([
      ['Orange River Sovereignty', 'Colony'],
    ]);
  });

  // BND-01
  it('gives the popup of Maseru in 1850 as the Sovereignty, then the Basotho area', () => {
    expect(noticeNames(MASERU, '1850-01-01')).toEqual([
      ['Orange River Sovereignty', 'Colony'],
      ['Basuto (Basotho)', 'Approximate area'],
    ]);
  });

  // BND-01, BND-02, MAP-01
  it.each<[Point, string, string[]]>([
    [BLOEMFONTEIN, '1848-02-02', []],
    [BLOEMFONTEIN, '1848-02-03', ['Orange River Sovereignty']],
    [BLOEMFONTEIN, '1854-02-22', ['Orange River Sovereignty']],
    [BLOEMFONTEIN, '1854-02-23', ['Orange Free State']],
    [MASERU, '1868-03-11', []],
    [MASERU, '1868-03-12', ['Basutoland']],
    [BLOEMFONTEIN, '1871-10-26', ['Orange Free State']],
    [MASERU, '1871-10-26', ['Basutoland']],
    [BLOEMFONTEIN, '1871-10-27', []],
    [MASERU, '1871-10-27', []],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(orangeVaalAt(point, date)).toEqual(names);
  });

  // MAP-01
  it('gives the popup of Maseru on 1868-03-12 as a Colony with no parent', () => {
    expect(
      noticeNames(MASERU, '1868-03-12').filter(
        ([, type]) => type !== 'Approximate area'
      )
    ).toEqual([['Basutoland', 'Colony']]);
  });

  // BND-02
  it('gives the popup of Bloemfontein on 1854-02-23 as a Republic with no parent', () => {
    expect(noticeNames(BLOEMFONTEIN, '1854-02-23')).toEqual([
      ['Orange Free State', 'Republic'],
    ]);
  });

  // BND-01
  it('gives a Pin at Bloemfontein dated 1870 the Free State', () => {
    const date = fuzzyDateOf('EXACT', '1870') as unknown as Pin['date'];

    expect(
      chainRowsOf(chainOf({ date }, date, BLOEMFONTEIN, DATA)).map(
        ({ name }) => name
      )
    ).toEqual(['Orange Free State']);
  });

  // BND-02
  it('gives a Pin at Bloemfontein dated ABT 1854 the Sovereignty and the Free State, each with its days', () => {
    const date = fuzzyDateOf('ABT', '1854') as unknown as Pin['date'];

    expect(chainRowsOf(chainOf({ date }, date, BLOEMFONTEIN, DATA))).toEqual([
      {
        days: '1 January 1852 – 22 February 1854',
        name: 'Orange River Sovereignty',
        type: 'Colony',
      },
      {
        days: '23 February 1854 – 31 December 1856',
        name: 'Orange Free State',
        type: 'Republic',
      },
    ]);
  });

  // BND-01
  it('leaves Thaba Nchu outside the Free State in 1870, with the Rolong area', () => {
    expect(noticeNames(THABA_NCHU, '1870-01-01')).toEqual([
      ['Barolong (Rolong)', 'Approximate area'],
    ]);
  });

  // BND-01, BND-06
  it('holds Beersheba as a hole until 1858-09-29', () => {
    expect(holds(REPUBLIC, BEERSHEBA, '1858-09-28')).toBe(false);
    expect(holds(REPUBLIC, BEERSHEBA, '1858-09-29')).toBe(true);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1858-09-28')).toBe(true);
  });

  // BND-01, BND-06
  it('holds Thaba Nchu as a hole from 1866-04-03, inside the Free State', () => {
    expect(holds(REPUBLIC, THABA_NCHU, '1866-04-03')).toBe(false);
    expect(holds(REPUBLIC, THABA_NCHU, '1870-01-01')).toBe(false);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1866-04-03')).toBe(true);
    expect(holds(REPUBLIC, MASERU, '1866-04-03')).toBe(false);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1848-02-03', SOVEREIGNTY, MASERU, QUTHING],
    ['1854-02-23', REPUBLIC, BLOEMFONTEIN, THABA_NCHU],
    ['1855-10-01', REPUBLIC, KIMBERLEY, DOUGLAS],
    ['1858-09-29', REPUBLIC, BEERSHEBA, ZASTRON],
    ['1859-10-08', REPUBLIC, BETHULIE, PHILIPPOLIS],
    ['1861-12-26', REPUBLIC, PHILIPPOLIS, WEPENER],
    ['1866-03-26', REPUBLIC, FICKSBURG, LERIBE],
    ['1866-04-03', REPUBLIC, LERIBE, MASERU],
    ['1868-03-12', BASUTOLAND, MASERU, MAFETENG],
    ['1869-02-12', REPUBLIC, WEPENER, MAFETENG],
    ['1869-02-12', BASUTOLAND, MAFETENG, LERIBE],
    ['1870-02-19', REPUBLIC, MEMEL, VOLKSRUST],
    ['1870-04-11', REPUBLIC, FICKSBURG, LERIBE],
    ['1870-04-11', BASUTOLAND, LERIBE, QUTHING],
    ['1870-06-01', BASUTOLAND, QUTHING, FICKSBURG],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES.map(({ confidence }) => confidence)).toEqual(
      Array<string>(15).fill('low')
    );
    expect(
      SHAPES.map(
        ({ polity, validFrom, validTo }) =>
          `${polity} ${fromDay(validFrom)} to ${validTo === null ? 'the end' : fromDay(validTo)}`
      )
    ).toEqual([
      `${SOVEREIGNTY} 1848-02-03 to 1854-02-23`,
      `${REPUBLIC} 1854-02-23 to 1855-10-01`,
      `${REPUBLIC} 1855-10-01 to 1858-09-29`,
      `${REPUBLIC} 1858-09-29 to 1859-10-08`,
      `${REPUBLIC} 1859-10-08 to 1861-12-26`,
      `${REPUBLIC} 1861-12-26 to 1866-03-26`,
      `${REPUBLIC} 1866-03-26 to 1866-04-03`,
      `${REPUBLIC} 1866-04-03 to 1869-02-12`,
      `${BASUTOLAND} 1868-03-12 to 1869-02-12`,
      `${BASUTOLAND} 1869-02-12 to 1870-04-11`,
      `${REPUBLIC} 1869-02-12 to 1870-02-19`,
      `${REPUBLIC} 1870-02-19 to 1870-04-11`,
      `${BASUTOLAND} 1870-04-11 to 1870-06-01`,
      `${REPUBLIC} 1870-04-11 to 1871-10-27`,
      `${BASUTOLAND} 1870-06-01 to 1871-10-27`,
    ]);
  });

  // BND-01, NFR-08
  it('cites Theal for each shape with a page, and names the precision', () => {
    expect(CONFIGS).toHaveLength(15);
    expect(
      CONFIGS.map(({ precision }) => precision).filter(
        precision => precision !== 'day'
      )
    ).toEqual(['month', 'month']);
    expect(CONFIGS.map(({ source }) => source)).toEqual(
      Array<string>(15).fill('theal-history-1795')
    );
    expect(
      CONFIGS.map(({ note }) => /\bvol\. \d, pp?\. \d/.test(note))
    ).toEqual(Array<boolean>(15).fill(true));
  });

  // BND-01
  it('says in the notes what Theal gives only, and who placed the border', () => {
    const noteOf = (from: string, polity?: string) => {
      const found = configShapesOf(polity ? [polity] : ORANGE_VAAL).find(
        shape => shape.from === from
      )!;

      return found.note;
    };

    expect(noteOf('1848-02-03')).toContain('proclamation');
    expect(noteOf('1848-02-03')).toContain('reserves');
    expect(noteOf('1848-02-03')).toContain('18 December 1849');
    expect(noteOf('1854-02-23')).toContain(
      'Beersheba was the land of a mission'
    );
    expect(noteOf('1855-10-01')).toContain('only the month');
    expect(noteOf('1861-12-26')).toContain(
      'South African Republic claimed the land up to the Klip'
    );
    expect(noteOf('1866-04-03')).toContain('due north — by compass');
    expect(noteOf('1868-03-12')).toContain('due north — by compass');
    expect(noteOf('1868-03-12')).toContain('laid down no limits');
    expect(noteOf('1869-02-12', REPUBLIC)).toContain('3 May 1870');
    expect(noteOf('1869-02-12', BASUTOLAND)).toContain('3 May 1870');
    expect(noteOf('1870-06-01')).toContain('only the month');
  });
});
