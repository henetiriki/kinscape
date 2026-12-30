import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type {
  Point,
  Position,
} from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configShapesOf,
  DATA,
  expectShapeStart,
  FORT_BEAUFORT,
  over,
  PEDDIE,
  popupRowsAt,
  shapesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  BATHURST,
  BEAUFORT_WEST,
  BEDFORD,
  BELLVILLE,
  BOTRIVIER,
  BREDASDORP,
  CALEDON,
  CALITZDORP,
  CAPE_TOWN,
  CLANWILLIAM,
  COLESBERG,
  CRADOCK,
  FRASERBURG,
  GENADENDAL,
  GEORGE,
  GRAAFF_REINET,
  HUMANSDORP,
  KIRKWOOD,
  MALMESBURY,
  MIDDELBURG_CAPE,
  PAARL,
  PIKETBERG,
  PORT_ELIZABETH,
  PRINCE_ALBERT,
  RICHMOND,
  RIVERSDALE,
  SIMONS_TOWN,
  SOMERSET_EAST,
  STELLENBOSCH,
  SWELLENDAM,
  TARKASTAD,
  TULBAGH,
  UITENHAGE,
  VELDDRIF,
  VICTORIA_WEST,
  WORCESTER,
  WYNBERG,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { boundaryFile } from '@ks/lib/domain/map/features.mts';
import { loadCoastline } from '@ks/server/boundaries/load.mts';

/** A place of `cape-lookup.ts`, as a Point. */
const point = ([latitude, longitude]: Position): Point => ({
  latitude,
  longitude,
});

const CD = 'cape-district';
const ST = 'stellenbosch-district';
const SW = 'swellendam-district';
const GR = 'graaff-reinet-district';
const DISTRICTS = [CD, ST, SW, GR];

const HE = 'theal-history';
const S = 'theal-history-1795';
const G29 = 'cape-gazette-1829';
const G37 = 'cape-gazette-1837';
const G48 = 'cape-gazette-1848';

type Row = [
  polity: string,
  from: string,
  precision: string,
  source: string,
  inside: Point,
  outside: Point,
];

