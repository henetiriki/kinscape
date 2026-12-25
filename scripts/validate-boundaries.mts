import { area } from '@turf/area';
import { featureCollection, multiPolygon } from '@turf/helpers';
import { intersect } from '@turf/intersect';
import { kinks } from '@turf/kinks';

import type {
  BoundaryData,
  BoundaryVersion,
  Day,
} from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import {
  asDay,
  citedSources,
  fromDay,
} from '#ks/lib/domain/boundaries/model.mts';
import {
  isCurrentOn,
  merge,
  overlaps,
} from '#ks/lib/domain/validity/validity.mts';
import { loadBoundaryData } from '#ks/server/boundaries/load.mts';

const DATA_DIR = 'data';

/** Overlaps up to this size per Polity pair are digitising noise, not errors. */
export const OVERLAP_TOLERANCE_M2 = 1_000_000;

type Ranged = { polity: string } & Validity;

const describe = (version: BoundaryVersion): string =>
  `${version.file}: ${version.polity} from ${fromDay(version.validFrom)}`;

const endOf = (range: Validity): number => range.validTo ?? Infinity;

const hasKinks = (version: BoundaryVersion): boolean => {
  try {
    return (
      kinks(multiPolygon(version.geometry.coordinates)).features.length > 0
    );
  } catch {
    return true;
  }
};

const checkDateOrder = (rows: Ranged[], kind: string): string[] =>
  rows
    .filter(row => row.validFrom >= endOf(row))
    .map(
      row =>
        `${kind} ${row.polity} from ${fromDay(row.validFrom)}: valid-from must be before valid-to`
    );

/** No two rows of a Polity may share a day. The check allows a gap between rows. */
const checkNoOverlap = (rows: Ranged[], kind: string): string[] => {
  const byPolity = Map.groupBy(rows, row => row.polity);

  return [...byPolity].flatMap(([polity, group]) => {
    const sorted = group.toSorted((a, b) => a.validFrom - b.validFrom);

    return sorted
      .slice(1)
      .filter((next, index) => next.validFrom < endOf(sorted[index]))
      .map(
        next => `${kind} for ${polity} overlap on ${fromDay(next.validFrom)}`
      );
  });
};

/** The rows of each key, merged where they meet. The helper drops a row that ends before it starts. */
const spansOf = <T extends Validity>(
  rows: T[],
  keyOf: (row: T) => string
): Map<string, Validity[]> =>
  new Map(
    [
      ...Map.groupBy(
        rows.filter(row => row.validFrom < endOf(row)),
        keyOf
      ),
    ].map(([key, group]) => [key, merge(group)])
  );

/** The first day of `[from, to)` that the merged rows do not cover, or `undefined`. */
const firstGap = (
  spans: Validity[],
  from: Day,
  to: number
): Day | undefined => {
  const holder = spans.find(span => isCurrentOn(span, from));
  const day = holder ? endOf(holder) : from;

  return day < to ? asDay(day) : undefined;
};

/** The message for the first gap in `[from, to)`, or no message. */
const gapAt = (
  spans: Validity[],
  from: Day,
  to: number,
  message: (day: Day) => string
): string[] => {
  const day = firstGap(spans, from, to);

  return day === undefined ? [] : [message(day)];
};

const knownIds = (data: BoundaryData): Set<string> =>
  new Set(data.polities.map(row => row.id));

const knownVersions = (data: BoundaryData): BoundaryVersion[] => {
  const known = knownIds(data);

  return data.boundaries.filter(version => known.has(version.polity));
};

/** Each day of a Boundary version must fall in a row of its Polity: a name or a type. */
const checkCovered = (
  versions: BoundaryVersion[],
  rows: Ranged[],
  label: string
): string[] => {
  const spans = spansOf(rows, row => row.polity);

  return versions.flatMap(version =>
    gapAt(
      spans.get(version.polity) ?? [],
      version.validFrom,
      endOf(version),
      day => `${describe(version)}: no ${label} on ${fromDay(day)}`
    )
  );
};

