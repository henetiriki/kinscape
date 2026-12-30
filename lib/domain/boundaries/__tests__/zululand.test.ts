import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  citationsOf,
  configShapesOf,
  DATA,
  expectDashedSpans,
  expectShapeStart,
  holds,
  noteOf,
  noticeNames,
  over,
  pinDateOf,
  popupRowsAt,
  rowsOfAt,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  ESHOWE,
  HLUHLUWE,
  KWANGWANASE,
  MANZINI,
  NDUMO,
  NONGOMA,
  PIETERMARITZBURG,
  SODWANA_BAY,
  UBOMBO,
  ULUNDI,
  VRYHEID,
  ZULULAND,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const NATAL = 'colony-of-natal';
const TONGALAND = 'tongaland';
const ZULU_LAND = 'zululand';

/** The shapes of the Spec. Natal has 6 older shapes, which start before 1871-10-27, and one from 1903-01-27. */
const SHAPES = sortedShapesOf(ZULULAND).filter(
  ({ validFrom }) =>
    validFrom >= toDay('1887-05-19') && validFrom < toDay('1900-01-01')
);

/** The shapes of the Spec, from the configs. */
const CONFIGS = configShapesOf(ZULULAND).filter(
  ({ from }) => from >= '1887-05-19' && from < '1900-01-01'
);

const FIVE = [
  ['1887-05-19', ZULU_LAND],
  ['1888-12-09', ZULU_LAND],
  ['1895-04-23', ZULU_LAND],
  ['1895-05-30', TONGALAND],
  ['1897-12-30', NATAL],
];

/** The cases where the popup and the notice give the same rows. */
const SAME_ROWS: [Point, string, string[][]][] = [
  [ESHOWE, '1897-12-29', [['Zululand', 'Colony']]],
  [NDUMO, '1895-04-22', []],
  [NDUMO, '1895-04-23', [['Zululand', 'Colony']]],
  [NDUMO, '1897-12-30', [['Colony of Natal', 'Colony']]],
  [KWANGWANASE, '1896-01-01', [['Tongaland', 'Protectorate']]],
  [
    PIETERMARITZBURG,
    '1871-10-27',
    [
      ['Pietermaritzburg', 'District'],
      ['Colony of Natal', 'Colony'],
    ],
  ],
  [
    PIETERMARITZBURG,
    '1899-10-10',
    [
      ['Pietermaritzburg', 'District'],
      ['Colony of Natal', 'Colony'],
    ],
  ],
];