/** Each shape of the plan of M4.6.6, part 2, "Shapes": the shape of a colony move comes after the shape that it follows. */
const ROWS: Row[] = [
  [CD, '1685-07-16', 'day', HE, CAPE_TOWN, STELLENBOSCH],
  [CD, '1711-12-15', 'day', HE, BELLVILLE, STELLENBOSCH],
  [CD, '1745-08-31', 'day', HE, MALMESBURY, PAARL],
  [CD, '1814-05-24', 'day', S, CAPE_TOWN, SIMONS_TOWN],
  [CD, '1824-03-05', 'day', S, VELDDRIF, CLANWILLIAM],
  [CD, '1829-01-28', 'day', G29, PIKETBERG, CLANWILLIAM],
  [CD, '1834-07-01', 'day', S, SIMONS_TOWN, STELLENBOSCH],
  [CD, '1839-01-23', 'day', S, CAPE_TOWN, WYNBERG],
  [CD, '1848-03-08', 'day', S, CAPE_TOWN, SIMONS_TOWN],
  [ST, '1685-07-16', 'day', HE, STELLENBOSCH, CAPE_TOWN],
  [ST, '1687-10-16', 'day', HE, PAARL, TULBAGH],
  [ST, '1700-07-31', 'day', HE, TULBAGH, SWELLENDAM],
  [ST, '1711-12-15', 'day', HE, STELLENBOSCH, BELLVILLE],
  [ST, '1745-08-31', 'day', HE, PAARL, SWELLENDAM],
  [ST, '1770-02-13', 'day', HE, GRAAFF_REINET, SOMERSET_EAST],
  [ST, '1775-07-11', 'day', HE, SOMERSET_EAST, PORT_ELIZABETH],
  [ST, '1778-10-04', 'day', HE, MIDDELBURG_CAPE, BATHURST],
  [ST, '1780-11-14', 'day', HE, BATHURST, point(PEDDIE)],
  [ST, '1785-12-13', 'day', HE, STELLENBOSCH, GRAAFF_REINET],
  [ST, '1798-07-14', 'day', HE, TULBAGH, FRASERBURG],
  [ST, '1804-07-11', 'day', S, STELLENBOSCH, TULBAGH],
  [ST, '1804-09-18', 'day', S, STELLENBOSCH, WORCESTER],
  [ST, '1808-02-01', 'day', S, STELLENBOSCH, PIKETBERG],
  [ST, '1811-04-23', 'day', S, STELLENBOSCH, GENADENDAL],
  [ST, '1829-01-28', 'day', G29, BOTRIVIER, CALEDON],
  [ST, '1839-01-23', 'day', S, STELLENBOSCH, PAARL],
  [SW, '1745-08-31', 'day', HE, SWELLENDAM, STELLENBOSCH],
  [SW, '1769-12-01', 'month', HE, CALITZDORP, PRINCE_ALBERT],
  [SW, '1770-02-13', 'day', HE, HUMANSDORP, UITENHAGE],
  [SW, '1775-07-11', 'day', HE, PORT_ELIZABETH, SOMERSET_EAST],
  [SW, '1785-12-13', 'day', HE, HUMANSDORP, UITENHAGE],
  [SW, '1804-10-01', 'month', S, SWELLENDAM, HUMANSDORP],
  [SW, '1811-04-23', 'day', S, GENADENDAL, GEORGE],
  [SW, '1829-01-28', 'day', G29, CALEDON, BOTRIVIER],
  [SW, '1839-01-23', 'day', S, SWELLENDAM, CALEDON],
  [SW, '1848-03-08', 'day', G48, SWELLENDAM, RIVERSDALE],
  [SW, '1855-09-01', 'month', S, SWELLENDAM, BREDASDORP],
  [GR, '1785-12-13', 'day', HE, GRAAFF_REINET, GEORGE],
  [GR, '1786-07-19', 'day', HE, CRADOCK, point(FORT_BEAUFORT)],
  [GR, '1798-07-14', 'day', HE, TARKASTAD, FRASERBURG],
  [GR, '1804-02-07', 'day', S, GRAAFF_REINET, SOMERSET_EAST],
  [GR, '1804-10-01', 'month', S, GRAAFF_REINET, KIRKWOOD],
  [GR, '1805-02-20', 'day', S, GRAAFF_REINET, VICTORIA_WEST],
  [GR, '1818-11-27', 'day', S, BEAUFORT_WEST, FRASERBURG],
  [GR, '1824-09-09', 'day', S, COLESBERG, BEDFORD],
  [GR, '1825-03-11', 'day', S, GRAAFF_REINET, CRADOCK],
  [GR, '1828-01-01', 'month', S, GRAAFF_REINET, BEAUFORT_WEST],
  [GR, '1837-02-08', 'day', G37, GRAAFF_REINET, COLESBERG],
  [GR, '1848-03-08', 'day', S, GRAAFF_REINET, RICHMOND],
  [GR, '1855-11-01', 'month', S, GRAAFF_REINET, MIDDELBURG_CAPE],
];

const SOLID = new Set([
  `${CD} 1745-08-31`,
  `${CD} 1814-05-24`,
  `${CD} 1824-03-05`,
]);

const COASTLINE = loadCoastline(
  join(process.cwd(), 'public', 'map', 'coastline.geojson')
);

/** The popup rows at a place on two days: the rows of each day. */
const rowsOn = (place: Point, ...days: string[]) =>
  days.map(day => popupRowsAt(place, day));

const DISTRICT = 'District';
const COLONY = 'Colony';

