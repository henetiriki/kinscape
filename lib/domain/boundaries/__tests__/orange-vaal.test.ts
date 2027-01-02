import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesBefore,
  configShapesOf,
  DATA,
  expectDashedSpans,
  expectShapeStart,
  holds,
  noticeNames,
  PHILIPPOLIS as PHILIPPOLIS_POSITION,
  pinDateOf,
  popupNamesAt,
  shapesBefore,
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
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const [latitude, longitude] = PHILIPPOLIS_POSITION;
const PHILIPPOLIS = { latitude, longitude };

const SOVEREIGNTY = 'orange-river-sovereignty';
const REPUBLIC = 'orange-free-state-republic';
const BASUTOLAND = 'lesotho';

/** The shapes of the three Polities that start before Griqualand West starts on 1871-10-27. */
const SHAPES = shapesBefore(ORANGE_VAAL, '1871-10-27');

const CONFIGS = configShapesBefore(ORANGE_VAAL, '1871-10-27');

describe('the Orange River Sovereignty, the Orange Free State and Basutoland, 1848 to 1871', () => {
  // MAP-06
  it('gives the popup of Bloemfontein in 1850 as a Colony with no parent', () => {
    expect(noticeNames(BLOEMFONTEIN, '1850-01-01')).toEqual([
      ['Griqua Land', 'District'],
      ['Orange River Sovereignty', 'Colony'],
    ]);
  });

  // BND-01
  it('gives the popup of Maseru in 1850 as the Sovereignty, then the Basotho area', () => {
    expect(noticeNames(MASERU, '1850-01-01')).toEqual([
      ['Griqua Land', 'District'],
      ['Orange River Sovereignty', 'Colony'],
      ['Basuto (Basotho)', 'Approximate area'],
    ]);
  });

  // BND-01, BND-02, MAP-01
  it.each<[Point, string, string[]]>([
    [BLOEMFONTEIN, '1848-02-02', []],
    [BLOEMFONTEIN, '1848-02-03', ['Orange River Sovereignty']],
    [BLOEMFONTEIN, '1849-03-30', ['Bloemfontein', 'Orange River Sovereignty']],
    [BLOEMFONTEIN, '1849-03-31', ['Griqua Land', 'Orange River Sovereignty']],
    [BLOEMFONTEIN, '1854-02-22', ['Griqua Land', 'Orange River Sovereignty']],
    [BLOEMFONTEIN, '1854-03-10', ['Griqua Land', 'Orange River Sovereignty']],
    [BLOEMFONTEIN, '1854-03-11', ['Bloemfontein', 'Orange Free State']],
    [MASERU, '1868-03-11', []],
    [MASERU, '1868-03-12', ['Basutoland']],
    [BLOEMFONTEIN, '1871-10-26', ['Bloemfontein', 'Orange Free State']],
    [MASERU, '1871-10-26', ['Basutoland']],
    [BLOEMFONTEIN, '1871-10-27', ['Bloemfontein', 'Orange Free State']],
    [MASERU, '1871-10-27', ['Basutoland']],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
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
  it('gives the popup of Bloemfontein on 1854-03-11 as a Republic with no parent', () => {
    expect(noticeNames(BLOEMFONTEIN, '1854-03-11')).toEqual([
      ['Bloemfontein', 'District'],
      ['Orange Free State', 'Republic'],
    ]);
  });

  // BND-01
  it('gives a Pin at Bloemfontein dated 1870 the Free State', () => {
    const date = pinDateOf('EXACT', '1870');

    expect(
      chainRowsOf(chainOf({ date }, date, BLOEMFONTEIN, DATA)).map(
        ({ name }) => name
      )
    ).toEqual(['Bloemfontein', 'Orange Free State']);
  });

  // BND-02
  it('gives a Pin at Bloemfontein dated ABT 1854 the two names of the district, the Sovereignty and the Free State, each with its days', () => {
    const date = pinDateOf('ABT', '1854');

    expect(chainRowsOf(chainOf({ date }, date, BLOEMFONTEIN, DATA))).toEqual([
      {
        days: '1 January 1852 – 10 March 1854',
        name: 'Griqua Land',
        type: 'District',
      },
      {
        days: '11 March 1854 – 31 December 1856',
        name: 'Bloemfontein',
        type: 'District',
      },
      {
        days: '1 January 1852 – 10 March 1854',
        name: 'Orange River Sovereignty',
        type: 'Colony',
      },
      {
        days: '11 March 1854 – 31 December 1856',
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
  it('holds Beersheba as a hole until 1858-10-15', () => {
    expect(holds(REPUBLIC, BEERSHEBA, '1858-10-14')).toBe(false);
    expect(holds(REPUBLIC, BEERSHEBA, '1858-10-15')).toBe(true);
    expect(holds(REPUBLIC, BLOEMFONTEIN, '1858-10-14')).toBe(true);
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
    ['1854-03-11', REPUBLIC, BLOEMFONTEIN, THABA_NCHU],
    ['1855-10-01', REPUBLIC, KIMBERLEY, DOUGLAS],
    ['1858-10-15', REPUBLIC, BEERSHEBA, ZASTRON],
    ['1860-02-13', REPUBLIC, BETHULIE, PHILIPPOLIS],
    ['1860-04-04', REPUBLIC, MEMEL, VOLKSRUST],
    ['1861-12-26', REPUBLIC, PHILIPPOLIS, WEPENER],
    ['1866-03-26', REPUBLIC, FICKSBURG, LERIBE],
    ['1866-04-03', REPUBLIC, LERIBE, MASERU],
    ['1868-03-12', BASUTOLAND, MASERU, MAFETENG],
    ['1869-02-12', REPUBLIC, WEPENER, MAFETENG],
    ['1869-02-12', BASUTOLAND, MAFETENG, LERIBE],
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
    expect(SHAPES).toHaveLength(15);
    expectDashedSpans(SHAPES, [
      `${SOVEREIGNTY} 1848-02-03 to 1854-03-11`,
      `${REPUBLIC} 1854-03-11 to 1855-10-01`,
      `${REPUBLIC} 1855-10-01 to 1858-10-15`,
      `${REPUBLIC} 1858-10-15 to 1860-02-13`,
      `${REPUBLIC} 1860-02-13 to 1860-04-04`,
      `${REPUBLIC} 1860-04-04 to 1861-12-26`,
      `${REPUBLIC} 1861-12-26 to 1866-03-26`,
      `${REPUBLIC} 1866-03-26 to 1866-04-03`,
      `${REPUBLIC} 1866-04-03 to 1869-02-12`,
      `${BASUTOLAND} 1868-03-12 to 1869-02-12`,
      `${BASUTOLAND} 1869-02-12 to 1870-04-11`,
      `${REPUBLIC} 1869-02-12 to 1870-04-11`,
      `${BASUTOLAND} 1870-04-11 to 1870-06-01`,
      `${REPUBLIC} 1870-04-11 to 1871-11-04`,
      `${BASUTOLAND} 1870-06-01 to 1871-11-03`,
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
    expect(noteOf('1854-03-11')).toContain(
      'Beersheba was the land of a mission'
    );
    expect(noteOf('1854-03-11')).toContain('11 March 1854');
    expect(noteOf('1854-03-11')).toContain('Jammerberg Drift');
    expect(noteOf('1854-03-11')).toContain('Ladybrand');
    expect(noteOf('1858-10-15')).toContain('15 October 1858');
    expect(noteOf('1860-02-13')).toContain('13 February 1860');
    expect(noteOf('1860-04-04')).toContain('Wakkerstroom');
    expect(noteOf('1855-10-01')).toContain('only the month');
    expect(noteOf('1861-12-26')).toContain(
      'South African Republic governed the land up to the Klip'
    );
    expect(noteOf('1866-04-03')).toContain('due north — by compass');
    expect(noteOf('1868-03-12')).toContain('due north — by compass');
    expect(noteOf('1868-03-12')).toContain('laid down no limits');
    expect(noteOf('1869-02-12', REPUBLIC)).toContain('3 May 1870');
    expect(noteOf('1869-02-12', BASUTOLAND)).toContain('3 May 1870');
    expect(noteOf('1870-06-01')).toContain('only the month');
  });
});
