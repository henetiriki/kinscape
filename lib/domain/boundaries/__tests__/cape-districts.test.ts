import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { Point } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  areaOutside,
  configShapesOf,
  DATA,
  dayBefore,
  expectInside,
  expectRowsDocumented,
  expectSharedLine,
  expectStep,
  FORT_BEAUFORT,
  heldShapeOn,
  holds,
  itHoldsSameLand,
  lowKnownShapes,
  noteOf,
  over,
  PEDDIE,
  pointOf,
  popupRowsAt,
  shapeOn,
  shapesOf,
  shapesOfAny,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import {
  itStartsEachRow,
  rowsFrom,
} from '@ks/lib/domain/boundaries/__tests__/district-suite.ts';
import {
  drawnOn,
  MAIN_1850,
} from '@ks/lib/domain/boundaries/__tests__/drawn-1850.ts';
import {
  ABERDEEN,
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
  DURBANVILLE,
  FRASERBURG,
  GENADENDAL,
  GEORGE,
  GRAAFF_REINET,
  HUMANSDORP,
  KIRKWOOD,
  LADISMITH,
  MALMESBURY,
  MIDDELBURG_CAPE,
  MURRAYSBURG,
  PAARL,
  PIKETBERG,
  PORT_ELIZABETH,
  PRINCE_ALBERT,
  RICHMOND,
  RIVERSDALE,
  ROBERTSON,
  SIMONS_TOWN,
  SOMERSET_EAST,
  STELLENBOSCH,
  SUTHERLAND,
  SWELLENDAM,
  TARKASTAD,
  TULBAGH,
  UITENHAGE,
  UPPER_ZAK,
  VELDDRIF,
  WOODSTOCK,
  WORCESTER,
  WYNBERG,
  ZWARTBERG_WEDGE,
} from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { loadCoastline } from '@ks/server/boundaries/load.mts';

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
const G06 = 'cape-gazette-1906';
const CE91 = 'cape-census-1891';
const N2 = 'theal-history-1873';

/** The places of the rows, in three groups in the order of the alphabet. */
const WEST_PLACES = {
  ABERDEEN,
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
  DURBANVILLE,
  FORT_BEAUFORT: pointOf(FORT_BEAUFORT),
  FRASERBURG,
};

const MIDDLE_PLACES = {
  GENADENDAL,
  GEORGE,
  GRAAFF_REINET,
  HUMANSDORP,
  KIRKWOOD,
  MALMESBURY,
  MIDDELBURG_CAPE,
  MURRAYSBURG,
  PAARL,
  PEDDIE: pointOf(PEDDIE),
  PIKETBERG,
  PORT_ELIZABETH,
  PRINCE_ALBERT,
  RICHMOND,
  RIVERSDALE,
  ROBERTSON,
};

const EAST_PLACES = {
  SIMONS_TOWN,
  SOMERSET_EAST,
  STELLENBOSCH,
  SUTHERLAND,
  SWELLENDAM,
  TARKASTAD,
  TULBAGH,
  UITENHAGE,
  UPPER_ZAK,
  VELDDRIF,
  WOODSTOCK,
  WORCESTER,
  WYNBERG,
  ZWARTBERG_WEDGE,
};

