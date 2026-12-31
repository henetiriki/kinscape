import { area } from '@turf/area';
import { featureCollection, multiPolygon } from '@turf/helpers';
import { intersect } from '@turf/intersect';
import { kinks } from '@turf/kinks';

import type {
  BoundaryData,
  BoundaryVersion,
  Box,
  Coordinates,
  Day,
} from '#ks/lib/domain/boundaries/types.ts';
import type { Validity } from '#ks/lib/domain/validity/types.ts';

import { boxOf } from '#ks/lib/domain/boundaries/box.mts';
import {
  asDay,
  citedSources,
  fromDay,
  goesOn,
  startsOf,
} from '#ks/lib/domain/boundaries/model.mts';
import {
  common,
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

const hasKinks = (coordinates: Coordinates): boolean => {
  try {
    return kinks(multiPolygon(coordinates)).features.length > 0;
  } catch {
    return true;
  }
};

type Geometries = {
  area: (version: BoundaryVersion) => number;
  box: (version: BoundaryVersion) => Box;
  id: (version: BoundaryVersion) => number;
  kinked: (version: BoundaryVersion) => boolean;
};

/** Gives each distinct geometry one id, so each box and each kink check runs once per geometry. */
const geometryIndex = (): Geometries => {
  const ids = new Map<string, number>();
  const idByVersion = new Map<BoundaryVersion, number>();
  const boxes = new Map<number, Box>();
  const kinked = new Map<number, boolean>();
  const areas = new Map<number, number>();

  const id = (version: BoundaryVersion): number => {
    const known = idByVersion.get(version);

    if (known !== undefined) {
      return known;
    }

    const key = JSON.stringify(version.geometry.coordinates);
    const made = ids.get(key) ?? ids.size;

    ids.set(key, made);
    idByVersion.set(version, made);

    return made;
  };

  const memo = <T,>(
    cache: Map<number, T>,
    version: BoundaryVersion,
    make: (coordinates: Coordinates) => T
  ): T => {
    const key = id(version);
    const cached = cache.get(key);

    if (cached !== undefined) {
      return cached;
    }

    const made = make(version.geometry.coordinates);

    cache.set(key, made);

    return made;
  };

  return {
    area: version =>
      memo(areas, version, coordinates => area(multiPolygon(coordinates))),
    box: version => memo(boxes, version, boxOf),
    id,
    kinked: version => memo(kinked, version, hasKinks),
  };
};

const checkDateOrder = (rows: Ranged[], kind: string): string[] =>
  rows
    .filter(row => row.validFrom >= endOf(row))
    .map(
      row =>
        `${kind} ${row.polity} from ${fromDay(row.validFrom)}: valid-from must be before valid-to`
    );

/** What is wrong with the end kind of a version, or `undefined` (BND-01). */
const endKindProblem = (
  version: BoundaryVersion,
  starts: ReadonlySet<string>
): string | undefined => {
  const { endKind, polity, validTo } = version;

  if (validTo === null) {
    return endKind === null
      ? undefined
      : 'end kind must be null: the version has no end';
  }

  const continues = goesOn(starts, polity, validTo);

  if (continues && endKind !== null) {
    return `end kind must be null: ${polity} goes on from ${fromDay(validTo)}`;
  }

  return !continues && endKind === null
    ? `needs an end kind: no version of ${polity} starts on ${fromDay(validTo)}`
    : undefined;
};

/**
 * A version has an end kind only where its Polity ends or pauses: on its `validTo`, no version of the
 * Polity starts, in any file. One pass over the versions, with one set of starts.
 */
const checkEndKinds = (versions: BoundaryVersion[]): string[] => {
  const starts = startsOf(versions);

  return versions.flatMap(version => {
    const problem = endKindProblem(version, starts);

    return problem === undefined ? [] : [`${describe(version)}: ${problem}`];
  });
};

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

const parentSpans = (data: BoundaryData): Map<string, Validity[]> =>
  spansOf(data.parents, row => row.child);

/** A Boundary version of a district needs a parent on each day of the version. */
const checkDistrictParents = (data: BoundaryData): string[] => {
  const spans = parentSpans(data);

  return knownVersions(data)
    .filter(({ level }) => level === 'district')
    .flatMap(version =>
      gapAt(
        spans.get(version.polity) ?? [],
        version.validFrom,
        endOf(version),
        day =>
          `${describe(version)}: district with no parent on ${fromDay(day)}`
      )
    );
};

/** A Boundary version of a province needs a parent on each day on which the Polity is a province. */
const checkProvinceParents = (data: BoundaryData): string[] => {
  const provinces = Map.groupBy(
    data.types.filter(row => row.type === 'province'),
    row => row.polity
  );
  const spans = parentSpans(data);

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

/** The area that two geometries share. The cache holds one result for each ordered pair of geometry ids. */
const overlapArea = (
  a: BoundaryVersion,
  b: BoundaryVersion,
  geometries: Geometries,
  cache: Map<string, number>
): number => {
  const key = `${geometries.id(a)}:${geometries.id(b)}`;
  const cached = cache.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const [aw, as, ae, an] = geometries.box(a);
  const [bw, bs, be, bn] = geometries.box(b);
  const meet = !(aw > be || bw > ae || as > bn || bs > an);
  const shared = meet
    ? intersect(
        featureCollection([
          multiPolygon(a.geometry.coordinates),
          multiPolygon(b.geometry.coordinates),
        ])
      )
    : null;
  const result = shared ? area(shared) : 0;

  cache.set(key, result);

  return result;
};

/** An area is a guess, so its confidence is `low` (#1657 plan D5). */
const checkAreaConfidence = (versions: BoundaryVersion[]): string[] =>
  versions
    .filter(({ confidence, level }) => level === 'area' && confidence !== 'low')
    .map(version => `${describe(version)}: an area has low confidence`);

const TYPED_LEVELS = ['area', 'district'] as const;

/** Each level of `TYPED_LEVELS` goes with the Polity type of its name, and each other level with another type. */
const checkLevelTypes = (data: BoundaryData): string[] =>
  knownVersions(data).flatMap(version =>
    TYPED_LEVELS.flatMap(level =>
      data.types
        .filter(
          row =>
            row.polity === version.polity &&
            overlaps(version, row) &&
            (row.type === level) !== (version.level === level)
        )
        .map(row => {
          const need =
            version.level === level
              ? 'the type ' + level
              : 'a type other than ' + level;
          const day = fromDay(
            asDay(Math.max(version.validFrom, row.validFrom))
          );

          return `${describe(version)}: level ${version.level} needs ${need} on ${day}`;
        })
    )
  );

/** `areas` holds the area of each pair of a Polity pair, with the file position of the pair: its lower index times the count, plus its higher index. */
type Found = { areas: [at: number, area: number][]; day: Day };

type Indexed = { index: number; version: BoundaryVersion };

/**
 * The pairs of versions that share a day, at one level other than `area`, in time order.
 * A pair holds the version with the lower file index first.
 * The sweep keeps one active list for each level and drops each version that ends before the next starts.
 */
const concurrentPairs = (versions: BoundaryVersion[]): [Indexed, Indexed][] => {
  const pairs: [Indexed, Indexed][] = [];
  const sorted = versions
    .map((version, index) => ({ index, version }))
    .filter(({ version }) => version.validFrom < endOf(version))
    .toSorted((a, b) => a.version.validFrom - b.version.validFrom);
  const active = new Map<string, Indexed[]>();

  for (const next of sorted) {
    const { level, validFrom } = next.version;

    if (level === 'area') {
      continue;
    }

    const stay = (active.get(level) ?? []).filter(
      ({ version }) => endOf(version) > validFrom
    );

    for (const earlier of stay) {
      pairs.push(
        earlier.index < next.index ? [earlier, next] : [next, earlier]
      );
    }

    active.set(level, [...stay, next]);
  }

  return pairs;
};

/** Two Polities at the same level may only overlap where both are contested. Areas may overlap (D1). */
const checkOverlaps = (
  versions: BoundaryVersion[],
  geometries: Geometries
): string[] => {
  const found = new Map<string, Found>();
  const cache = new Map<string, number>();

  for (const [a, b] of concurrentPairs(versions)) {
    if (
      a.version.polity === b.version.polity ||
      (a.version.contested && b.version.contested)
    ) {
      continue;
    }

    const day = asDay(Math.max(a.version.validFrom, b.version.validFrom));
    const key = [a.version.polity, b.version.polity].toSorted().join(' and ');
    const at = a.index * versions.length + b.index;
    const entry = found.get(key) ?? { areas: [], day };

    entry.areas.push([
      at,
      overlapArea(a.version, b.version, geometries, cache),
    ]);
    found.set(key, {
      areas: entry.areas,
      day: asDay(Math.min(entry.day, day)),
    });
  }

  return [...found]
    .map(([key, { areas, day }]) => {
      const inFileOrder = areas.toSorted(([x], [y]) => x - y);

      return {
        day,
        first: inFileOrder[0][0],
        key,
        total: inFileOrder.reduce((sum, [, shared]) => sum + shared, 0),
      };
    })
    .filter(({ total }) => total > OVERLAP_TOLERANCE_M2)
    .toSorted((a, b) => a.first - b.first)
    .map(
      ({ day, key }) =>
        `${key} overlap on ${fromDay(day)} and are not both contested`
    );
};

/**
 * A district must lie inside its parent on each day. For each district version and each parent row that
 * share a day, the parent needs Boundary versions of the level `polity` on the shared days, and the part
 * of the district outside each of them may not pass the tolerance (BND-07).
 */
const checkDistrictsInside = (
  data: BoundaryData,
  geometries: Geometries
): string[] => {
  const cache = new Map<string, number>();
  const sound = knownVersions(data).filter(
    version => !geometries.kinked(version)
  );
  const isPolity = ({ level }: { level: string }) => level === 'polity';
  // Kinked parents still exist: the `geometry` check names a kink.
  const spans = spansOf(
    knownVersions(data).filter(isPolity),
    ({ polity }) => polity
  );
  const polities = Map.groupBy(sound.filter(isPolity), ({ polity }) => polity);

  return sound
    .filter(({ level }) => level === 'district')
    .flatMap(district =>
      data.parents
        .filter(row => row.child === district.polity && overlaps(district, row))
        .flatMap(row => {
          const shared = common(district, row);
          const missing = gapAt(
            spans.get(row.parent) ?? [],
            shared.validFrom,
            endOf(shared),
            day =>
              `${describe(district)}: parent ${row.parent} has no Boundary version on ${fromDay(day)}`
          );
          const outside = (polities.get(row.parent) ?? [])
            .filter(parent => overlaps(shared, parent))
            .filter(
              parent =>
                geometries.area(district) -
                  overlapArea(district, parent, geometries, cache) >
                OVERLAP_TOLERANCE_M2
            )
            .map(
              parent =>
                `${describe(district)}: outside ${row.parent} by more than 1 km² on ${fromDay(common(shared, parent).validFrom)}`
            );

          return [...missing, ...outside];
        })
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
      ...version.cites.flatMap((id, index) => [
        ...(version.cites.indexOf(id) < index
          ? [`${describe(version)}: cites "${id}" twice`]
          : []),
        ...(sources.has(id)
          ? []
          : [`${describe(version)}: unknown cited source "${id}"`]),
        ...(id === version.source
          ? [`${describe(version)}: cites its own source "${id}"`]
          : []),
      ]),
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

/** A row that is only in `cites` can also have these: a date is a fact, and the text of Hansard is open (#1829 D2, plan D7). */
const CITED_LICENCES: readonly string[] = [
  ...LICENCES,
  'In copyright: cited for facts',
  'Open Parliament Licence v3.0',
];

const checkLicences = (data: BoundaryData): string[] => {
  const sources = new Set(data.boundaries.map(version => version.source));

  return citedSources(data)
    .filter(
      row =>
        !(sources.has(row.id) ? LICENCES : CITED_LICENCES).includes(row.licence)
    )
    .map(
      row =>
        `Source "${row.id}": licence "${row.licence}" is not on the list in scripts/validate-boundaries.mts`
    );
};

type Check = [name: string, run: () => string[]];

/** Receives the name and the run time in ms of each check. */
type CheckTimer = (name: string, ms: number) => void;

/** The checks in the order of their errors. */
const checksOf = (data: BoundaryData): Check[] => {
  const geometries = geometryIndex();
  const parents = data.parents.map(row => ({ ...row, polity: row.child }));
  const versions = knownVersions(data);

  return [
    [
      'geometry',
      () =>
        data.boundaries
          .filter(geometries.kinked)
          .map(version => `${describe(version)}: invalid geometry`),
    ],
    ['references', () => checkReferences(data)],
    ['licences', () => checkLicences(data)],
    [
      'dates',
      () => [
        ...checkDateOrder(data.boundaries, 'Boundary version'),
        ...checkDateOrder(data.names, 'Name'),
        ...checkDateOrder(data.types, 'Type'),
        ...checkDateOrder(parents, 'Parent'),
      ],
    ],
    ['end-kinds', () => checkEndKinds(data.boundaries)],
    [
      'no-overlap',
      () => [
        ...checkNoOverlap(data.boundaries, 'Boundary versions'),
        ...checkNoOverlap(data.names, 'Names'),
        ...checkNoOverlap(data.types, 'Types'),
        ...checkNoOverlap(parents, 'Parents'),
      ],
    ],
    [
      'covered',
      () => [
        ...checkCovered(versions, data.names, 'name'),
        ...checkCovered(versions, data.types, 'type'),
      ],
    ],
    ['parent-names', () => checkParentNames(data)],
    ['province-parents', () => checkProvinceParents(data)],
    ['loops', () => checkLoops(data.parents)],
    ['area-confidence', () => checkAreaConfidence(data.boundaries)],
    ['district-parents', () => checkDistrictParents(data)],
    ['level-types', () => checkLevelTypes(data)],
    [
      'overlaps',
      () =>
        checkOverlaps(
          data.boundaries.filter(version => !geometries.kinked(version)),
          geometries
        ),
    ],
    ['districts-inside', () => checkDistrictsInside(data, geometries)],
  ];
};

/** Runs each check of `data` after the loader errors, and gives its time to `onCheck`. */
export const validateData = (
  data: BoundaryData,
  loadErrors: string[],
  onCheck?: CheckTimer
): string[] => [
  ...loadErrors,
  ...checksOf(data).flatMap(([name, check]) => {
    const start = performance.now();
    const errors = check();

    onCheck?.(name, performance.now() - start);

    return errors;
  }),
];

export const validateBoundaries = (
  root: string,
  onCheck?: CheckTimer
): string[] => {
  const { data, errors } = loadBoundaryData(root);

  return validateData(data, errors, onCheck);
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
