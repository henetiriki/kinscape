import type * as Turf from '@turf/boolean-point-in-polygon';

import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  PolityLookup,
  PolityPart,
} from '@ks/lib/domain/boundaries/lookup/types.ts';
import type { BoundaryData, Day } from '@ks/lib/domain/boundaries/types.ts';

import {
  BLOEMFONTEIN,
  JOHANNESBURG,
  MASERU,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { asDay, fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  lookupFor,
  politiesAt,
  politiesOver,
} from '@ks/lib/domain/boundaries/polities-at.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

vi.mock('@turf/boolean-point-in-polygon', async importOriginal => {
  const original = await importOriginal<typeof Turf>();

  return {
    ...original,
    booleanPointInPolygon: vi.fn(original.booleanPointInPolygon),
  };
});

const DATA = loadAppData();

const SEA = { latitude: -34.5, longitude: 17 };

/** A part as the date strings and names of the Spec. */
const summary = (parts: PolityPart[]) =>
  parts.map(({ rows, validFrom, validTo }) => [
    rows.map(({ name }) => name),
    fromDay(validFrom),
    validTo === null ? null : fromDay(validTo),
  ]);

const range = (from: string, to: null | string) => ({
  validFrom: toDay(from),
  validTo: to === null ? null : toDay(to),
});

describe('politiesAt on the data of main', () => {
  // MAP-07
  it('finds Transvaal for Johannesburg on 1950-01-01', () => {
    expect(politiesAt(JOHANNESBURG, toDay('1950-01-01'), DATA)).toEqual([
      { name: 'Transvaal', polity: 'transvaal', type: 'province' },
    ]);
  });

  // PIN-05
  it('finds the district and the Orange Free State for Bloemfontein on 1950-01-01', () => {
    expect(politiesAt(BLOEMFONTEIN, toDay('1950-01-01'), DATA)).toEqual([
      {
        name: 'Bloemfontein',
        polity: 'bloemfontein-district',
        type: 'district',
      },
      {
        name: 'Orange Free State',
        polity: 'orange-free-state',
        type: 'province',
      },
    ]);
  });

  // PIN-05
  it('finds Basutoland for Maseru on 1950-01-01', () => {
    expect(politiesAt(MASERU, toDay('1950-01-01'), DATA)).toEqual([
      { name: 'Basutoland', polity: 'lesotho', type: 'colony' },
    ]);
  });

  // MAP-07
  it('finds no Polity for Johannesburg in 1820 or for a sea point in 1950', () => {
    expect(politiesAt(JOHANNESBURG, toDay('1820-01-01'), DATA)).toEqual([]);
    expect(politiesAt(SEA, toDay('1950-01-01'), DATA)).toEqual([]);
  });
});

describe('politiesOver on the data of main', () => {
  // MAP-07
  it('gives Johannesburg three parts from 1990 to 2001', () => {
    expect(
      summary(
        politiesOver(JOHANNESBURG, range('1990-01-01', '2001-01-01'), DATA)
      )
    ).toEqual([
      [['Transvaal'], '1990-01-01', '1994-04-27'],
      [['Pretoria-Witwatersrand-Vereeniging'], '1994-04-27', '1995-07-03'],
      [['Gauteng'], '1995-07-03', '2001-01-01'],
    ]);
  });

  // MAP-07
  it('gives Johannesburg the republic, both claims, the colony, then Transvaal, from 1900 to 1920', () => {
    expect(
      summary(
        politiesOver(JOHANNESBURG, range('1900-01-01', '1920-01-01'), DATA)
      )
    ).toEqual([
      [['South African Republic'], '1900-01-01', '1900-09-01'],
      [['South African Republic', 'The Transvaal'], '1900-09-01', '1900-10-25'],
      [
        ['South African Republic', 'Transvaal Colony'],
        '1900-10-25',
        '1902-05-31',
      ],
      [['Transvaal Colony'], '1902-05-31', '1910-05-31'],
      [['Transvaal'], '1910-05-31', '1920-01-01'],
    ]);
  });

  // PIN-05
  it('joins the Orange Free State and Free State at the change of Polity, from 1990 to 2001', () => {
    const parts = politiesOver(
      BLOEMFONTEIN,
      range('1990-01-01', '2001-01-01'),
      DATA
    );

    expect(summary(parts)).toEqual([
      [['Bloemfontein', 'Orange Free State'], '1990-01-01', '1995-07-03'],
      [['Bloemfontein', 'Free State'], '1995-07-03', '2001-01-01'],
    ]);
    expect(parts.map(({ rows }) => rows[1].polity)).toEqual([
      'orange-free-state',
      'free-state',
    ]);
  });

  // MAP-07
  it('ends the last part at null for a range with no end', () => {
    expect(
      summary(politiesOver(JOHANNESBURG, range('1995-07-03', null), DATA))
    ).toEqual([[['Gauteng'], '1995-07-03', null]]);
  });

  // MAP-07
  it.each([
    [JOHANNESBURG, '1950-01-01', ['Union of South Africa']],
    [BLOEMFONTEIN, '1990-06-01', ['Republic of South Africa']],
    [MASERU, '1950-01-01', []],
    [JOHANNESBURG, '1820-01-01', []],
    [SEA, '1950-01-01', []],
  ])(
    'gives one part with the rows of the day for a range of one day',
    (point, date, parents) => {
      const day = toDay(date);

      expect(
        politiesOver(point, { validFrom: day, validTo: asDay(day + 1) }, DATA)
      ).toEqual([
        {
          parents: parents.map(name => ({
            name,
            polity: 'south-africa',
            type: 'country',
          })),
          rows: politiesAt(point, day, DATA),
          validFrom: day,
          validTo: asDay(day + 1),
        },
      ]);
    }
  );

  // MAP-07
  it('gives no part for a range with no days', () => {
    expect(
      politiesOver(JOHANNESBURG, range('1950-01-01', '1950-01-01'), DATA)
    ).toEqual([]);
    expect(
      politiesOver(JOHANNESBURG, range('1950-01-02', '1950-01-01'), DATA)
    ).toEqual([]);
  });
});

/** A one-by-one square, as a MultiPolygon, with its south-west corner at `west`, `south`. */
const square = (
  west: number,
  south: number
): PolityLookup['boundaries'][number]['geometry'] => ({
  coordinates: [
    [
      [
        [west, south],
        [west + 1, south],
        [west + 1, south + 1],
        [west, south + 1],
        [west, south],
      ],
    ],
  ],
  type: 'MultiPolygon',
});

const day = (value: number): Day => asDay(value);

const POINT = { latitude: 0.5, longitude: 0.5 };

/** Polity `a` holds the square from day 0 with no end. */
const A_FOREVER: PolityLookup['boundaries'][number] = {
  geometry: square(0, 0),
  polity: 'a',
  validFrom: day(0),
  validTo: null,
};

/** Polity `a` is named `A` until day 10, then `A2`. */
const A_RENAMED_AT_10: PolityLookup['names'] = [
  { name: 'A', polity: 'a', validFrom: day(0), validTo: day(10) },
  { name: 'A2', polity: 'a', validFrom: day(10), validTo: null },
];

/** The parts of `POINT` over days `validFrom` to `validTo`, as names and days. */
const parts = (
  lookup: PolityLookup,
  validFrom: number,
  validTo: null | number
) =>
  politiesOver(
    POINT,
    {
      validFrom: day(validFrom),
      validTo: validTo === null ? null : day(validTo),
    },
    lookup
  ).map(({ rows, validFrom: from, validTo: to }) => [
    rows.map(({ name }) => name),
    from,
    to,
  ]);

/** Three shapes on one day: two Polities share a name, so the sort reaches the Polity id. */
const THREE_SHAPES: PolityLookup = {
  boundaries: ['b', 'a', 'c'].map(polity => ({
    geometry: square(0, 0),
    polity,
    validFrom: day(0),
    validTo: null,
  })),
  names: [
    { name: 'Same', polity: 'b', validFrom: day(0), validTo: null },
    { name: 'Same', polity: 'a', validFrom: day(0), validTo: null },
    { name: 'Another', polity: 'c', validFrom: day(0), validTo: null },
  ],
  parents: [],
  types: [],
};

describe('politiesAt and politiesOver on fixtures', () => {
  beforeEach(() => {
    vi.mocked(booleanPointInPolygon).mockClear();
  });

  // NFR-01
  it('runs one point test for each Boundary version at most, with the contested rows of 25 years', () => {
    const from = toDay('1900-01-01');
    const parts = politiesOver(
      JOHANNESBURG,
      { validFrom: from, validTo: toDay('1925-01-01') },
      DATA
    );

    expect(parts.some(({ rows }) => rows.some(row => row.contested))).toBe(
      true
    );
    expect(
      vi.mocked(booleanPointInPolygon).mock.calls.length
    ).toBeLessThanOrEqual(DATA.boundaries.length);
  });

  // PIN-05
  it('shows a Boundary version that is added', () => {
    const before = politiesAt(JOHANNESBURG, toDay('1950-01-01'), DATA);
    const added: BoundaryData = {
      ...DATA,
      boundaries: [
        ...DATA.boundaries,
        {
          ...DATA.boundaries[0],
          geometry: square(28, -27),
          polity: 'fixture-land',
          validFrom: toDay('1940-01-01'),
          validTo: null,
        },
      ],
      names: [
        ...DATA.names,
        {
          name: 'Fixture Land',
          polity: 'fixture-land',
          validFrom: toDay('1940-01-01'),
          validTo: null,
        },
      ],
    };

    expect(before.map(({ polity }) => polity)).toEqual(['transvaal']);
    expect(
      politiesAt(JOHANNESBURG, toDay('1950-01-01'), added).map(
        ({ polity }) => polity
      )
    ).toEqual(['fixture-land', 'transvaal']);
  });

  // BND-04
  it('gives a row for each of two shapes on one day, sorted by name and then by Polity', () => {
    expect(politiesAt(POINT, day(5), THREE_SHAPES)).toEqual([
      { name: 'Another', polity: 'c' },
      { name: 'Same', polity: 'a' },
      { name: 'Same', polity: 'b' },
    ]);
  });

  // BND-10
  it('sorts the rows of the type area last, each group by name (#1662 plan D4)', () => {
    const lookup: PolityLookup = {
      ...THREE_SHAPES,
      types: [{ polity: 'c', type: 'area', validFrom: day(0), validTo: null }],
    };

    expect(politiesAt(POINT, day(5), lookup)).toEqual([
      { name: 'Same', polity: 'a' },
      { name: 'Same', polity: 'b' },
      { name: 'Another', polity: 'c', type: 'area' },
    ]);
  });

  // BND-04
  it('sorts the rows in the en locale, whatever the locale of the browser', () => {
    const compare = vi.spyOn(String.prototype, 'localeCompare');

    // The spy sits on a global prototype, so a failed check must not leave it there.
    try {
      politiesAt(POINT, day(5), THREE_SHAPES);

      expect(compare).toHaveBeenCalled();
      expect(compare.mock.calls.every(([, locale]) => locale === 'en')).toBe(
        true
      );
    } finally {
      compare.mockRestore();
    }
  });

  // MAP-07
  it('gives no row for a holder with no name on the day', () => {
    const lookup: PolityLookup = {
      boundaries: [A_FOREVER],
      names: [{ name: 'A', polity: 'a', validFrom: day(10), validTo: null }],
      parents: [],
      types: [],
    };

    expect(politiesAt(POINT, day(5), lookup)).toEqual([]);
    expect(politiesAt(POINT, day(10), lookup)).toEqual([
      { name: 'A', polity: 'a' },
    ]);
  });

  // MAP-07
  it('splits a range where a name changes and where the number of rows changes', () => {
    const lookup: PolityLookup = {
      boundaries: [
        A_FOREVER,
        {
          geometry: square(0, 0),
          polity: 'b',
          validFrom: day(15),
          validTo: day(18),
        },
      ],
      names: [
        ...A_RENAMED_AT_10,
        { name: 'B', polity: 'b', validFrom: day(15), validTo: day(18) },
      ],
      parents: [],
      types: [],
    };

    expect(
      politiesOver(POINT, { validFrom: day(2), validTo: day(30) }, lookup).map(
        ({ rows, validFrom, validTo }) => [
          rows.map(({ name }) => name),
          validFrom,
          validTo,
        ]
      )
    ).toEqual([
      [['A'], 2, 10],
      [['A2'], 10, 15],
      [['A2', 'B'], 15, 18],
      [['A2'], 18, 30],
    ]);
  });

  describe('on the ends of the range', () => {
    const lookupOf = (validFrom: number, validTo: null | number) => ({
      boundaries: [
        {
          geometry: square(0, 0),
          polity: 'a',
          validFrom: day(validFrom),
          validTo: validTo === null ? null : day(validTo),
        },
      ],
      names: [
        {
          name: 'A',
          polity: 'a',
          validFrom: day(validFrom),
          validTo: validTo === null ? null : day(validTo),
        },
      ],
      parents: [],
      types: [],
    });

    // MAP-07
    it('gives no extra part for a row that starts or ends on the ends of the range', () => {
      expect(parts(lookupOf(10, 30), 10, 30)).toEqual([[['A'], 10, 30]]);
    });

    // MAP-07
    it('splits the range at a row that ends one day before the end', () => {
      expect(parts(lookupOf(10, 29), 10, 30)).toEqual([
        [['A'], 10, 29],
        [[], 29, 30],
      ]);
    });

    // MAP-07
    it('splits the range at a row that starts one day after the start', () => {
      expect(parts(lookupOf(11, 30), 10, 30)).toEqual([
        [[], 10, 11],
        [['A'], 11, 30],
      ]);
    });
  });

  // MAP-07
  it('joins parts of equal names across a change of Polity and keeps the first row', () => {
    const lookup: PolityLookup = {
      boundaries: [
        {
          geometry: square(0, 0),
          polity: 'old',
          validFrom: day(0),
          validTo: day(10),
        },
        {
          geometry: square(0, 0),
          polity: 'new',
          validFrom: day(10),
          validTo: null,
        },
      ],
      names: [
        { name: 'Same', polity: 'old', validFrom: day(0), validTo: day(10) },
        { name: 'Same', polity: 'new', validFrom: day(10), validTo: null },
      ],
      parents: [],
      types: [],
    };

    expect(
      politiesOver(POINT, { validFrom: day(0), validTo: day(30) }, lookup)
    ).toEqual([
      {
        parents: [],
        rows: [{ name: 'Same', polity: 'old' }],
        validFrom: day(0),
        validTo: day(30),
      },
    ]);
  });

  // NFR-01
  it('runs the point-in-polygon test only where the bounding box holds the point, for 1,640 shapes', () => {
    const lookup: PolityLookup = {
      boundaries: Array.from({ length: 1640 }, (_, index) => ({
        geometry: square(index % 41, Math.floor(index / 41)),
        polity: `p${index}`,
        validFrom: day(0),
        validTo: null,
      })),
      names: Array.from({ length: 1640 }, (_, index) => ({
        name: `P${index}`,
        polity: `p${index}`,
        validFrom: day(0),
        validTo: null,
      })),
      parents: [],
      types: [],
    };

    expect(
      politiesAt({ latitude: 10.5, longitude: 20.5 }, day(1), lookup)
    ).toEqual([{ name: 'P430', polity: 'p430' }]);
    expect(booleanPointInPolygon).toHaveBeenCalledTimes(1);

    vi.mocked(booleanPointInPolygon).mockClear();
    politiesOver(
      { latitude: 10.5, longitude: 20.5 },
      { validFrom: day(0), validTo: null },
      lookup
    );
    expect(booleanPointInPolygon).toHaveBeenCalledTimes(1);
  });
});

describe('politiesAt and politiesOver on the edges of a shape', () => {
  const shapes = (
    geometry: PolityLookup['boundaries'][number]['geometry']
  ) => ({
    boundaries: [{ geometry, polity: 'a', validFrom: day(0), validTo: null }],
    names: [{ name: 'A', polity: 'a', validFrom: day(0), validTo: null }],
    parents: [],
    types: [],
  });

  // MAP-07
  it.each([
    ['west', { latitude: 0.5, longitude: 0 }],
    ['east', { latitude: 0.5, longitude: 1 }],
    ['south', { latitude: 0, longitude: 0.5 }],
    ['north', { latitude: 1, longitude: 0.5 }],
  ])('finds a point on the %s edge of the bounding box', (_, point) => {
    expect(politiesAt(point, day(5), shapes(square(0, 0)))).toEqual([
      { name: 'A', polity: 'a' },
    ]);
  });

  // NFR-01
  it('reads the coordinates of a shape once, not once for each call', () => {
    let reads = 0;
    const geometry = {
      type: 'MultiPolygon',
    } as PolityLookup['boundaries'][number]['geometry'];

    Object.defineProperty(geometry, 'coordinates', {
      get: () => {
        reads += 1;

        return square(0, 0).coordinates;
      },
    });

    const lookup = shapes(geometry);
    const inside = vi.mocked(booleanPointInPolygon);

    // The test of the point reads the coordinates too, so a stub keeps the count to the box alone.
    inside.mockImplementationOnce(() => true);
    inside.mockImplementationOnce(() => true);
    politiesAt(POINT, day(5), lookup);
    politiesAt(POINT, day(6), lookup);

    expect(reads).toBe(1);
  });
});

/** Polity `a` has a type that changes on day 10, and the parent `p`, which is renamed on day 20. */
const A_AND_PARENT: PolityLookup = {
  boundaries: [A_FOREVER],
  names: [
    { name: 'A', polity: 'a', validFrom: day(0), validTo: null },
    { name: 'P', polity: 'p', validFrom: day(0), validTo: day(20) },
    { name: 'P2', polity: 'p', validFrom: day(20), validTo: null },
  ],
  parents: [{ child: 'a', parent: 'p', validFrom: day(0), validTo: null }],
  types: [
    { polity: 'a', type: 'province', validFrom: day(0), validTo: day(10) },
    { polity: 'a', type: 'colony', validFrom: day(10), validTo: null },
    { polity: 'p', type: 'country', validFrom: day(0), validTo: null },
  ],
};

describe('politiesOver on types and parents', () => {
  // BND-03
  it('gives each row its type and each part its parents', () => {
    expect(
      politiesOver(POINT, { validFrom: day(0), validTo: day(5) }, A_AND_PARENT)
    ).toEqual([
      {
        parents: [{ name: 'P', polity: 'p', type: 'country' }],
        rows: [{ name: 'A', polity: 'a', type: 'province' }],
        validFrom: day(0),
        validTo: day(5),
      },
    ]);
  });

  // PIN-05
  it('splits where a type changes and where the name of a parent changes', () => {
    expect(
      politiesOver(
        POINT,
        { validFrom: day(0), validTo: day(30) },
        A_AND_PARENT
      ).map(({ parents, rows, validFrom }) => [
        rows[0].type,
        parents[0].name,
        validFrom,
      ])
    ).toEqual([
      ['province', 'P', 0],
      ['colony', 'P', 10],
      ['colony', 'P2', 20],
    ]);
  });

  // PIN-05
  it('gives no parent for a Polity with no parent row, or with a parent that has no name', () => {
    const lookup: PolityLookup = {
      ...A_AND_PARENT,
      names: [A_AND_PARENT.names[0]],
    };

    expect(
      politiesOver(POINT, { validFrom: day(0), validTo: day(5) }, lookup)[0]
        .parents
    ).toEqual([]);
  });

  // PIN-05
  it('shows a parent once if its shape also holds the point', () => {
    const lookup: PolityLookup = {
      ...A_AND_PARENT,
      boundaries: [A_FOREVER, { ...A_FOREVER, polity: 'p' }],
    };
    const [part] = politiesOver(
      POINT,
      { validFrom: day(0), validTo: day(5) },
      lookup
    );

    expect(part.rows.map(({ name }) => name)).toEqual(['A', 'P']);
    expect(part.parents).toEqual([]);
  });

  // PIN-05
  it('gives a row with no type if the Polity has none on the day', () => {
    const lookup: PolityLookup = { ...A_AND_PARENT, types: [] };

    expect(
      politiesOver(POINT, { validFrom: day(0), validTo: day(5) }, lookup)[0]
        .rows
    ).toEqual([{ name: 'A', polity: 'a' }]);
  });
});

describe('politiesOver on ranges with no end and on parts that look alike', () => {
  // MAP-07
  it('splits a range with no end where a name changes', () => {
    const lookup: PolityLookup = {
      boundaries: [A_FOREVER],
      names: [...A_RENAMED_AT_10],
      parents: [],
      types: [],
    };

    expect(parts(lookup, 2, null)).toEqual([
      [['A'], 2, 10],
      [['A2'], 10, null],
    ]);
  });

  // MAP-07
  it('keeps two parts apart when only one name of the list changes', () => {
    const lookup: PolityLookup = {
      boundaries: ['a', 'b'].map(polity => ({
        geometry: square(0, 0),
        polity,
        validFrom: day(0),
        validTo: null,
      })),
      names: [
        { name: 'A', polity: 'a', validFrom: day(0), validTo: null },
        { name: 'B', polity: 'b', validFrom: day(0), validTo: day(10) },
        { name: 'C', polity: 'b', validFrom: day(10), validTo: null },
      ],
      parents: [],
      types: [],
    };

    expect(parts(lookup, 0, 20)).toEqual([
      [['A', 'B'], 0, 10],
      [['A', 'C'], 10, 20],
    ]);
  });
});

describe('lookupFor', () => {
  // MAP-07
  it('keeps the versions whose shape holds the point, and the names of their Polities', () => {
    const lookup: PolityLookup = {
      boundaries: [
        A_FOREVER,
        {
          geometry: square(5, 5),
          polity: 'b',
          validFrom: day(0),
          validTo: null,
        },
      ],
      names: [
        { name: 'A', polity: 'a', validFrom: day(0), validTo: null },
        { name: 'B', polity: 'b', validFrom: day(0), validTo: null },
      ],
      parents: [],
      types: [],
    };

    expect(lookupFor(POINT, lookup)).toEqual({
      boundaries: [lookup.boundaries[0]],
      names: [lookup.names[0]],
      parents: [],
      types: [],
    });
  });

  // PIN-05
  it('keeps the parent rows of the held Polities, and the names and types of their parents', () => {
    const other = { validFrom: day(0), validTo: null };
    const lookup: PolityLookup = {
      ...A_AND_PARENT,
      names: [...A_AND_PARENT.names, { ...other, name: 'Q', polity: 'q' }],
      parents: [...A_AND_PARENT.parents, { ...other, child: 'q', parent: 'p' }],
      types: [...A_AND_PARENT.types, { ...other, polity: 'q', type: 'colony' }],
    };
    const narrow = lookupFor(POINT, lookup);

    expect(narrow).toEqual(A_AND_PARENT);
  });

  // PIN-05
  it('gives the same parts over a range as the whole lookup, on the data of main', () => {
    const narrow = lookupFor(JOHANNESBURG, DATA);
    const days = range('1900-01-01', '2001-01-01');

    expect(narrow.boundaries.length).toBeLessThan(DATA.boundaries.length);
    expect(politiesOver(JOHANNESBURG, days, narrow)).toEqual(
      politiesOver(JOHANNESBURG, days, DATA)
    );
  });
});

describe('politiesAt on contested claims', () => {
  const claim = (polity: string): PolityLookup['boundaries'][number] => ({
    contested: true,
    geometry: square(0, 0),
    polity,
    validFrom: day(0),
    validTo: null,
  });
  const nameOf = (polity: string, name: string, from: number) => ({
    name,
    polity,
    validFrom: day(from),
    validTo: null,
  });

  // BND-04
  it('marks the row of a contested version and no other row', () => {
    const lookup: PolityLookup = {
      boundaries: [claim('a'), { ...A_FOREVER, polity: 'z' }],
      names: [nameOf('a', 'A', 0), nameOf('z', 'Z', 0)],
      parents: [],
      types: [],
    };

    expect(politiesAt(POINT, day(5), lookup)).toEqual([
      { contested: true, name: 'A', polity: 'a' },
      { name: 'Z', polity: 'z' },
    ]);
  });

  // BND-04
  it('puts the claim with the earlier first day first, then the other rows', () => {
    const lookup: PolityLookup = {
      boundaries: [claim('b'), claim('a'), { ...A_FOREVER, polity: 'c' }],
      names: [
        nameOf('b', 'Beta', 1),
        nameOf('a', 'Alpha', 3),
        nameOf('c', 'Aardvark', 0),
      ],
      parents: [],
      types: [],
    };

    expect(politiesAt(POINT, day(5), lookup).map(({ name }) => name)).toEqual([
      'Beta',
      'Alpha',
      'Aardvark',
    ]);
  });

  // BND-04
  it('takes the first day of a Polity from its earliest name row, whatever the order of the rows', () => {
    const lookup: PolityLookup = {
      boundaries: [claim('b'), claim('a')],
      names: [
        nameOf('a', 'Alpha', 3),
        { ...nameOf('a', 'Old', 1), validTo: day(3) },
        nameOf('b', 'Beta', 2),
      ],
      parents: [],
      types: [],
    };

    expect(politiesAt(POINT, day(5), lookup).map(({ name }) => name)).toEqual([
      'Alpha',
      'Beta',
    ]);
  });
});

describe('politiesAt and politiesOver with a district', () => {
  const held = (polity: string, contested?: true) => ({
    ...A_FOREVER,
    ...(contested && { contested }),
    polity,
  });
  const named = (
    polity: string,
    name: string,
    type: PolityLookup['types'][number]['type']
  ) => ({
    name: { name, polity, validFrom: day(0), validTo: null },
    type: { polity, type, validFrom: day(0), validTo: null },
  });
  const lookupOf = (
    polities: ReturnType<typeof named>[],
    boundaries: PolityLookup['boundaries'],
    links: [child: string, parent: string][] = []
  ): PolityLookup => ({
    boundaries,
    names: polities.map(({ name }) => name),
    parents: links.map(([child, parent]) => ({
      child,
      parent,
      validFrom: day(0),
      validTo: null,
    })),
    types: polities.map(({ type }) => type),
  });

  // MAP-07
  it('puts a district before its colony, though its name sorts after, then the area', () => {
    const lookup = lookupOf(
      [
        named('c', 'Cape Colony', 'colony'),
        named('z', 'Zeerust', 'district'),
        named('g', 'Gcaleka', 'area'),
      ],
      [held('g'), held('c'), held('z')]
    );

    expect(politiesAt(POINT, day(5), lookup).map(({ name }) => name)).toEqual([
      'Zeerust',
      'Cape Colony',
      'Gcaleka',
    ]);
  });

  // MAP-07
  it('puts a district before two contested claims', () => {
    const lookup = lookupOf(
      [
        named('a', 'Alpha', 'republic'),
        named('b', 'Beta', 'colony'),
        named('z', 'Zeerust', 'district'),
      ],
      [held('a', true), held('b', true), held('z')]
    );

    expect(politiesAt(POINT, day(5), lookup).map(({ name }) => name)).toEqual([
      'Zeerust',
      'Alpha',
      'Beta',
    ]);
  });

  // PIN-05
  it('puts the district row first in each part over a range', () => {
    const lookup = lookupOf(
      [named('c', 'Cape Colony', 'colony'), named('z', 'Zeerust', 'district')],
      [held('c'), held('z')]
    );

    expect(parts(lookup, 0, 5)).toEqual([[['Zeerust', 'Cape Colony'], 0, 5]]);
  });

  // BND-03
  it('gives a province that holds the point as a row once, and its country as the parent, in 1920', () => {
    const lookup = lookupOf(
      [
        named('z', 'Zeerust', 'district'),
        named('cp', 'Cape Province', 'province'),
        named('u', 'Union of South Africa', 'country'),
      ],
      [held('z'), held('cp')],
      [
        ['z', 'cp'],
        ['cp', 'u'],
      ]
    );
    const firstFiveDays = { validFrom: day(0), validTo: day(5) };
    const over = politiesOver(POINT, firstFiveDays, lookup);

    expect(over).toHaveLength(1);
    expect(over[0].rows.map(({ name }) => name)).toEqual([
      'Zeerust',
      'Cape Province',
    ]);
    expect(over[0].parents.map(({ name }) => name)).toEqual([
      'Union of South Africa',
    ]);
  });
});