/** Each shape of the plan of M4.6.6, part 2, "Shapes": the shape of a colony move comes after the shape that it follows. */
const ROWS = rowsFrom(
  `
CD 1682-08-31 day HE STELLENBOSCH SWELLENDAM
CD 1685-07-16 day HE CAPE_TOWN STELLENBOSCH
CD 1711-12-15 day HE BELLVILLE STELLENBOSCH
CD 1745-08-31 day HE MALMESBURY PAARL
CD 1814-05-24 day S CAPE_TOWN SIMONS_TOWN
CD 1824-03-05 day S VELDDRIF CLANWILLIAM
CD 1829-01-28 day G29 PIKETBERG CLANWILLIAM
CD 1834-07-01 day S SIMONS_TOWN STELLENBOSCH
CD 1839-01-23 day S CAPE_TOWN WYNBERG
CD 1848-03-08 day S DURBANVILLE SIMONS_TOWN
CD 1906-09-11 day G06 CAPE_TOWN WOODSTOCK
ST 1685-07-16 day HE STELLENBOSCH CAPE_TOWN
ST 1687-10-16 day HE PAARL TULBAGH
ST 1700-07-31 day HE TULBAGH SWELLENDAM
ST 1711-12-15 day HE STELLENBOSCH BELLVILLE
ST 1745-08-31 day HE PAARL SWELLENDAM
ST 1754-01-01 year HE SUTHERLAND CAPE_TOWN
ST 1764-06-01 month HE UPPER_ZAK CAPE_TOWN
ST 1769-12-01 month HE ZWARTBERG_WEDGE CALITZDORP
ST 1770-02-13 day HE GRAAFF_REINET SOMERSET_EAST
ST 1775-07-11 day HE SOMERSET_EAST PORT_ELIZABETH
ST 1778-10-04 day HE MIDDELBURG_CAPE BATHURST
ST 1780-11-14 day HE BATHURST PEDDIE
ST 1786-07-19 day HE STELLENBOSCH GRAAFF_REINET
ST 1798-07-14 day HE TULBAGH FRASERBURG
ST 1804-07-11 day S STELLENBOSCH TULBAGH
ST 1804-09-18 day S STELLENBOSCH WORCESTER
ST 1808-02-01 day S STELLENBOSCH PIKETBERG
ST 1811-04-23 day S STELLENBOSCH GENADENDAL
ST 1829-01-28 day G29 BOTRIVIER CALEDON
ST 1839-01-23 day S STELLENBOSCH PAARL
ST 1848-03-08 day G48 STELLENBOSCH BOTRIVIER
SW 1745-08-31 day HE SWELLENDAM STELLENBOSCH
SW 1769-12-01 month HE CALITZDORP PRINCE_ALBERT
SW 1770-02-13 day HE HUMANSDORP UITENHAGE
SW 1775-07-11 day HE PORT_ELIZABETH SOMERSET_EAST
SW 1786-07-19 day HE HUMANSDORP PORT_ELIZABETH
SW 1804-10-04 day S SWELLENDAM HUMANSDORP
SW 1811-04-23 day S GENADENDAL GEORGE
SW 1829-01-28 day G29 CALEDON BOTRIVIER
SW 1839-01-23 day S SWELLENDAM CALEDON
SW 1848-03-08 day G48 SWELLENDAM RIVERSDALE
SW 1855-09-01 month S SWELLENDAM BREDASDORP
SW 1875-03-07 day CE91 SWELLENDAM ROBERTSON
GR 1786-07-19 day HE CRADOCK FORT_BEAUFORT
GR 1798-07-14 day HE TARKASTAD FRASERBURG
GR 1804-02-07 day S GRAAFF_REINET SOMERSET_EAST
GR 1804-10-04 day S GRAAFF_REINET KIRKWOOD
GR 1818-11-27 day S BEAUFORT_WEST FRASERBURG
GR 1824-09-09 day S COLESBERG BEDFORD
GR 1825-03-11 day S GRAAFF_REINET CRADOCK
GR 1836-08-10 day S GRAAFF_REINET BEAUFORT_WEST
GR 1837-02-08 day G37 GRAAFF_REINET COLESBERG
GR 1848-03-08 day G48 GRAAFF_REINET RICHMOND
GR 1875-03-07 day CE91 GRAAFF_REINET MURRAYSBURG
GR 1880-02-26 day N2 GRAAFF_REINET ABERDEEN
`,
  { ...WEST_PLACES, ...MIDDLE_PLACES, ...EAST_PLACES },
  { CD, CE91, G06, G29, G37, G48, GR, HE, N2, S, ST, SW }
);

const COASTLINE = loadCoastline(
  join(process.cwd(), 'public', 'map', 'coastline.geojson')
);

/** The popup rows at a place on two days: the rows of each day. */
const rowsOn = (place: Point, ...days: string[]) =>
  days.map(day => popupRowsAt(place, day));

