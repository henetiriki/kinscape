import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  DATA,
  expectDashedSpans,
  expectShapeStart,
  holds,
  noteOf,
  pinDateOf,
  popupNamesAt,
  popupRowsAt,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  CHRISTIANA,
  GOSHEN_EAST,
  LOUWSBURG,
  MAHIKENG,
  MANZINI,
  MBABANE,
  NONGOMA,
  NQUTU,
  PIET_RETIEF,
  PONGOLO_STRIP,
  PRETORIA,
  STELLALAND_EAST,
  TAUNG,
  TRANSVAAL,
  ULUNDI,
  UTRECHT,
  VRYBURG,
  VRYHEID,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const REPUBLIC = 'south-african-republic';
const BRITISH = 'british-transvaal';
const NIEUWE = 'nieuwe-republiek';
const SWAZILAND = 'eswatini';

/** The shapes of the Spec. The republic has 8 older shapes, which start before 1877-04-12, and Swaziland has the shapes of `today.geojson` from 1910. */
const SHAPES = sortedShapesOf(TRANSVAAL).filter(
  ({ validFrom }) =>
    validFrom >= toDay('1877-04-12') && validFrom < toDay('1900-01-01')
);

/** The shapes of the Spec, from the configs. */
const CONFIGS = TRANSVAAL.flatMap(polity => configShapesOf([polity])).filter(
  ({ from }) => from >= '1877-04-12'
);

