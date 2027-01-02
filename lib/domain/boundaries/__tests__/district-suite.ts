import { expect, it } from 'vitest';

import type { Point, Row } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  areaOn,
  configOf,
  expectRowsDocumented,
  expectShapeDays,
  expectShapeStart,
  expectSharedLine,
  noteOf,
  popupRowsAt,
  shapesOf,
  tablesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';
import * as POINTS from '@ks/lib/domain/boundaries/__tests__/points.ts';
import { toDay } from '@ks/lib/domain/boundaries/model.mts';

/** The places of `points.ts`; its lists of ids are left out. */
export const PLACES: Record<string, Point> = Object.fromEntries(
  Object.entries(POINTS).filter(
    (entry): entry is [string, Point] => !Array.isArray(entry[1])
  )
);

export const DISTRICT = 'District';
export const PROVINCE = 'Province';
export const COUNTRY = 'Country';
export const UNION = ['Union of South Africa', COUNTRY];
export const REPUBLIC = ['Republic of South Africa', COUNTRY];

/** The row of a province in a popup. */
export const province = (name: string) => [name, PROVINCE];

/** The case of a popup at a town of `PLACES`: the district row is left out where `district` is null, because the district has ended. */
export const popup = (
  town: string,
  day: string,
  district: null | string,
  provinceRow: readonly string[],
  country: readonly string[]
): [string, Point, string, string[][]] => [
  town,
  PLACES[town.toUpperCase().replace(/ /g, '_')]!,
  day,
  [
    ...(district === null ? [] : [[district, DISTRICT]]),
    [...provinceRow],
    [...country],
  ],
];

/** The lines of a template text, trimmed. The text of a table is one string, so the tables of the districts hold no repeated code. */
const linesOf = (text: string) =>
  text
    .trim()
    .split('\n')
    .map(line => line.trim());

/** The cells of a table text: a line is `a|b|c`. */
export const cellsOf = (text: string) =>
  linesOf(text).map(line => line.split('|'));

/** The rows of a table of shapes. A line holds the district, the first day, the precision, the source, a place inside and a place outside, and optionally the confidence `high` or `low`. `places` gives each place by name, and `ids` each district and source. */
export const rowsFrom = (
  text: string,
  places: Record<string, Point>,
  ids: Record<string, string>
): Row[] =>
  linesOf(text).map(line => {
    const [polity, from, precision, source, inside, outside, confidence] =
      line.split(' ');

    return [
      ids[polity],
      from,
      precision,
      ids[source],
      places[inside],
      places[outside],
      confidence === 'high' || confidence === 'low' ? confidence : undefined,
    ];
  });

/** The names, the types and the parents of a district from a text. A line is `name|value|from|to`, `parent|value|from|to` or `type|value|from|to`. A `to` with no text is a span with no end. */
export const spansFrom = (text: string) => {
  const spans = cellsOf(text);
  const of = (kind: string) =>
    spans
      .filter(([key]) => key === kind)
      .map(([, ...span]) => span.map(cell => (cell === '' ? null : cell)));

  return {
    names: of('name'),
    parents: of('parent'),
    types: of('type'),
  };
};

/** Each row is the first shape of a district on its first day, with a place inside it and one outside it. */
export const itStartsEachRow = (rows: readonly Row[]) => {
  // BND-01
  it.each(rows)(
    'starts %s on %s with a place inside it and one outside it',
    (...[polity, from, , , inside, outside]) => {
      expectShapeStart(shapesOf(polity), [from, polity, inside, outside]);
    }
  );
};

/** Each row starts with the kind `event`, except the rows that `exceptions` lists. A line of `exceptions` is `district day kind`, and `ids` gives each district. */
export const itStartsWithItsKind = (
  rows: readonly Row[],
  exceptions: string,
  ids: Record<string, string>
) => {
  const kinds = new Map(
    linesOf(exceptions).map(line => {
      const [polity, from, kind] = line.split(' ');

      return [`${ids[polity]} ${from}`, kind];
    })
  );

  // BND-01
  it('starts each row with its kind', () => {
    const keys = rows.map(([polity, from]) => `${polity} ${from}`);
    const startKinds = rows.map(
      ([polity, from]) =>
        shapesOf(polity).find(({ validFrom }) => validFrom === toDay(from))
          ?.startKind
    );

    expect([...kinds.keys()].filter(key => !keys.includes(key))).toEqual([]);
    expect(startKinds).toEqual(keys.map(key => kinds.get(key) ?? 'event'));
  });
};

/** The note of the shape of a district on a day says what the Spec gives: each case is the district, the day and the patterns. */
export const itNotesSay = (
  cases: readonly (readonly [string, string, readonly RegExp[]])[]
) => {
  // BND-01
  it.each(cases)(
    'says in the note of %s on %s what the Spec gives',
    (polity, from, patterns) => {
      for (const pattern of patterns) {
        expect(noteOf(polity, from)).toMatch(pattern);
      }
    }
  );
};

/** The popups of a place on a day: the label of the case, the place, the day and the rows. */
export const itPopups = (
  cases: readonly (readonly [string, Point, string, string[][]])[]
) => {
  // BND-01, BND-03
  it.each(cases)('gives the popup of %s on %s', (_label, place, date, rows) => {
    expect(popupRowsAt(place, date)).toEqual(rows);
  });
};