const DISTRICT = 'District';

/** The first day of each name of a Polity. */
const nameDays = (polity: string) =>
  DATA.names
    .filter(row => row.polity === polity && row.validFrom < toDay('1910-05-31'))
    .map(row => fromDay(row.validFrom));
const COLONY = 'Colony';

/** The shapes of the first rows: each one starts before the Union. */
const beforeUnion = (polity: string) =>
  configShapesOf([polity]).filter(({ from }) => from < '1910-05-31');

describe('the first districts of the Cape', () => {
  itStartsEachRow(ROWS);

  // BND-01
  it('has the 56 shapes of the rows, and no other', () => {
    expect(DISTRICTS.map(polity => beforeUnion(polity).length)).toEqual([
      11, 21, 12, 12,
    ]);
    expect(ROWS).toHaveLength(56);
    expect(
      DISTRICTS.flatMap(polity =>
        beforeUnion(polity).map(({ from }) => `${polity} ${from}`)
      ).toSorted()
    ).toEqual(ROWS.map(([polity, from]) => `${polity} ${from}`).toSorted());
  });

  // BND-01
  it('gives each shape its confidence, source and precision, and a note with a page', () => {
    expect(ROWS).toHaveLength(56);
    expectRowsDocumented(ROWS);
  });

  // BND-01
  it('gives each district its names, its type, its parent and the last day of 1910-05-30 before the Union', () => {
    for (const [polity, names, first] of [
      [CD, ['Cape District', 'The Cape'], '1682-08-31'],
      [ST, ['Stellenbosch'], '1685-07-16'],
      [SW, ['Swellendam'], '1745-08-31'],
      [GR, ['Graaff-Reinet'], '1785-12-13'],
    ] as const) {
      const before = (row: { validFrom: number }) =>
        row.validFrom < toDay('1910-05-31');
      const nameRows = DATA.names.filter(
        row => row.polity === polity && before(row)
      );
      const types = DATA.types.filter(
        row => row.polity === polity && before(row)
      );
      const parents = DATA.parents.filter(
        row => row.child === polity && before(row)
      );

      expect(nameRows.map(row => row.name)).toEqual(names);
      expect(types.map(row => row.type)).toEqual(['district']);
      expect(parents.map(row => row.parent)).toEqual(['cape-colony']);
      for (const row of [nameRows[0], ...types, ...parents]) {
        expect(row.validFrom).toBe(toDay(first));
      }
      for (const row of parents) {
        expect(row.validTo).toBe(toDay('1910-05-31'));
      }
      expect(
        shapesOf(polity).findLast(
          ({ validFrom }) => validFrom < toDay('1910-05-31')
        )!.validTo
      ).toBe(toDay('1910-05-31'));
    }
    expect(nameDays(CD)).toEqual(['1682-08-31', '1903-07-01']);
  });

  // BND-01
  it('names Stellenbosch as a district from 1685-07-16', () => {
    expect(rowsOn(STELLENBOSCH, '1685-07-15', '1685-07-16')).toEqual([
      [
        ['Cape District', DISTRICT],
        ['VOC Cape', COLONY],
      ],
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
  it('names Swellendam from 1745-08-31, and Graaff-Reinet from 1786-07-19', () => {
    expect(rowsOn(SWELLENDAM, '1745-08-30', '1745-08-31')).toEqual([
      [],
      [
        ['Swellendam', DISTRICT],
        ['VOC Cape', COLONY],
      ],
    ]);
    // The district has a name from 1785-12-13 and no shape until 1786-07-19.
    expect(
      rowsOn(GRAAFF_REINET, '1785-12-12', '1785-12-13', '1786-07-18')
    ).toEqual(
      Array.from({ length: 3 }, () => [
        ['Stellenbosch', DISTRICT],
        ['VOC Cape', COLONY],
      ])
    );
    expect(rowsOn(GRAAFF_REINET, '1786-07-19')).toEqual([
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
        ['Batavian Cape', COLONY],
      ],
      [['Batavian Cape', COLONY]],
    ]);
    expect(rowsOn(GEORGE, '1811-04-22', '1811-04-23')).toEqual([
      [
        ['Swellendam', DISTRICT],
        ['Cape Colony (British)', COLONY],
      ],
      [['Cape Colony (British)', COLONY]],
    ]);
  });

  // BND-11
  it('gives the colony land north of the Zwartberg line to Stellenbosch from 1769-12-01 to 1770-02-12', () => {
    for (const day of ['1769-12-01', '1770-02-12']) {
      const districts = [CD, ST, SW].map(polity => heldShapeOn(polity, day));

      const cape = heldShapeOn('cape-colony', day);

      // Stellenbosch holds the patches of 1754 and 1764 (#1848 D2).
      expectInside(cape, districts);
      expect(holds(ST, ZWARTBERG_WEDGE, day)).toBe(true);
      expect(holds(SW, ZWARTBERG_WEDGE, day)).toBe(false);
    }
  });

  // BND-11
  it('keeps Ladismith and Calitzdorp with Swellendam, south of the Zwartberg line', () => {
    const SOUTH_OF_LINE = [LADISMITH, CALITZDORP];
    const withLine = configShapesOf([SW]).filter(({ lines }) =>
      lines.includes('-zwartberg-west-2')
    );
    const lastLine = withLine.at(-1)!;
    const next = configShapesOf([SW]).find(({ from }) => from > lastLine.from)!;
    const lastDay = dayBefore(next.from);

    for (const place of SOUTH_OF_LINE) {
      expect(holds(SW, place, '1769-12-01')).toBe(true);
      expect(holds(ST, place, '1769-12-01')).toBe(false);
    }
    expect(holds(SW, LADISMITH, lastDay)).toBe(true);
    expect(holds(ST, LADISMITH, lastDay)).toBe(false);
  });

  // BND-11
  it('says in the note of Stellenbosch from 1769-12-01 that its line is an estimate', () => {
    expect(noteOf(ST, '1769-12-01')).toMatch(/estimate/);
    expect(noteOf(SW, '1769-12-01')).toMatch(/Ladismith/);
  });

  // BND-03
  it('names each district and the colony on 1910-05-30', () => {
    for (const [place, name] of [
      [CAPE_TOWN, 'The Cape'],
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
  it('gives a residence at Graaff-Reinet from 1780 to 1810 Stellenbosch to 1786-07-18, then Graaff-Reinet', () => {
    const spans = over(
      [GRAAFF_REINET.latitude, GRAAFF_REINET.longitude],
      '1780-01-01',
      '1810-01-01'
    ).map(({ from, rows }) => [from, rows.map(([name]) => name)]);

    expect(spans).toEqual([
      ['1780-01-01', ['Stellenbosch', 'VOC Cape']],
      ['1786-07-19', ['Graaff-Reinet', 'VOC Cape']],
      ['1795-09-16', ['Graaff-Reinet', 'British-occupied Cape']],
      ['1803-02-21', ['Graaff-Reinet', 'Batavian Cape']],
      ['1806-01-18', ['Graaff-Reinet', 'Cape Colony (British)']],
    ]);
  });

  // BND-02
  it.each<[string, [string, string], [string, string], string[]]>([
    ['L1', [CD, ST], ['1685-07-16', '1711-12-15'], ['cape-isthmus']],
    ['L2', [CD, ST], ['1711-12-15', '1745-08-31'], ['mosselbank-kuils']],
    [
      'L3',
      [CD, ST],
      ['1745-08-31', '1839-01-23'],
      ['keyser-a', 'keyser-riebeek'],
    ],
    [
      'L4',
      [ST, SW],
      ['1745-08-31', '1811-04-23'],
      ['zoetendal-tigerhoek', 'zonderend', 'breede-junction'],
    ],
    [
      'L5',
      [ST, SW],
      ['1811-04-23', '1829-01-28'],
      ['steenbrazem', 'houw-hoek', 'breede-junction'],
    ],
    [
      'L6',
      [ST, SW],
      ['1829-01-28', '1839-01-23'],
      ['palmiet-bot', 'houw-hoek', 'breede-junction'],
    ],
    ['L7', [ST, GR], ['1786-07-19', '1804-07-11'], ['little-lion']],
    [
      'L8',
      [SW, GR],
      ['1786-07-19', '1804-10-04'],
      ['zwartberg-east-1', 'zwartberg-east-2'],
    ],
  ])(
    'draws the border %s of two districts with the same line ids on each day of its span',
    (_, pair, span, ids) => {
      expectSharedLine(pair, span, ids);
    }
  );

  // BND-02
  it('gives Graaff-Reinet one shape on 1994-04-26 and 1994-04-27, inside the Eastern Cape of 1994', () => {
    const before = heldShapeOn(GR, '1994-04-26');
    const after = heldShapeOn(GR, '1994-04-27');

    expect(before.validTo).toBe(after.validFrom);
    expect(after.geometry).toEqual(before.geometry);
    expectInside(after, [heldShapeOn('eastern-cape', '1994-04-27')]);
    expect(noteOf(GR, '1994-04-27')).toContain(
      "today's line of the Western Cape"
    );
  });

  // BND-01
  it('gives no district on 1682-08-30, the Cape District on 1682-08-31 and Stellenbosch on 1685-07-16', () => {
    expect(
      rowsOn(STELLENBOSCH, '1682-08-30', '1682-08-31', '1685-07-16')
    ).toEqual([
      [['VOC Cape', COLONY]],
      [
        ['Cape District', DISTRICT],
        ['VOC Cape', COLONY],
      ],
      [
        ['Stellenbosch', DISTRICT],
        ['VOC Cape', COLONY],
      ],
    ]);
  });

  // BND-01
  it('covers the land of cape-colony with the four districts on each day from 1682-08-31 to 1804-02-06', () => {
    const days = new Set(
      shapesOfAny([CD, ST, SW, GR, 'cape-colony'])
        .map(({ validFrom }) => fromDay(validFrom))
        .filter(day => day >= '1682-08-31' && day <= '1804-02-06')
    );

    expect(days.size).toBeGreaterThan(10);
    for (const day of days) {
      expectInside(
        heldShapeOn('cape-colony', day),
        DISTRICTS.flatMap(polity => shapeOn(polity, day) ?? [])
      );
    }
  });

  // BND-01
  it.each<[string, Point, string, string, boolean]>([
    ["Simon's Town", SIMONS_TOWN, CD, '1848-03-08', true],
    ['Durbanville', DURBANVILLE, CD, '1848-03-08', false],
    ['Woodstock', WOODSTOCK, CD, '1906-09-11', true],
    ['Sutherland', SUTHERLAND, ST, '1754-01-01', false],
    ['the upper Zak', UPPER_ZAK, ST, '1764-06-01', false],
    ['Botrivier', BOTRIVIER, ST, '1848-03-08', true],
    ['Port Elizabeth', PORT_ELIZABETH, SW, '1786-07-19', true],
    ['Ladismith', LADISMITH, SW, '1848-03-08', true],
    ['Bredasdorp', BREDASDORP, SW, '1855-09-01', true],
    ['Robertson', ROBERTSON, SW, '1875-03-07', true],
    ['Beaufort West', BEAUFORT_WEST, GR, '1836-08-10', true],
    ['Middelburg', MIDDELBURG_CAPE, GR, '1837-02-08', true],
    ['Murraysburg', MURRAYSBURG, GR, '1875-03-07', true],
    ['Aberdeen', ABERDEEN, GR, '1880-02-26', true],
  ])('holds %s on one side of %s only', (_, place, polity, day, heldBefore) => {
    expectStep(polity, place, day, heldBefore);
  });

  // BND-01
  it('gives Bellville to the Cape to 1906-09-10 and from 1921-01-01, and to no district of the Cape between', () => {
    expect(
      [
        '1906-09-10',
        '1906-09-11',
        '1910-05-31',
        '1920-12-31',
        '1921-01-01',
      ].map(day => holds(CD, BELLVILLE, day))
    ).toEqual([true, false, false, false, true]);
  });

  // BND-01
  it('gives the town of Graaff-Reinet to Stellenbosch to 1786-07-18, and to Graaff-Reinet from 1786-07-19 to 1910-05-30', () => {
    expect(holds(ST, GRAAFF_REINET, '1785-12-13')).toBe(true);
    expect(holds(ST, GRAAFF_REINET, '1786-07-18')).toBe(true);
    expect(holds(GR, GRAAFF_REINET, '1786-07-18')).toBe(false);
    expect(holds(GR, GRAAFF_REINET, '1786-07-19')).toBe(true);
    expect(holds(GR, GRAAFF_REINET, '1910-05-30')).toBe(true);
  });

  // BND-01
  it('has no shape that starts on 1785-12-13, 1828-01-01, 1850-01-01 or 1855-11-01', () => {
    const days = configShapesOf(DISTRICTS).map(({ from }) => from);

    for (const day of [
      '1785-12-13',
      '1828-01-01',
      '1850-01-01',
      '1855-11-01',
    ]) {
      expect(days).not.toContain(day);
    }
  });

  // BND-01
  it('gives each shape before 1910-05-31 low confidence and no unknown kind', () => {
    expect(lowKnownShapes(DISTRICTS)).toHaveLength(56);
  });

  // BND-01
  it.each<[string, string]>([
    [SW, '1875-03-07'],
    [GR, '1880-02-26'],
    [CD, '1906-09-11'],
  ])(
    'gains less than 20 km² when the border of 1910-05-31 of %s is carried back to %s',
    (polity, day) => {
      expect(
        areaOutside(heldShapeOn(polity, '1910-05-31'), [
          heldShapeOn(polity, day),
        ])
      ).toBeLessThan(20);
    }
  );

  itHoldsSameLand(DISTRICTS);

  // BND-03
  it('names Cape Town the Cape District to 1903-06-30, and The Cape from 1903-07-01', () => {
    expect(
      ['1903-06-30', '1903-07-01', '1910-05-30'].map(
        day => popupRowsAt(CAPE_TOWN, day)[0][0]
      )
    ).toEqual(['Cape District', 'The Cape', 'The Cape']);
    expect(configShapesOf([CD]).map(({ from }) => from)).not.toContain(
      '1903-07-01'
    );
  });

  // BND-01
  it.each<[string, string, RegExp[]]>([
    [
      CD,
      '1848-03-08',
      [
        /no source gives the day on which the land round Hout Bay left/,
        /later source/,
      ],
    ],
    [
      CD,
      '1906-09-11',
      [
        /November/,
        /Bellville/,
        /first source of the name "The Cape"/,
        /later source/,
      ],
    ],
    [CD, '1910-05-31', [/November/, /Bellville/]],
    [ST, '1754-01-01', [/No text names the district of/]],
    [ST, '1764-06-01', [/No text names the district of/]],
    [ST, '1848-03-08', [/later source/, /301 km²/]],
    [SW, '1804-10-04', [/recommendation of the landdrosts/]],
    [
      SW,
      '1875-03-07',
      [/Ladismith left with Riversdale on 1848-03-08/, /later source/],
    ],
    [GR, '1786-07-19', [/1785-12-13/, /placaat of 1786-07-19/]],
    [GR, '1837-02-08', [/formerly part of Colesberg/]],
    [GR, '1880-02-26', [/later source/]],
  ])(
    'says in the note of %s on %s what the Spec gives',
    (polity, from, patterns) => {
      for (const pattern of patterns) {
        expect(noteOf(polity, from)).toMatch(pattern);
      }
    }
  );

  // BND-01
  it('draws the same borders, fills and labels on 1850-01-01 as `main` did before the districts', () => {
    expect(drawnOn(DATA, COASTLINE, '1850-01-01')).toEqual(MAIN_1850);
  }, 30_000);
});