/** Each parent must have a name on each day of its parent row. */
const checkParentNames = (data: BoundaryData): string[] => {
  const known = knownIds(data);
  const spans = spansOf(data.names, row => row.polity);

  return data.parents
    .filter(row => known.has(row.parent))
    .flatMap(row =>
      gapAt(
        spans.get(row.parent) ?? [],
        row.validFrom,
        endOf(row),
        day =>
          `Parent of ${row.child} from ${fromDay(row.validFrom)}: ${row.parent} has no name on ${fromDay(day)}`
      )
    );
};

/** A Boundary version of a province needs a parent on each day on which the Polity is a province. */
const checkProvinceParents = (data: BoundaryData): string[] => {
  const provinces = Map.groupBy(
    data.types.filter(row => row.type === 'province'),
    row => row.polity
  );
  const spans = spansOf(data.parents, row => row.child);

  return knownVersions(data).flatMap(version =>
    (provinces.get(version.polity) ?? []).flatMap(province =>
      gapAt(
        spans.get(version.polity) ?? [],
        asDay(Math.max(version.validFrom, province.validFrom)),
        Math.min(endOf(version), endOf(province)),
        day =>
          `${describe(version)}: province with no parent on ${fromDay(day)}`
      )
    )
  );
};

/** The sorted Polities of the loop that the parents of `start` reach, or `undefined`. */
const loopFrom = (
  parentOf: Map<string, string>,
  start: string
): string[] | undefined => {
  const path: string[] = [];
  let at: string | undefined = start;

  while (at !== undefined && !path.includes(at)) {
    path.push(at);
    at = parentOf.get(at);
  }

  return at === undefined ? undefined : path.slice(path.indexOf(at)).toSorted();
};

/** Follows the parents on each day on which a parent row starts. It reports each loop once. */
const checkLoops = (parents: BoundaryData['parents']): string[] => {
  const found = new Set<string>();
  const starts = [...new Set(parents.map(row => row.validFrom))].toSorted(
    (a, b) => a - b
  );

  return starts.flatMap(day => {
    const parentOf = new Map(
      parents
        .filter(row => isCurrentOn(row, day))
        .map(row => [row.child, row.parent])
    );

    return [...parentOf.keys()].flatMap(start => {
      const loop = loopFrom(parentOf, start);

      if (!loop) {
        return [];
      }

      const key = loop.join(' ');

      if (found.has(key)) {
        return [];
      }

      found.add(key);

      return [`Parents of ${loop[0]} form a loop on ${fromDay(day)}`];
    });
  });
};

const bbox = (version: BoundaryVersion): number[] => {
  const points = version.geometry.coordinates.flat(2);

  return [
    Math.min(...points.map(p => p[0])),
    Math.min(...points.map(p => p[1])),
    Math.max(...points.map(p => p[0])),
    Math.max(...points.map(p => p[1])),
  ];
};

const overlapArea = (a: BoundaryVersion, b: BoundaryVersion): number => {
  const [aw, as, ae, an] = bbox(a);
  const [bw, bs, be, bn] = bbox(b);

  if (aw > be || bw > ae || as > bn || bs > an) {
    return 0;
  }

  const shared = intersect(
    featureCollection([
      multiPolygon(a.geometry.coordinates),
      multiPolygon(b.geometry.coordinates),
    ])
  );

  return shared ? area(shared) : 0;
};

/** An area is a guess, so its confidence is `low` (#1657 plan D5). */
const checkAreaConfidence = (versions: BoundaryVersion[]): string[] =>
  versions
    .filter(({ confidence, level }) => level === 'area' && confidence !== 'low')
    .map(version => `${describe(version)}: an area has low confidence`);

/** The level `area` goes with the Polity type "area", and each other level with another type. */
const checkAreaTypes = (data: BoundaryData): string[] =>
  knownVersions(data).flatMap(version =>
    data.types
      .filter(
        row =>
          row.polity === version.polity &&
          overlaps(version, row) &&
          (row.type === 'area') !== (version.level === 'area')
      )
      .map(
        row =>
          `${describe(version)}: level ${version.level} needs ${version.level === 'area' ? 'the type area' : 'a type other than area'} on ${fromDay(asDay(Math.max(version.validFrom, row.validFrom)))}`
      )
  );