/** A border of two districts has the same line ids on each day of its span. */
export const itSharedLines = (
  cases: readonly (readonly [
    string,
    readonly [string, string],
    readonly [string, string],
    readonly string[],
  ])[]
) => {
  // BND-02
  it.each(cases)(
    'draws the border %s of two districts with the same line ids on each day of its span',
    (_, pair, span, ids) => {
      expectSharedLine(pair, span, ids);
    }
  );
};

/** The shape that a district gets on a day when its parent moves a border keeps the source, the confidence and the places of the row before it. */
export const itKeepsTheRowOfEachMove = (
  rows: readonly Row[],
  moves: readonly (readonly [string, string])[]
) => {
  // BND-01
  it.each(moves)(
    'keeps the source, the confidence and the places of the row before for the move shape of %s on %s',
    (polity, day) => {
      const [, from, , , inside, outside] = rows
        .filter(row => row[0] === polity && row[1] < day)
        .toSorted((a, b) => a[1].localeCompare(b[1]))
        .at(-1)!;
      const row = configOf(polity, from);
      const move = configOf(polity, day);

      expect(move.source).toBe(row.source);
      expect(move.confidence).toBe(row.confidence);
      expectShapeStart(shapesOf(polity), [day, polity, inside, outside]);
    }
  );
};

/** The names, the types and the parents of each district, as `tables` gives them. */
const itHasTheTables = (
  districts: readonly string[],
  tables: Record<string, string>
) => {
  // BND-01, BND-02
  it.each(districts)('gives %s its names, its type and its parents', polity => {
    expect(tablesOf(polity)).toEqual(spansFrom(tables[polity]));
  });
};

/** The day of the Union: `districtSuite` checks the shapes before it, `laterDistrictSuite` the shapes from it. */
const UNION_DAY = '1910-05-31';

/** The checks that the three regions share: the shapes of the rows, their notes, the names, the types and the parents of each district, and its town on 1910-05-30. */
export const districtSuite = ({
  count,
  districts,
  moves,
  parent,
  rows,
  tables,
  towns,
}: {
  count: number;
  districts: readonly string[];
  moves: readonly (readonly [string, string])[];
  parent: string;
  rows: readonly Row[];
  tables: Record<string, string>;
  towns: readonly (readonly [string, Point])[];
}) => {
  itStartsEachRow(rows);

  // BND-01
  it('has the shapes of the rows and the shapes of the moves of the parents, and no other', () => {
    expect(rows).toHaveLength(count);
    expectShapeDays(districts, rows, moves, ['', UNION_DAY]);
  });

  // BND-01
  it('gives each shape low confidence, its source and precision, and a note with a page', () => {
    expect(rows).toHaveLength(count);
    expectRowsDocumented(rows);
  });

  itKeepsTheRowOfEachMove(rows, moves);

  itHasTheTables(districts, tables);

  // BND-03
  it.each(towns)(
    'names %s and the colony at its town on 1910-05-30',
    (name, place) => {
      expect(popupRowsAt(place, '1910-05-30')).toEqual([
        [name, 'District'],
        [parent, 'Colony'],
      ]);
    }
  );
};

/** The checks that the four regions share for the shapes from 1910-05-31 on: the shapes of the rows and of the moves, their confidence, source and precision, and a note with a page or a sheet, the names, the types and the parents of each district, and its area on 1921-01-01 within 20% of `areas`. */
export const laterDistrictSuite = ({
  areas,
  districts,
  knownBefore1910 = [],
  lastDays,
  moves = [],
  rows,
  tables,
}: {
  areas: Record<string, number>;
  districts: readonly string[];
  /** The districts whose first row takes the shape of 1902: it says nothing about the days before 1910. */
  knownBefore1910?: readonly string[];
  lastDays: Record<string, null | string>;
  moves?: readonly (readonly [string, string])[];
  rows: readonly Row[];
  tables?: Record<string, string>;
}) => {
  itStartsEachRow(rows);

  // BND-01
  it('has the shapes of the rows and of the moves from 1910-05-31, and no other', () => {
    expect(rows.length).toBeGreaterThan(0);
    expectShapeDays(districts, rows, moves, [UNION_DAY, '9999-12-31']);
  });

  // BND-01
  it('gives each shape its confidence, its source and precision, and a note with a page or a sheet', () => {
    expect(rows.length).toBeGreaterThan(0);
    expectRowsDocumented(rows);
  });

  itKeepsTheRowOfEachMove(rows, moves);

  // BND-01
  it.each(Object.entries(lastDays))(
    'ends the last shape of %s on %s',
    (polity, day) => {
      expect(shapesOf(polity).at(-1)!.validTo).toBe(
        day === null ? null : toDay(day)
      );
    }
  );

  // BND-01
  it.each(districts.filter(polity => !knownBefore1910.includes(polity)))(
    'says in the first row of %s that the border changed on unknown days before 1910',
    polity => {
      expect(noteOf(polity, '1910-05-31')).toContain(
        'unknown days before 1910'
      );
    }
  );

  if (tables) {
    itHasTheTables(districts, tables);
  }

  // BND-01
  it.each(districts)(
    'draws %s on 1921-01-01 within 20% of its area in the plan of M4.6.3',
    polity => {
      expect(areaOn(polity, '1921-01-01') / areas[polity]).toBeGreaterThan(0.8);
      expect(areaOn(polity, '1921-01-01') / areas[polity]).toBeLessThan(1.2);
    }
  );
};