describe('Natal, Zululand and Tongaland, 1871 to 1899', () => {
  // BND-01, BND-02, MAP-06
  it.each<[Point, string, string[][]]>([
    [ESHOWE, '1887-05-18', []],
    [ESHOWE, '1887-05-19', [['Zululand', 'Colony']]],
    [ESHOWE, '1897-12-30', [['Colony of Natal', 'Colony']]],
    [SODWANA_BAY, '1888-12-08', []],
    [SODWANA_BAY, '1888-12-09', [['Zululand', 'Colony']]],
    [KWANGWANASE, '1895-05-29', []],
    [KWANGWANASE, '1895-05-30', [['Tongaland', 'Protectorate']]],
    [KWANGWANASE, '1898-01-01', [['Colony of Natal', 'Colony']]],
    [
      PIETERMARITZBURG,
      '1880-01-01',
      [
        ['Pietermaritzburg', 'District'],
        ['Colony of Natal', 'Colony'],
      ],
    ],
    ...SAME_ROWS,
  ])(
    'shows the popup of %j on %s with the rows %j and no parent',
    (point, date, rows) => {
      expect(popupRowsAt(point, date)).toEqual(rows);
    }
  );

  // BND-01, BND-02
  it.each<[Point, string, string[][]]>([
    [ESHOWE, '1887-05-18', [['Zulu', 'Approximate area']]],
    [ESHOWE, '1887-05-19', [['Zululand', 'Colony']]],
    [
      ESHOWE,
      '1897-12-30',
      [
        ['Colony of Natal', 'Colony'],
        ['Zulu', 'Approximate area'],
      ],
    ],
    [SODWANA_BAY, '1888-12-08', [['Zulu', 'Approximate area']]],
    [SODWANA_BAY, '1888-12-09', [['Zululand', 'Colony']]],
    [KWANGWANASE, '1895-05-29', [['Amatonga (Tonga)', 'Approximate area']]],
    [KWANGWANASE, '1895-05-30', [['Tongaland', 'Protectorate']]],
    [
      KWANGWANASE,
      '1898-01-01',
      [
        ['Colony of Natal', 'Colony'],
        ['Amatonga (Tonga)', 'Approximate area'],
      ],
    ],
    [
      PIETERMARITZBURG,
      '1880-01-01',
      [
        ['Pietermaritzburg', 'District'],
        ['Colony of Natal', 'Colony'],
      ],
    ],
    ...SAME_ROWS,
  ])('names %j on %s with the rows %j', (point, date, rows) => {
    expect(noticeNames(point, date)).toEqual(rows);
  });

  // BND-02
  it('gives a Pin at Pietermaritzburg from 1870 to 1890 two rows, the district and Colony of Natal', () => {
    const date = pinDateOf('BET', '1870', '1890');

    expect(
      chainRowsOf(chainOf({ date }, date, PIETERMARITZBURG, DATA))
    ).toEqual([
      { name: 'Pietermaritzburg', type: 'District' },
      { name: 'Colony of Natal', type: 'Colony' },
    ]);
  });

  // BND-02
  it('gives a Pin at Eshowe from 1887 to 1898 Zululand, then the Colony of Natal, with no gap', () => {
    const date = pinDateOf('BET', '1887', '1898');

    expect(chainRowsOf(chainOf({ date }, date, ESHOWE, DATA))).toEqual([
      {
        days: '19 May 1887 – 29 December 1897',
        name: 'Zululand',
        type: 'Colony',
      },
      {
        days: '30 December 1897 – 31 December 1898',
        name: 'Colony of Natal',
        type: 'Colony',
      },
      {
        days: '1 January 1887 – 18 May 1887',
        name: 'Zulu',
        type: 'Approximate area',
      },
      {
        days: '30 December 1897 – 31 December 1898',
        name: 'Zulu',
        type: 'Approximate area',
      },
    ]);
    expect(
      over([ESHOWE.latitude, ESHOWE.longitude], '1897-12-29', '1897-12-31').map(
        ({ from, rows, to }) => [from, to, rows]
      )
    ).toEqual([
      ['1897-12-29', '1897-12-30', [['Zululand', 'colony']]],
      [
        '1897-12-30',
        '1897-12-31',
        [
          ['Colony of Natal', 'colony'],
          ['Zulu', 'area'],
        ],
      ],
    ]);
  });

  // BND-01
  it.each<[string, string, Point[], Point[]]>([
    [
      '1887-05-19',
      ZULU_LAND,
      [ESHOWE, ULUNDI, NONGOMA, HLUHLUWE],
      [VRYHEID, UBOMBO, SODWANA_BAY],
    ],
    ['1888-12-09', ZULU_LAND, [UBOMBO, SODWANA_BAY], [KWANGWANASE, NDUMO]],
    ['1895-04-23', ZULU_LAND, [NDUMO], [KWANGWANASE, MANZINI]],
    ['1895-05-30', TONGALAND, [KWANGWANASE], [NDUMO, SODWANA_BAY]],
    ['1897-12-30', NATAL, [ESHOWE, NDUMO, KWANGWANASE], [VRYHEID, MANZINI]],
  ])(
    'starts the shape of %s (%s) with each place inside and each place outside',
    (date, polity, inside, outside) => {
      expectShapeStart(SHAPES, [date, polity, inside[0], outside[0]]);
      for (const point of inside) {
        expect(holds(polity, point, date), `${date} inside`).toBe(true);
      }
      for (const point of outside) {
        expect(holds(polity, point, date), `${date} outside`).toBe(false);
      }
    }
  );

  // BND-01
  it('starts exactly the five shapes of the Spec, on the days of the Spec', () => {
    expect(
      SHAPES.map(({ polity, validFrom }) => `${polity} ${fromDay(validFrom)}`)
    ).toEqual(FIVE.map(([from, polity]) => `${polity} ${from}`));
  });

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(FIVE.length);
    expectDashedSpans(SHAPES, [
      `${ZULU_LAND} 1887-05-19 to 1888-12-09`,
      `${ZULU_LAND} 1888-12-09 to 1895-04-23`,
      `${ZULU_LAND} 1895-04-23 to 1897-12-30`,
      `${TONGALAND} 1895-05-30 to 1897-12-30`,
      `${NATAL} 1897-12-30 to 1903-01-27`,
    ]);
  });

  // BND-01
  it.each([ESHOWE, NDUMO, KWANGWANASE, UBOMBO])(
    'draws Natal alone at %j on 1899-10-11',
    point => {
      expect(
        rowsOfAt(ZULULAND, point, '1899-10-11').map(({ polity }) => polity)
      ).toEqual([NATAL]);
    }
  );

  // BND-01, NFR-08
  it('cites a source and a page for each shape, and the precision day', () => {
    expect(
      citationsOf(CONFIGS, /\b(Hertslet, vol\. 1|Theal, vol\. 2), pp?\. \d/)
    ).toEqual([
      ...Array.from({ length: 4 }, () => ({
        page: true,
        precision: 'day',
        source: 'hertslet-africa',
      })),
      { page: true, precision: 'day', source: 'theal-history-1873' },
    ]);
  });

  // BND-01
  it('runs the Natal of 1865 on to 1897-12-30, with Theal as its source', () => {
    const [last] = configShapesOf([NATAL]).filter(
      ({ from }) => from === '1865-09-13'
    );
    const [span] = sortedShapesOf([NATAL]).filter(
      ({ validFrom }) => validFrom === toDay('1865-09-13')
    );

    expect(span.validTo).toBe(toDay('1897-12-30'));
    expect(last.source).toBe('theal-history-1795');
    expect(last.note).toContain(
      'The border does not move until 30 December 1897.'
    );
  });

  // BND-01, NFR-08
  it('says in the notes who placed each border and what no text gives', () => {
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('pp. 202–203');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('14 May 1887');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('29 January 1883');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('(p. 201)');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('St Lucia Bay');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('18 December 1884');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('(p. 202)');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('Stieler');
    expect(noteOf(ZULU_LAND, '1887-05-19')).toContain('an estimate');
    expect(noteOf(ZULU_LAND, '1888-12-09')).toContain('pp. 203–204');
    expect(noteOf(ZULU_LAND, '1888-12-09')).toContain(
      'The notice gives only distances.'
    );
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('pp. 206–207');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('Umbegeza');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('Mdhlaleni');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('Sambane');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('sovereignty');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('3 May 1895');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('desired to place');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('Hansard');
    expect(noteOf(ZULU_LAND, '1895-04-23')).toContain('1910');
    expect(noteOf(TONGALAND, '1895-05-30')).toContain('p. 207');
    expect(noteOf(TONGALAND, '1895-05-30')).toContain('11 June 1895');
    expect(noteOf(TONGALAND, '1895-05-30')).toContain('6 July 1887');
    expect(noteOf(TONGALAND, '1895-05-30')).toContain('pp. 204–205');
    expect(noteOf(TONGALAND, '1895-05-30')).toContain('1910');
    expect(noteOf(NATAL, '1897-12-30')).toContain('vol. 2, p. 28');
    expect(noteOf(NATAL, '1897-12-30')).toContain('30 November');
    expect(noteOf(NATAL, '1897-12-30')).toContain('1 December 1897');
    expect(noteOf(NATAL, '1897-12-30')).toContain('31 December');
    expect(noteOf(NATAL, '1897-12-30')).toContain('(p. 205)');
    expect(noteOf(NATAL, '1897-12-30')).toContain('is an estimate');
    expect(noteOf(NATAL, '1897-12-30')).toContain('9 December 1888');
    expect(noteOf(NATAL, '1897-12-30')).toContain('Stieler (1891)');
    expect(noteOf(NATAL, '1897-12-30')).toContain('border of 1910');
  });
});
