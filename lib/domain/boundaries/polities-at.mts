import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';

import type {
  PolityLookup,
  PolityPart,
  PolityRow,
} from '#ks/lib/domain/boundaries/lookup/types.ts';
import type { Day } from '#ks/lib/domain/boundaries/types.ts';
import type { Place } from '#ks/lib/domain/places/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import {
  current,
  isCurrentOn,
  overlaps,
} from '#ks/lib/domain/validity/validity.mts';

/** West, south, east and north of a shape. */
type Box = [number, number, number, number];

type Point = Pick<Place, 'latitude' | 'longitude'>;

type Version = PolityLookup['boundaries'][number];

/** One lookup then walks the coordinates of a shape once in the life of its data, not once per call. */
const BOXES = new WeakMap<Version['geometry'], Box>();

const boxOf = (geometry: Version['geometry']): Box => {
  const known = BOXES.get(geometry);

  if (known) {
    return known;
  }

  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];

  for (const [longitude, latitude] of geometry.coordinates.flat(2)) {
    box[0] = Math.min(box[0], longitude);
    box[1] = Math.min(box[1], latitude);
    box[2] = Math.max(box[2], longitude);
    box[3] = Math.max(box[3], latitude);
  }
  BOXES.set(geometry, box);

  return box;
};

/** The versions whose shape holds `point`. The point-in-polygon test runs only where the bounding box holds it. */
const holders = <T extends Pick<Version, 'geometry'>>(
  { latitude, longitude }: Point,
  versions: readonly T[]
): T[] =>
  versions.filter(({ geometry }) => {
    const [west, south, east, north] = boxOf(geometry);

    return (
      west <= longitude &&
      longitude <= east &&
      south <= latitude &&
      latitude <= north &&
      booleanPointInPolygon([longitude, latitude], geometry)
    );
  });

/** The `en` locale, so the browser and the server sort the rows alike, whatever the locale of the browser. */
const byName = (a: PolityRow, b: PolityRow): number =>
  a.name.localeCompare(b.name, 'en') || a.polity.localeCompare(b.polity, 'en');

/** A row for each holder that is current on `day`. A holder with no name on that day gives none. */
const rowsOn = (
  day: Day,
  held: readonly Pick<Version, 'polity' | 'validFrom' | 'validTo'>[],
  names: PolityLookup['names']
): PolityRow[] =>
  current(held, day)
    .flatMap(({ polity }) => {
      const row = names.find(
        name => name.polity === polity && isCurrentOn(name, day)
      );

      return row ? [{ name: row.name, polity }] : [];
    })
    .sort(byName);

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

const sameNames = (a: readonly PolityRow[], b: readonly PolityRow[]) =>
  a.length === b.length && a.every((row, index) => row.name === b[index].name);

/** Joins each two next parts whose name lists are equal. The joined part keeps the rows of its first day. */
const join = (parts: readonly PolityPart[]): PolityPart[] => {
  const joined: PolityPart[] = [];

  for (const part of parts) {
    const last = joined.at(-1);

    if (last && sameNames(last.rows, part.rows)) {
      last.validTo = part.validTo;
    } else {
      joined.push({ ...part });
    }
  }

  return joined;
};

/**
 * The lookup that holds only the versions whose shape holds `point`, and the names of their Polities.
 * `politiesOver` gives the same parts on it as on `lookup`, and scans only those versions. Use it for
 * many ranges at one point.
 */
export const lookupFor = (
  point: Point,
  { boundaries, names }: PolityLookup
): PolityLookup => {
  const held = holders(point, boundaries);
  const polities = new Set(held.map(({ polity }) => polity));

  return {
    boundaries: held,
    names: names.filter(({ polity }) => polities.has(polity)),
  };
};

/**
 * The Polities whose shape holds `point` on `day`, each with its name on that day. They sort by name,
 * then by Polity id. The list is empty if no shape holds the point.
 */
export const politiesAt = (
  point: Point,
  day: Day,
  { boundaries, names }: PolityLookup
): PolityRow[] => rowsOn(day, holders(point, current(boundaries, day)), names);

/**
 * The Polities that hold `point` over `range`, as parts in date order. A part has the rows of its first
 * day. Two next parts with equal name lists join, even if the Polity changes. The parts cover the whole
 * range. An empty range gives no part.
 */
export const politiesOver = (
  point: Point,
  range: Validity,
  { boundaries, names }: PolityLookup
): PolityPart[] => {
  if (range.validTo !== null && range.validTo <= range.validFrom) {
    return [];
  }

  const held = holders(
    point,
    boundaries.filter(version => overlaps(version, range))
  );
  const polities = new Set(held.map(({ polity }) => polity));
  const named = names.filter(({ polity }) => polities.has(polity));
  const starts = changeDays(range, [...held, ...named]);

  return join(
    starts.map((validFrom, index) => ({
      rows: rowsOn(validFrom, held, named),
      validFrom,
      validTo: starts[index + 1] ?? range.validTo,
    }))
  );
};
