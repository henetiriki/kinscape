import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';

import type {
  PolityLookup,
  PolityPart,
  PolityRow,
} from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Box, Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { boxOf } from '#ks/lib/domain/boundaries/box.mts';
import {
  current,
  isCurrentOn,
  overlaps,
} from '#ks/lib/domain/validity/validity.mts';

type Point = Pick<Place, 'latitude' | 'longitude'>;

type Version = PolityLookup['boundaries'][number];

/** One lookup then walks the coordinates of a shape once in the life of its data, not once per call. */
const BOXES = new WeakMap<Version['geometry'], Box>();

const boxOfGeometry = (geometry: Version['geometry']): Box => {
  const known = BOXES.get(geometry);

  if (known) {
    return known;
  }

  const box = boxOf(geometry.coordinates);

  BOXES.set(geometry, box);

  return box;
};

/** The versions whose shape holds `point`. The point-in-polygon test runs only where the bounding box holds it. */
const holders = <T extends Pick<Version, 'geometry'>>(
  { latitude, longitude }: Point,
  versions: readonly T[]
): T[] =>
  versions.filter(({ geometry }) => {
    const [west, south, east, north] = boxOfGeometry(geometry);

    return (
      west <= longitude &&
      longitude <= east &&
      south <= latitude &&
      latitude <= north &&
      booleanPointInPolygon([longitude, latitude], geometry)
    );
  });

/** The group of a row: a district 0, an area 2, each other row 1 (#1804 plan D7). */
const rank = ({ type }: PolityRow): number => {
  if (type === 'district') {
    return 0;
  }

  return type === 'area' ? 2 : 1;
};

/**
 * The districts first, then the other rows, then the areas (#1662 plan D4). Each group sorts by name, then
 * by Polity id. The `en` locale makes the browser and the server sort alike, whatever the locale of the browser.
 */
const byName = (a: PolityRow, b: PolityRow): number =>
  rank(a) - rank(b) ||
  a.name.localeCompare(b.name, 'en') ||
  a.polity.localeCompare(b.polity, 'en');

/** A row with the first day of its Polity: the earliest start of its name rows. */
type Dated = { first: Day; row: PolityRow };

/**
 * `byName`, but the contested rows come before the other rows of their group, by the first day of the
 * Polity (M4.5.8 D4). The first day is the same in `politiesAt` and `politiesOver`, because `narrow`
 * keeps each name row of a held Polity. It is the order of the labels on the map.
 */
const byOrder = (a: Dated, b: Dated): number =>
  rank(a.row) - rank(b.row) ||
  Number(b.row.contested === true) - Number(a.row.contested === true) ||
  (a.row.contested && b.row.contested ? a.first - b.first : 0) ||
  byName(a.row, b.row);

type Held = readonly Pick<
  Version,
  'contested' | 'polity' | 'validFrom' | 'validTo'
>[];

const firstDayOf = (polity: string, names: PolityLookup['names']): Day =>
  names
    .filter(row => row.polity === polity)
    .map(row => row.validFrom)
    .reduce((first, day) => (day < first ? day : first));

/** The row of `polity` on `day`. A Polity with no name on that day gives none. */
const rowOn = (
  day: Day,
  polity: string,
  { names, types }: Pick<PolityLookup, 'names' | 'types'>
): PolityRow[] => {
  const name = names.find(
    row => row.polity === polity && isCurrentOn(row, day)
  );
  const type = types.find(
    row => row.polity === polity && isCurrentOn(row, day)
  );

  return name
    ? [{ name: name.name, polity, ...(type && { type: type.type }) }]
    : [];
};

/**
 * A row for each holder that is current on `day`. A holder with no name on that day gives none. A
 * contested holder gives a row with `contested`.
 */
const rowsOn = (
  day: Day,
  held: Held,
  lookup: Pick<PolityLookup, 'names' | 'types'>
): PolityRow[] =>
  current(held, day)
    .flatMap(({ contested, polity }) =>
      rowOn(day, polity, lookup).map((row): Dated => ({
        first: firstDayOf(polity, lookup.names),
        row: contested ? { ...row, contested: true } : row,
      }))
    )
    .sort(byOrder)
    .map(({ row }) => row);