describe('the Transvaal, the Nieuwe Republiek and Swaziland, 1871 to 1899', () => {
  // BND-02, MAP-06
  it.each<[Point, string, string[][]]>([
    [PRETORIA, '1879-01-01', [['British Transvaal', 'Colony']]],
    [PRETORIA, '1882-01-01', [['South African Republic', 'Republic']]],
    [VRYHEID, '1886-01-01', [['Nieuwe Republiek', 'Republic']]],
    [MANZINI, '1896-01-01', [['Swaziland', 'Protectorate']]],
  ])(
    'shows the popup of %j on %s with the rows %j and no parent',
    (point, date, rows) => {
      const shown = popupRowsAt(point, date);

      expect(shown).toEqual(rows);
    }
  );

  // BND-01, BND-02
  it.each<[Point, string, string[]]>([
    [PRETORIA, '1871-10-27', ['South African Republic']],
    [PRETORIA, '1877-04-11', ['South African Republic']],
    [PRETORIA, '1877-04-12', ['British Transvaal']],
    [PRETORIA, '1881-08-07', ['British Transvaal']],
    [PRETORIA, '1881-08-08', ['South African Republic']],
    [VRYHEID, '1881-08-07', ['British Transvaal']],
    [VRYHEID, '1881-08-08', []],
    [VRYHEID, '1884-08-15', []],
    [VRYHEID, '1884-08-16', ['Nieuwe Republiek']],
    [VRYHEID, '1888-07-01', ['Nieuwe Republiek']],
    [VRYHEID, '1888-07-02', ['South African Republic']],
    [MANZINI, '1895-02-12', []],
    [MANZINI, '1895-02-13', ['Swaziland']],
    [MANZINI, '1899-10-10', ['Swaziland']],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
  });

  // BND-01
  it('holds the south-west place in the republic from 1884-08-08, and not before', () => {
    expect(holds(REPUBLIC, STELLALAND_EAST, '1884-08-07')).toBe(false);
    expect(holds(REPUBLIC, STELLALAND_EAST, '1884-08-08')).toBe(true);
  });

  // BND-02
  it('gives a Pin at Pretoria from 1870 to 1890 the republic, the British Transvaal and the republic, with no gap', () => {
    const date = pinDateOf('BET', '1870', '1890');

    expect(chainRowsOf(chainOf({ date }, date, PRETORIA, DATA))).toEqual([
      {
        days: '1 January 1870 – 11 April 1877',
        name: 'South African Republic',
        type: 'Republic',
      },
      {
        days: '12 April 1877 – 7 August 1881',
        name: 'British Transvaal',
        type: 'Colony',
      },
      {
        days: '8 August 1881 – 31 December 1890',
        name: 'South African Republic',
        type: 'Republic',
      },
    ]);
  });

  // BND-02
  it('gives a Pin at Vryheid from 1880 to 1890 the British Transvaal, no boundary, the Nieuwe Republiek and the republic', () => {
    const date = pinDateOf('BET', '1880', '1890');

    expect(chainRowsOf(chainOf({ date }, date, VRYHEID, DATA))).toEqual([
      {
        days: '1 January 1880 – 7 August 1881',
        name: 'British Transvaal',
        type: 'Colony',
      },
      { days: '8 August 1881 – 15 August 1884', name: 'No boundary known' },
      {
        days: '16 August 1884 – 1 July 1888',
        name: 'Nieuwe Republiek',
        type: 'Republic',
      },
      {
        days: '2 July 1888 – 31 December 1890',
        name: 'South African Republic',
        type: 'Republic',
      },
    ]);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1877-04-12', BRITISH, PRETORIA, TAUNG],
    ['1877-04-12', BRITISH, VRYHEID, MANZINI],
    ['1877-04-12', BRITISH, VRYBURG, MANZINI],
    ['1881-08-08', REPUBLIC, PRETORIA, MANZINI],
    ['1881-08-08', REPUBLIC, UTRECHT, VRYHEID],
    ['1881-08-08', REPUBLIC, CHRISTIANA, VRYBURG],
    ['1881-08-08', REPUBLIC, PONGOLO_STRIP, STELLALAND_EAST],
    ['1884-08-08', REPUBLIC, STELLALAND_EAST, VRYBURG],
    ['1884-08-08', REPUBLIC, GOSHEN_EAST, MAHIKENG],
    ['1884-08-08', REPUBLIC, PRETORIA, VRYHEID],
    ['1884-08-16', NIEUWE, VRYHEID, UTRECHT],
    ['1884-08-16', NIEUWE, LOUWSBURG, ULUNDI],
    ['1884-08-16', NIEUWE, VRYHEID, NONGOMA],
    ['1884-08-16', NIEUWE, LOUWSBURG, NQUTU],
    ['1888-07-02', REPUBLIC, VRYHEID, ULUNDI],
    ['1888-07-02', REPUBLIC, LOUWSBURG, NONGOMA],
    ['1888-07-02', REPUBLIC, VRYHEID, NQUTU],
    ['1895-02-13', SWAZILAND, MANZINI, PONGOLO_STRIP],
    ['1895-02-13', SWAZILAND, MBABANE, PIET_RETIEF],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(6);
    expectDashedSpans(SHAPES, [
      `${BRITISH} 1877-04-12 to 1881-08-08`,
      `${REPUBLIC} 1881-08-08 to 1884-08-08`,
      `${REPUBLIC} 1884-08-08 to 1888-07-02`,
      `${NIEUWE} 1884-08-16 to 1888-07-02`,
      `${REPUBLIC} 1888-07-02 to 1899-10-11`,
      `${SWAZILAND} 1895-02-13 to 1899-10-11`,
    ]);
  });

  // BND-01
  it('draws no shape of the Spec on 1899-10-11', () => {
    for (const polity of TRANSVAAL) {
      for (const point of [PRETORIA, VRYHEID, MANZINI, PONGOLO_STRIP]) {
        expect(holds(polity, point, '1899-10-11')).toBe(false);
      }
    }

    expect(SHAPES.every(({ validTo }) => validTo! <= toDay('1899-10-11'))).toBe(
      true
    );
  });

  // BND-01, NFR-08
  it('cites a source and a page for each shape, and the precision day', () => {
    const cited = CONFIGS.map(({ note, precision, source }) => ({
      page: /\bHertslet, vol\. 1, pp?\. \d/.test(note),
      precision,
      source,
    }));

    expect(cited).toEqual(
      Array.from({ length: 6 }, () => ({
        page: true,
        precision: 'day',
        source: 'hertslet-africa',
      }))
    );
  });

  // BND-01
  it('runs the republic of 1870 on to 1877-04-12, with Theal as its source', () => {
    const [last] = configShapesOf([REPUBLIC]).filter(
      ({ from }) => from === '1870-02-19'
    );

    expect(last.to).toBe('1877-04-12');
    expect(last.source).toBe('theal-history-1795');
    expect(last.note).toContain('The line runs on to 12 April 1877.');
  });

  // BND-01, NFR-08
  it('says in the notes who placed each border and what no text gives', () => {
    expect(noteOf(BRITISH, '1877-04-12')).toContain('pp. 222–223');
    expect(noteOf(BRITISH, '1877-04-12')).toContain(
      'The proclamation of 1877 gives no line.'
    );
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain('pp. 224–227');
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain(
      '"Transvaal State" (p. 224)'
    );
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain('Little Free State');
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain('(p. 243)');
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain('an estimate');
    expect(noteOf(REPUBLIC, '1881-08-08')).toContain('Bartholomew (1885)');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('pp. 231–232');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('27 February');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('8 August 1884');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('vol. 2, p. 156');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('5 August 1885');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('pp. 236–237');
    expect(noteOf(REPUBLIC, '1884-08-08')).toContain('Bartholomew (1885)');
    expect(noteOf(NIEUWE, '1884-08-16')).toContain('pp. 237–241');
    expect(noteOf(NIEUWE, '1884-08-16')).toContain('16 August 1884');
    expect(noteOf(NIEUWE, '1884-08-16')).toContain('22 October 1886');
    expect(noteOf(NIEUWE, '1884-08-16')).toContain('pp. 22 and 26');
    expect(noteOf(NIEUWE, '1884-08-16')).toContain('Stieler');
    expect(noteOf(REPUBLIC, '1888-07-02')).toContain('pp. 239–240');
    expect(noteOf(REPUBLIC, '1888-07-02')).toContain('11 September 1887');
    expect(noteOf(REPUBLIC, '1888-07-02')).toContain('vol. 2, p. 27');
    expect(noteOf(REPUBLIC, '1888-07-02')).toContain('Bartholomew (1885)');
    expect(noteOf(SWAZILAND, '1895-02-13')).toContain(
      'pp. 224–225, 254–256 and 260'
    );
    expect(noteOf(SWAZILAND, '1895-02-13')).toContain(
      'without the incorporation of Swaziland'
    );
    expect(noteOf(SWAZILAND, '1895-02-13')).toContain('Natural Earth');
    expect(noteOf(SWAZILAND, '1895-02-13')).toContain('1910');
  });
});
