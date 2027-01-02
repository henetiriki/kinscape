import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesBefore,
  configShapesOf,
  DATA,
  expectDashedSpans,
  expectShapeStart,
  noticeNames,
  pinDateOf,
  shapesBefore,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  HOEDSPRUIT,
  LEPHALALE,
  LYDENBURG,
  MANZINI,
  MUSINA,
  NEWCASTLE,
  NONGOMA,
  NORTH_VAAL,
  PHALABORWA,
  POLOKWANE,
  PRETORIA,
  RUSTENBURG,
  SCHWEIZER_RENEKE,
  UTRECHT,
  VRYHEID,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { chainOf, chainRowsOf } from '@ks/lib/domain/pins/chain.mts';

const REPUBLIC = 'south-african-republic';
const UTRECHT_REPUBLIC = 'utrecht';
const LYDENBURG_REPUBLIC = 'lydenburg';
const ZOUTPANSBERG = 'zoutpansberg';

/** The shapes that start before 1871-10-27. The republic has three more from 1881. */
const SHAPES = shapesBefore(NORTH_VAAL, '1871-10-27');

const CONFIGS = configShapesBefore(NORTH_VAAL, '1871-10-27');

/** The names of the four Polities and the Zulu area in the popup. */
const namesAt = (point: Point, date: string): (string | undefined)[] =>
  noticeNames(point, date).map(([name]) => name);