/** The parents of `rows` on `day` that are not rows too, once for each parent. They sort by name. */
const parentsOn = (
  day: Day,
  rows: readonly PolityRow[],
  lookup: Pick<PolityLookup, 'names' | 'parents' | 'types'>
): PolityRow[] => {
  const children = new Set(rows.map(({ polity }) => polity));
  const parents = new Set(
    current(lookup.parents, day)
      .filter(
        ({ child, parent }) => children.has(child) && !children.has(parent)
      )
      .map(({ parent }) => parent)
  );

  return [...parents]
    .flatMap(polity => rowOn(day, polity, lookup))
    .sort(byName);
};

/** `range.validFrom`, and each day inside `range` on which a row starts or ends. */
const changeDays = (range: Validity, rows: readonly Validity[]): Day[] => {
  const inside = rows
    .flatMap(({ validFrom, validTo }) => [validFrom, validTo])
    .filter(
      (day): day is Day =>
        day !== null &&
        day > range.validFrom &&
        (range.validTo === null || day < range.validTo)
    );

  return [...new Set([range.validFrom, ...inside])].sort((a, b) => a - b);
};

const sameRows = (a: readonly PolityRow[], b: readonly PolityRow[]) =>
  a.length === b.length &&
  a.every(
    (row, index) =>
      row.name === b[index].name &&
      row.type === b[index].type &&
      row.contested === b[index].contested
  );

/** Joins each two next parts whose rows and parents have equal names, types and marks. The joined part keeps the rows of its first day. */
const join = (parts: readonly PolityPart[]): PolityPart[] => {
  const joined: PolityPart[] = [];

  for (const part of parts) {
    const last = joined.at(-1);

    if (
      last &&
      sameRows(last.rows, part.rows) &&
      sameRows(last.parents, part.parents)
    ) {
      last.validTo = part.validTo;
    } else {
      joined.push({ ...part });
    }
  }

  return joined;
};

/** `held`, with the names, types and parent rows of its Polities, and the names and types of those parents. */
const narrow = (
  held: PolityLookup['boundaries'],
  { names, parents, types }: PolityLookup
): PolityLookup => {
  const polities = new Set(held.map(({ polity }) => polity));
  const ownParents = parents.filter(({ child }) => polities.has(child));
  const known = new Set([
    ...polities,
    ...ownParents.map(({ parent }) => parent),
  ]);

  return {
    boundaries: held,
    names: names.filter(({ polity }) => known.has(polity)),
    parents: ownParents,
    types: types.filter(({ polity }) => known.has(polity)),
  };
};

/**
 * The lookup that holds only the versions whose shape holds `point`. It also holds the names, types and
 * parent rows of their Polities, and the names and types of those parents. `politiesOver` gives the same
 * parts on it as on `lookup`, and scans only those versions. Use it for many ranges at one point.
 */
export const lookupFor = (point: Point, lookup: PolityLookup): PolityLookup =>
  narrow(holders(point, lookup.boundaries), lookup);

/**
 * The Polities whose shape holds `point` on `day`, each with its name on that day. The districts come
 * first, the areas last (#1662 plan D4). Each group sorts by name, then by Polity id. The list is empty if no shape holds the point.
 */
export const politiesAt = (
  point: Point,
  day: Day,
  { boundaries, names, types }: PolityLookup
): PolityRow[] =>
  rowsOn(day, holders(point, current(boundaries, day)), { names, types });

/**
 * The Polities that hold `point` over `range`, as parts in date order. A part has the rows of its first
 * day, and their parents. Two next parts join if their rows and parents have equal names, types and marks, even
 * if the Polity changes. The parts cover the whole range. An empty range gives no part.
 */
export const politiesOver = (
  point: Point,
  range: Validity,
  lookup: PolityLookup
): PolityPart[] => {
  if (range.validTo !== null && range.validTo <= range.validFrom) {
    return [];
  }

  const held = holders(
    point,
    lookup.boundaries.filter(version => overlaps(version, range))
  );
  const own = narrow(held, lookup);
  const starts = changeDays(range, [
    ...held,
    ...own.names,
    ...own.types,
    ...own.parents,
  ]);

  return join(
    starts.map((validFrom, index) => {
      const rows = rowsOn(validFrom, held, own);

      return {
        parents: parentsOn(validFrom, rows, own),
        rows,
        validFrom,
        validTo: starts[index + 1] ?? range.validTo,
      };
    })
  );
};
