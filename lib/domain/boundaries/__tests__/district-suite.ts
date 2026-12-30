import { expect, it } from 'vitest';

import type { Point, Row } from '@ks/lib/domain/boundaries/__tests__/types.ts';

import {
  configOf,
  expectRowsDocumented,
  expectShapeDays,
  expectShapeStart,
  expectSharedLine,
  popupRowsAt,
  shapesOf,
  tablesOf,
} from '@ks/lib/domain/boundaries/__tests__/cape-lookup.ts';

/** The lines of a template text, trimmed. The text of a table is one string, so the tables of the districts hold no repeated code. */
const linesOf = (text: string) =>
  text
    .trim()
    .split('\n')
    .map(line => line.trim());

/** The cells of a table text: a line is `a|b|c`. */
export const cellsOf = (text: string) =>
  linesOf(text).map(line => line.split('|'));

/** The rows of a table of shapes. A line holds the district, the first day, the precision, the source, a place inside and a place outside. `places` gives each place by name, and `ids` each district and source. */
export const rowsFrom = (
  text: string,
  places: Record<string, Point>,
  ids: Record<string, string>
): Row[] =>
  linesOf(text).map(line => {
    const [polity, from, precision, source, inside, outside] = line.split(' ');

    return [
      ids[polity],
      from,
      precision,
      ids[source],
      places[inside],
      places[outside],
    ];
  });

/** The names, the types and the parents of a district from a text. A line is `name|value|from|to`, `parent|value|from|to` or `type|value|from|to`. */
export const spansFrom = (text: string) => {
  const spans = cellsOf(text);
  const of = (kind: string) =>
    spans.filter(([key]) => key === kind).map(([, ...span]) => span);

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
    expectShapeDays(districts, rows, moves);
  });

  // BND-01
  it('gives each shape low confidence, its source and precision, and a note with a page', () => {
    expect(rows).toHaveLength(count);
    expectRowsDocumented(rows);
  });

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

  // BND-01, BND-02
  it.each(districts)('gives %s its names, its type and its parents', polity => {
    expect(tablesOf(polity)).toEqual(spansFrom(tables[polity]));
  });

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