describe('the South African Republic, Utrecht, Lydenburg and Zoutpansberg, 1852 to 1871', () => {
  // MAP-06
  it('gives the popup of Pretoria in 1855 as the district of Rustenburg and a Republic with no parent', () => {
    expect(noticeNames(PRETORIA, '1855-01-01')).toEqual([
      ['Rustenburg', 'District'],
      ['South African Republic', 'Republic'],
    ]);
  });

  // BND-01, BND-02
  it.each<[Point, string, string[]]>([
    [PRETORIA, '1852-01-16', ['Potchefstroom', 'Winburg-Potchefstroom']],
    [PRETORIA, '1852-01-17', ['Potchefstroom', 'South African Republic']],
    [PRETORIA, '1852-11-19', ['Potchefstroom', 'South African Republic']],
    [PRETORIA, '1852-11-20', ['Rustenburg', 'South African Republic']],
    [UTRECHT, '1854-09-07', ['Zulu']],
    [UTRECHT, '1854-09-08', ['Utrecht Republic']],
    [UTRECHT, '1858-05-07', ['Utrecht Republic']],
    [UTRECHT, '1858-05-08', ['Lydenburg Republic']],
    [UTRECHT, '1860-04-03', ['Lydenburg Republic']],
    [UTRECHT, '1860-04-04', ['South African Republic']],
    [LYDENBURG, '1856-12-16', ['Lydenburg', 'South African Republic']],
    [LYDENBURG, '1856-12-17', ['Lydenburg Republic']],
    [LYDENBURG, '1858-01-01', ['Lydenburg Republic']],
    [LYDENBURG, '1862-01-01', ['Lydenburg', 'South African Republic']],
    [POLOKWANE, '1857-01-28', ['Zoutpansberg', 'South African Republic']],
    [POLOKWANE, '1857-01-29', ['Zoutpansberg']],
    [POLOKWANE, '1857-12-31', ['Zoutpansberg']],
    [POLOKWANE, '1858-01-01', ['Zoutpansberg', 'South African Republic']],
    [PRETORIA, '1871-10-26', ['South African Republic']],
    [PRETORIA, '1871-10-27', ['South African Republic']],
  ])('names %j on %s: %j', (point, date, names) => {
    expect(namesAt(point, date)).toEqual(names);
  });

  // BND-02
  it('gives a Pin at Utrecht from 1850 to 1861 no republic first, then the three republics in order', () => {
    const date = pinDateOf('BET', '1850', '1861');

    expect(chainRowsOf(chainOf({ date }, date, UTRECHT, DATA))).toEqual([
      {
        days: '8 September 1854 – 7 May 1858',
        name: 'Utrecht Republic',
        type: 'Republic',
      },
      {
        days: '8 May 1858 – 3 April 1860',
        name: 'Lydenburg Republic',
        type: 'Republic',
      },
      {
        days: '4 April 1860 – 31 December 1861',
        name: 'South African Republic',
        type: 'Republic',
      },
      {
        days: '1 January 1850 – 7 September 1854',
        name: 'Zulu',
        type: 'Approximate area',
      },
    ]);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1852-01-17', REPUBLIC, MUSINA, UTRECHT],
    ['1854-09-08', UTRECHT_REPUBLIC, UTRECHT, NEWCASTLE],
    ['1856-12-17', LYDENBURG_REPUBLIC, HOEDSPRUIT, UTRECHT],
    ['1856-12-17', REPUBLIC, PRETORIA, LYDENBURG],
    ['1857-01-29', ZOUTPANSBERG, LEPHALALE, RUSTENBURG],
    ['1857-01-29', REPUBLIC, RUSTENBURG, LEPHALALE],
    ['1858-01-01', REPUBLIC, LEPHALALE, LYDENBURG],
    ['1858-05-08', LYDENBURG_REPUBLIC, UTRECHT, VRYHEID],
    ['1860-04-04', REPUBLIC, LYDENBURG, VRYHEID],
    ['1861-08-05', REPUBLIC, VRYHEID, NONGOMA],
    ['1871-07-10', REPUBLIC, PHALABORWA, MANZINI],
    ['1871-10-17', REPUBLIC, PRETORIA, SCHWEIZER_RENEKE],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-05, MAP-01
  it('draws each shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(12);
    expectDashedSpans(SHAPES, [
      `${REPUBLIC} 1852-01-17 to 1856-12-17`,
      `${UTRECHT_REPUBLIC} 1854-09-08 to 1858-05-08`,
      `${LYDENBURG_REPUBLIC} 1856-12-17 to 1858-05-08`,
      `${REPUBLIC} 1856-12-17 to 1857-01-29`,
      `${REPUBLIC} 1857-01-29 to 1858-01-01`,
      `${ZOUTPANSBERG} 1857-01-29 to 1858-01-01`,
      `${REPUBLIC} 1858-01-01 to 1860-04-04`,
      `${LYDENBURG_REPUBLIC} 1858-05-08 to 1860-04-04`,
      `${REPUBLIC} 1860-04-04 to 1861-08-05`,
      `${REPUBLIC} 1861-08-05 to 1871-07-10`,
      `${REPUBLIC} 1871-07-10 to 1871-10-17`,
      `${REPUBLIC} 1871-10-17 to 1877-04-12`,
    ]);
  });

  // BND-01, NFR-08
  it('cites Theal for each shape with a page, and the precision day', () => {
    expect(CONFIGS).toHaveLength(12);
    expect(CONFIGS.map(({ precision }) => precision)).toEqual(
      CONFIGS.map(({ from }) => (from === '1858-01-01' ? 'month' : 'day'))
    );
    expect(CONFIGS.map(({ source }) => source)).toEqual(
      Array<string>(12).fill('theal-history-1795')
    );
    expect(
      CONFIGS.map(({ note }) => /\bvol\. \d, pp?\. \d/.test(note))
    ).toEqual(Array<boolean>(12).fill(true));
  });

  // BND-01
  it('says in the notes what Theal does not give, and who placed the border', () => {
    const noteOf = (from: string, polity: string) =>
      configShapesOf([polity]).find(shape => shape.from === from)!.note;

    expect(noteOf('1852-01-17', REPUBLIC)).toContain('no border but the Vaal');
    expect(noteOf('1852-01-17', REPUBLIC)).toContain('vol. 4, p. 211');
    expect(noteOf('1856-12-17', LYDENBURG_REPUBLIC)).toContain(
      'the two Swazi purchases'
    );
    expect(noteOf('1856-12-17', LYDENBURG_REPUBLIC)).toContain('an estimate');
    expect(noteOf('1857-01-29', ZOUTPANSBERG)).toContain('names no line');
    expect(noteOf('1857-01-29', ZOUTPANSBERG)).toContain('1864');
    expect(noteOf('1858-01-01', REPUBLIC)).toContain('15 January 1858');
    expect(noteOf('1858-01-01', REPUBLIC)).toContain('no day of union');
    expect(noteOf('1858-01-01', REPUBLIC)).toContain('only the month');
    expect(noteOf('1860-04-04', REPUBLIC)).toContain('Wakkerstroom');
    expect(noteOf('1861-08-05', REPUBLIC)).toContain('Wakkerstroom');
    expect(noteOf('1861-08-05', REPUBLIC)).toContain('Ketshwayo');
    expect(noteOf('1861-08-05', REPUBLIC)).toContain('February 1865');
    expect(noteOf('1871-07-10', REPUBLIC)).toContain('independent');
    expect(noteOf('1871-07-10', REPUBLIC)).toContain('29 April 1868');
    expect(noteOf('1871-07-10', REPUBLIC)).toContain('29 July 1869');
    expect(noteOf('1871-07-10', REPUBLIC)).toContain('10 July 1871');
    expect(noteOf('1871-10-17', REPUBLIC)).toContain('12 November 1869');
    expect(noteOf('1871-10-17', REPUBLIC)).toContain('17 October 1871');
    expect(noteOf('1871-10-17', REPUBLIC)).toContain('Makwassie');
  });
});