/** Two Polities at the same level may only overlap where both are contested. Areas may overlap (D1). */
const checkOverlaps = (versions: BoundaryVersion[]): string[] => {
  const found = new Map<string, { area: number; day: Day }>();

  versions.forEach((a, index) => {
    for (const b of versions.slice(index + 1)) {
      const day = asDay(Math.max(a.validFrom, b.validFrom));

      if (
        a.level !== b.level ||
        a.level === 'area' ||
        a.polity === b.polity ||
        (a.contested && b.contested) ||
        !overlaps(a, b)
      ) {
        continue;
      }

      const key = [a.polity, b.polity].toSorted().join(' and ');
      const entry = found.get(key) ?? { area: 0, day };

      found.set(key, {
        area: entry.area + overlapArea(a, b),
        day: asDay(Math.min(entry.day, day)),
      });
    }
  });

  return [...found]
    .filter(([, { area: total }]) => total > OVERLAP_TOLERANCE_M2)
    .map(
      ([key, { day }]) =>
        `${key} overlap on ${fromDay(day)} and are not both contested`
    );
};

const checkReferences = (data: BoundaryData): string[] => {
  const polities = knownIds(data);
  const sources = new Set(data.sources.map(row => row.id));

  return [
    ...data.boundaries.flatMap(version => [
      ...(polities.has(version.polity)
        ? []
        : [`${describe(version)}: unknown Polity`]),
      ...(sources.has(version.source)
        ? []
        : [`${describe(version)}: unknown source "${version.source}"`]),
    ]),
    ...data.names
      .filter(row => !polities.has(row.polity))
      .map(row => `Name "${row.name}": unknown Polity ${row.polity}`),
    ...data.types
      .filter(row => !polities.has(row.polity))
      .map(
        row =>
          `Type "${row.type}" from ${fromDay(row.validFrom)}: unknown Polity ${row.polity}`
      ),
    ...data.parents.flatMap(row =>
      [row.child, row.parent]
        .filter(id => !polities.has(id))
        .map(
          id =>
            `Parent of ${row.child} from ${fromDay(row.validFrom)}: unknown Polity ${id}`
        )
    ),
  ];
};

/** A new licence needs an edit here, in a PR (NFR-08, BND-07). */
const LICENCES: readonly string[] = ['Public domain', 'CC0-1.0', 'CC BY-IGO'];

const checkLicences = (data: BoundaryData): string[] =>
  citedSources(data)
    .filter(row => !LICENCES.includes(row.licence))
    .map(
      row =>
        `Source "${row.id}": licence "${row.licence}" is not on the list in scripts/validate-boundaries.mts`
    );

export const validateBoundaries = (root: string): string[] => {
  const { data, errors } = loadBoundaryData(root);
  const kinked = data.boundaries.filter(hasKinks);
  const parents = data.parents.map(row => ({ ...row, polity: row.child }));
  const versions = knownVersions(data);

  return [
    ...errors,
    ...kinked.map(version => `${describe(version)}: invalid geometry`),
    ...checkReferences(data),
    ...checkLicences(data),
    ...checkDateOrder(data.boundaries, 'Boundary version'),
    ...checkDateOrder(data.names, 'Name'),
    ...checkDateOrder(data.types, 'Type'),
    ...checkDateOrder(parents, 'Parent'),
    ...checkNoOverlap(data.boundaries, 'Boundary versions'),
    ...checkNoOverlap(data.names, 'Names'),
    ...checkNoOverlap(data.types, 'Types'),
    ...checkNoOverlap(parents, 'Parents'),
    ...checkCovered(versions, data.names, 'name'),
    ...checkCovered(versions, data.types, 'type'),
    ...checkParentNames(data),
    ...checkProvinceParents(data),
    ...checkLoops(data.parents),
    ...checkAreaConfidence(data.boundaries),
    ...checkAreaTypes(data),
    ...checkOverlaps(data.boundaries.filter(v => !kinked.includes(v))),
  ];
};

export const run = (root: string): number => {
  const errors = validateBoundaries(root);

  errors.forEach(error => console.error(error));

  return errors.length === 0 ? 0 : 1;
};

/* v8 ignore next 3 -- only true when run directly with node, not when imported */
if (import.meta.main) {
  process.exitCode = run(DATA_DIR);
}