describe('the first districts of the Cape', () => {
  // BND-01
  it.each(ROWS)(
    'starts %s on %s with a place inside it and one outside it',
    (...[polity, from, , , inside, outside]) => {
      expectShapeStart(shapesOf(polity), [from, polity, inside, outside]);
    }
  );

  // BND-01
  it('has the 50 shapes of the rows, and no other', () => {
    expect(DISTRICTS.map(polity => configShapesOf([polity]).length)).toEqual([
      9, 17, 11, 13,
    ]);
    expect(ROWS).toHaveLength(50);
    expect(
      DISTRICTS.flatMap(polity =>
        configShapesOf([polity]).map(({ from }) => `${polity} ${from}`)
      ).toSorted()
    ).toEqual(ROWS.map(([polity, from]) => `${polity} ${from}`).toSorted());
  });

  // BND-01
  it.each(ROWS)(
    'gives %s on %s its confidence, source and precision, and a note with a page',
    (polity, from, precision, source) => {
      const shape = configShapesOf([polity]).find(
        config => config.from === from
      )!;

      expect(shape.confidence).toBe(
        SOLID.has(`${polity} ${from}`) ? 'high' : 'low'
      );
      expect(shape.precision).toBe(precision);
      expect(shape.source).toBe(source);
      expect(shape.note).toMatch(/\b(vol\. \d, pp?\.|pp?\.) \d/);
      if (precision !== 'day') {
        expect(shape.note).toContain(`only the ${precision}`);
      }
    }
  );

  // BND-01
  it('gives each district its name, its type, its parent and the last day of 1910-05-30', () => {
    for (const [polity, name] of [
      [CD, 'Cape District'],
      [ST, 'Stellenbosch'],
      [SW, 'Swellendam'],
      [GR, 'Graaff-Reinet'],
    ]) {
      const names = DATA.names.filter(row => row.polity === polity);
      const types = DATA.types.filter(row => row.polity === polity);
      const parents = DATA.parents.filter(row => row.child === polity);
      const first = shapesOf(polity)[0].validFrom;

      expect(names.map(row => row.name)).toEqual([name]);
      expect(types.map(row => row.type)).toEqual(['district']);
      expect(parents.map(row => row.parent)).toEqual(['cape-colony']);
      for (const row of [...names, ...types, ...parents]) {
        expect(row.validFrom).toBe(first);
        expect(row.validTo).toBe(toDay('1910-05-31'));
      }
      expect(shapesOf(polity).at(-1)!.validTo).toBe(toDay('1910-05-31'));
    }
  });

  // BND-01
  it('names Stellenbosch as a district from 1685-07-16', () => {
    expect(rowsOn(STELLENBOSCH, '1685-07-15', '1685-07-16')).toEqual([
      [['VOC Cape', COLONY]],
      [
        ['Stellenbosch', DISTRICT],
        ['VOC Cape', COLONY],
      ],
    ]);
  });

  // BND-03
  it('names the Cape District at Cape Town in 1700', () => {
    expect(popupRowsAt(CAPE_TOWN, '1700-01-01')).toEqual([
      ['Cape District', DISTRICT],
      ['VOC Cape', COLONY],
    ]);
  });

  // BND-01
  it('names Swellendam from 1745-08-31, and Graaff-Reinet from 1785-12-13', () => {
    expect(rowsOn(SWELLENDAM, '1745-08-30', '1745-08-31')).toEqual([
      [['VOC Cape', COLONY]],
      [
        ['Swellendam', DISTRICT],
        ['VOC Cape', COLONY],
      ],
    ]);
    expect(rowsOn(GRAAFF_REINET, '1785-12-12', '1785-12-13')).toEqual([
      [['VOC Cape', COLONY]],
      [
        ['Graaff-Reinet', DISTRICT],
        ['VOC Cape', COLONY],
      ],
    ]);
  });

  // BND-01
  it('takes Tulbagh from Stellenbosch on 1804-07-11 and George from Swellendam on 1811-04-23', () => {
    expect(rowsOn(TULBAGH, '1804-07-10', '1804-07-11')).toEqual([
      [
        ['Stellenbosch', DISTRICT],
        ['British-occupied Cape', COLONY],
      ],
      [['British-occupied Cape', COLONY]],
    ]);
    expect(rowsOn(GEORGE, '1811-04-22', '1811-04-23')).toEqual([
      [
        ['Swellendam', DISTRICT],
        ['Cape Colony (British)', COLONY],
      ],
      [['Cape Colony (British)', COLONY]],
    ]);
  });

  // BND-03
  it('names each district and the colony on 1910-05-30', () => {
    for (const [place, name] of [
      [CAPE_TOWN, 'Cape District'],
      [STELLENBOSCH, 'Stellenbosch'],
      [SWELLENDAM, 'Swellendam'],
      [GRAAFF_REINET, 'Graaff-Reinet'],
    ] as const) {
      expect(popupRowsAt(place, '1910-05-30')).toEqual([
        [name, DISTRICT],
        ['Cape Colony (British)', COLONY],
      ]);
    }
  });

  // BND-02
  it('gives a residence at Graaff-Reinet from 1780 to 1810 one district row, from 1785-12-13', () => {
    const spans = over(
      [GRAAFF_REINET.latitude, GRAAFF_REINET.longitude],
      '1780-01-01',
      '1810-01-01'
    ).map(({ from, rows }) => [from, rows.map(([name]) => name)]);

    expect(spans.filter(([, names]) => names.length === 1)).toEqual([
      ['1780-01-01', ['VOC Cape']],
    ]);
    expect(spans[1]).toEqual(['1785-12-13', ['VOC Cape', 'Graaff-Reinet']]);
    expect(new Set(spans.slice(1).map(([, names]) => names.at(-1)))).toEqual(
      new Set(['Graaff-Reinet'])
    );
    expect(new Set(spans.slice(1).map(([, names]) => names[0]))).toEqual(
      new Set([
        'Batavian Cape',
        'British-occupied Cape',
        'Cape Colony (British)',
        'VOC Cape',
      ])
    );
  });

  // BND-02
  it.each<[string, [string, string][]]>([
    [
      'L1',
      [
        [CD, '1685-07-16'],
        [ST, '1685-07-16'],
      ],
    ],
    [
      'L2',
      [
        [CD, '1711-12-15'],
        [ST, '1711-12-15'],
      ],
    ],
    [
      'L3',
      [
        [CD, '1745-08-31'],
        [ST, '1745-08-31'],
      ],
    ],
    [
      'L4',
      [
        [ST, '1745-08-31'],
        [SW, '1745-08-31'],
      ],
    ],
    [
      'L5',
      [
        [ST, '1811-04-23'],
        [SW, '1811-04-23'],
      ],
    ],
    [
      'L6',
      [
        [ST, '1829-01-28'],
        [SW, '1829-01-28'],
      ],
    ],
    [
      'L7',
      [
        [ST, '1785-12-13'],
        [GR, '1785-12-13'],
      ],
    ],
    [
      'L8',
      [
        [SW, '1785-12-13'],
        [GR, '1785-12-13'],
      ],
    ],
  ])('draws the border %s of two districts with one line id', (_, pair) => {
    const [first, second] = pair.map(([polity, from]) =>
      configShapesOf([polity])
        .find(shape => shape.from === from)!
        .lines.map(id => id.replace(/^-/, ''))
    );
    const shared = first.filter(id => second.includes(id));

    expect(shared.length).toBeGreaterThan(0);
  });

  // BND-01
  it('draws the same borders, fills and labels on 1850-01-01 as without the districts', () => {
    const day = toDay('1850-01-01');
    const drawn = (data: typeof DATA) =>
      boundaryFile(data, COASTLINE).features.filter(({ properties }) => {
        const { kind, validFrom, validTo } = properties as {
          kind: string;
          validFrom: number;
          validTo: null | number;
        };

        return (
          ['border', 'boundary', 'label'].includes(kind) &&
          validFrom <= day &&
          (validTo === null || day < validTo)
        );
      });
    const without = {
      ...DATA,
      boundaries: DATA.boundaries.filter(({ level }) => level !== 'district'),
    };

    expect(drawn(DATA).length).toBeGreaterThan(0);
    expect(drawn(DATA)).toEqual(drawn(without));
  });
});
