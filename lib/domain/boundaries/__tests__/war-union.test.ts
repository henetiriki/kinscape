import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';
import type { Day } from '@ks/lib/domain/boundaries/types.ts';

import {
  citationsOf,
  configShapesOf,
  DATA,
  expectDashedSpans,
  expectShapeStart,
  noteOf,
  popupNamesAt,
  popupRowsAt,
  rowsOfAt,
  shapesBefore,
  sortedShapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BLOEMFONTEIN,
  CAPE_TOWN,
  MANZINI,
  MASERU,
  PIET_RETIEF,
  PRETORIA,
  UTRECHT,
  VOLKSRUST,
  VRYHEID,
  WAKKERSTROOM,
  WAR_UNION,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { boundaryCoverage } from '@ks/lib/domain/map/coverage.mts';
import { polityCollection } from '@ks/lib/domain/map/features.mts';

const NATAL = 'colony-of-natal';
const FREE_STATE = 'orange-free-state-republic';
const ORANGE_RIVER = 'orange-river-colony';
const REPUBLIC = 'south-african-republic';
const TRANSVAAL = 'transvaal-colony';

/** The shapes of the Spec. From 1910-05-31 Basutoland and Swaziland have the shapes of `today.geojson`. */
const SHAPES = shapesBefore(WAR_UNION, '1910-05-31').filter(
  ({ validFrom }) => validFrom > toDay('1899-10-11')
);

/** The shapes of a Polity in the configs that start after 1899-10-11. */
const configsOf = (polity: string) =>
  configShapesOf([polity]).filter(({ from }) => from > '1899-10-11');

/** The two claims on one land, with their first day. */
const CLAIMS: [string, string, string][] = [
  ['1900-05-24', FREE_STATE, ORANGE_RIVER],
  ['1900-09-01', REPUBLIC, TRANSVAAL],
];

describe('the colonies and the republics, 1899 to 1910', () => {
  // BND-02, BND-04, MAP-06, MAP-07
  it.each<[string, Point, string, string[]]>([
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1900-01-01',
      ['Bloemfontein', 'Orange Free State'],
    ],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1901-06-01',
      ['Bloemfontein', 'Orange Free State', 'Orange River Colony'],
    ],
    [
      'Pretoria',
      PRETORIA,
      '1901-06-01',
      ['South African Republic', 'Transvaal Colony'],
    ],
    ['Pretoria', PRETORIA, '1902-06-01', ['Transvaal Colony']],
    ['Vryheid', VRYHEID, '1903-01-26', ['Transvaal Colony']],
    ['Vryheid', VRYHEID, '1903-01-27', ['Colony of Natal']],
    ['Utrecht', UTRECHT, '1903-01-26', ['Transvaal Colony']],
    ['Utrecht', UTRECHT, '1903-01-27', ['Colony of Natal']],
    ['Wakkerstroom', WAKKERSTROOM, '1905-01-01', ['Transvaal Colony']],
    ['Volksrust', VOLKSRUST, '1905-01-01', ['Transvaal Colony']],
    ['Piet Retief', PIET_RETIEF, '1905-01-01', ['Transvaal Colony']],
    [
      'Cape Town',
      CAPE_TOWN,
      '1910-05-30',
      ['Cape District', 'Cape Colony (British)'],
    ],
    [
      'Cape Town',
      CAPE_TOWN,
      '1910-05-31',
      ['The Cape', 'Cape of Good Hope/Cape Province', 'Union of South Africa'],
    ],
  ])('names %s (%j) on %s: %j', (_place, point, date, names) => {
    expect(popupNamesAt(point, date)).toEqual(names);
  });

  // MAP-01, MAP-06
  it.each(['1899-10-11', '1905-01-01', '1910-05-30'])(
    'gives the popups of Maseru and Manzini on %s Basutoland and Swaziland, with no parent',
    date => {
      expect(popupRowsAt(MASERU, date)).toEqual([['Basutoland', 'Colony']]);
      expect(popupRowsAt(MANZINI, date)).toEqual([
        ['Swaziland', 'Protectorate'],
      ]);
    }
  );

  // BND-01, BND-04
  it.each<[string, Point, string, string[]]>([
    ['Bloemfontein', BLOEMFONTEIN, '1900-05-23', [FREE_STATE]],
    ['Bloemfontein', BLOEMFONTEIN, '1900-05-24', [FREE_STATE, ORANGE_RIVER]],
    ['Bloemfontein', BLOEMFONTEIN, '1902-05-30', [FREE_STATE, ORANGE_RIVER]],
    ['Bloemfontein', BLOEMFONTEIN, '1902-05-31', [ORANGE_RIVER]],
    ['Pretoria', PRETORIA, '1900-08-31', [REPUBLIC]],
    ['Pretoria', PRETORIA, '1900-09-01', [REPUBLIC, TRANSVAAL]],
    ['Pretoria', PRETORIA, '1902-05-30', [REPUBLIC, TRANSVAAL]],
    ['Pretoria', PRETORIA, '1902-05-31', [TRANSVAAL]],
  ])('gives %s (%j) on %s the claims %j', (_place, point, date, claims) => {
    expect(
      rowsOfAt(WAR_UNION, point, date)
        .map(({ polity }) => polity)
        .toSorted((a, b) => a.localeCompare(b))
    ).toEqual(claims);
  });

  // BND-04
  it.each(CLAIMS)(
    'gives the two claims of %s (%s and %s) the same land, both contested',
    (date, republic, colony) => {
      const [first, second] = [republic, colony].map(id =>
        SHAPES.find(
          ({ polity, validFrom }) => polity === id && validFrom === toDay(date)
        )!
      );

      expect([first.contested, second.contested]).toEqual([true, true]);
      expect(second.geometry).toEqual(first.geometry);
    }
  );

  // BND-04, MAP-07
  it.each<[string, Point, string, string[]]>([
    [
      'Pretoria',
      PRETORIA,
      '1901-06-01',
      ['Republic · contested claim', 'Colony · contested claim'],
    ],
    ['Pretoria', PRETORIA, '1902-06-01', ['Colony']],
    [
      'Bloemfontein',
      BLOEMFONTEIN,
      '1901-06-01',
      ['District', 'Republic · contested claim', 'Colony · contested claim'],
    ],
  ])(
    'marks the contested rows of the popup at %s (%j) on %s',
    (_place, point, date, types) => {
      expect(popupRowsAt(point, date).map(([, type]) => type)).toEqual(types);
    }
  );

  // BND-04, MAP-07
  it.each<[string, Point, string]>([
    ['Pretoria', PRETORIA, '1901-06-01'],
    ['Bloemfontein', BLOEMFONTEIN, '1901-06-01'],
  ])(
    'puts the claim of the map label first in the popup at %s (%j) on %s',
    (_place, point, date) => {
      const day = toDay(date);
      const [first, second] = popupRowsAt(point, date)
        .filter(([, type]) => type !== 'District')
        .map(([name]) => name);
      const label = polityCollection(DATA).features.find(
        ({ properties }) =>
          properties.name === first &&
          properties.other === second &&
          (properties.validFrom as Day) <= day &&
          (properties.validTo === null || day < (properties.validTo as Day))
      );

      expect(label).toBeDefined();
    }
  );

  // BND-04
  it('marks no other shape from 1900 as contested', () => {
    expect(
      sortedShapesOf(WAR_UNION).filter(
        ({ contested, validFrom }) =>
          contested && validFrom >= toDay('1900-01-01')
      )
    ).toHaveLength(2 * CLAIMS.length);
  });

  // BND-01
  it('draws a border on each day from 1652-04-06 to today', () => {
    expect(boundaryCoverage(DATA)).toEqual([
      { validFrom: toDay('1652-04-06'), validTo: null },
    ]);
  });

  // BND-01
  it.each<[string, string, Point, Point]>([
    ['1903-01-27', NATAL, VRYHEID, WAKKERSTROOM],
    ['1903-01-27', NATAL, UTRECHT, VOLKSRUST],
    ['1903-01-27', TRANSVAAL, PIET_RETIEF, VRYHEID],
  ])(
    'starts the shape of %s (%s) with a place inside and one outside',
    (...start) => {
      expectShapeStart(SHAPES, start);
    }
  );

  // BND-05, MAP-01
  it('draws each new shape dashed, with the days of the Spec', () => {
    expect(SHAPES).toHaveLength(8);
    expectDashedSpans(SHAPES, [
      `${FREE_STATE} 1900-05-24 to 1902-05-31`,
      `${ORANGE_RIVER} 1900-05-24 to 1902-05-31`,
      `${REPUBLIC} 1900-09-01 to 1902-05-31`,
      `${TRANSVAAL} 1900-09-01 to 1902-05-31`,
      `${ORANGE_RIVER} 1902-05-31 to 1910-05-31`,
      `${TRANSVAAL} 1902-05-31 to 1903-01-27`,
      `${NATAL} 1903-01-27 to 1910-05-31`,
      `${TRANSVAAL} 1903-01-27 to 1910-05-31`,
    ]);
  });

  // BND-01, NFR-08
  it.each<[string, string[]]>([
    [NATAL, ['natal-handbook-1911']],
    [FREE_STATE, ['hertslet-africa']],
    [ORANGE_RIVER, ['hertslet-africa', 'eybers-select-documents']],
    [REPUBLIC, ['hertslet-africa']],
    [
      TRANSVAAL,
      ['hertslet-africa', 'eybers-select-documents', 'natal-handbook-1911'],
    ],
  ])(
    'cites the sources of %s (%j), a page and the precision day',
    (polity, sources) => {
      expect(
        citationsOf(
          configsOf(polity),
          /^(Hertslet, vol\. 1|Eybers|Natal handbook \(1911\)), pp?\. \d/
        )
      ).toEqual(
        sources.map(source => ({ page: true, precision: 'day', source }))
      );
    }
  );

  // BND-01, NFR-08
  it.each<[string, string, string[]]>([
    [
      'cape-colony',
      '1895-11-16',
      [
        'pp. 177 and 179',
        'null and void" (Creswicke, vol. 2, p. 70)',
        'vol. 2, p. 155',
        'took no effect',
      ],
    ],
    [
      'lesotho',
      '1871-11-03',
      ['The sources give no change of the border', 'December 1908'],
    ],
    [
      'eswatini',
      '1895-02-13',
      [
        '1 September 1900',
        '25 June 1903 (p. 254)',
        '1 December 1906 (p. 255)',
        'No act declared a protectorate',
      ],
    ],
    [NATAL, '1897-12-30', ['Upper Tugela', 'vol. 2, p. 54', 'took no effect']],
    [
      NATAL,
      '1903-01-27',
      [
        '19 November 1902',
        'pp. 205–206',
        'border of 1910',
        'an estimate',
        'Harrismith and Vrede',
        'vol. 19, p. 263',
      ],
    ],
    [FREE_STATE, '1900-05-24', ['24 May 1900', 'its own claim', 'p. 347']],
    [
      ORANGE_RIVER,
      '1900-05-24',
      ['28 May 1900', 'vol. 5, p. 184', 'pp. 344–345'],
    ],
    [
      ORANGE_RIVER,
      '1902-05-31',
      ['24 June 1902', '23 June 1902', 'p. lxvii', 'Harrismith and Vrede'],
    ],
    [REPUBLIC, '1900-09-01', ['1 September 1900', 'its own claim', 'p. 347']],
    [
      TRANSVAAL,
      '1900-09-01',
      ['"The Transvaal"', '25 October 1900', 'vol. 6, p. 125'],
    ],
    [TRANSVAAL, '1902-05-31', ['21 June 1902', '2 August 1901', 'p. lxxiv']],
    [TRANSVAAL, '1903-01-27', ['19 November 1902', 'border of 1910']],
  ])('says in the note of %s from %s: %j', (polity, from, texts) => {
    for (const text of texts) {
      expect(noteOf(polity, from)).toContain(text);
    }
  });
});
