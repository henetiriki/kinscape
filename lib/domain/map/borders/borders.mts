import type { BoundaryVersion, Day } from '#ks/lib/domain/boundaries/types.ts';
import type {
  BorderFeature,
  BorderKind,
  Coast,
  CoastIndex,
  Point,
} from '#ks/lib/domain/map/borders/types.ts';

import {
  coastIndex,
  edgeKey,
  isCoast,
  pointKey,
} from '#ks/lib/domain/map/borders/coast.mts';
import { indexBy } from '#ks/lib/domain/map/index-by.mts';
import { current } from '#ks/lib/domain/validity/validity.mts';

type Chain = { low: boolean; points: Point[]; shared: boolean };

type Edge = { a: Point; b: Point; key: string; low: boolean; shared: boolean };

type Period = { from: Day; to: Day | null };

/** Each two values that follow each other of the `validFrom` and `validTo` dates bound one period. */
export const periodsOf = (boundaries: BoundaryVersion[]): Period[] => {
  const bounds = [
    ...new Set(
      boundaries.flatMap(({ validFrom, validTo }) =>
        validTo === null ? [validFrom] : [validFrom, validTo]
      )
    ),
  ].sort((p, q) => p - q);

  return bounds.map((from, at) => ({ from, to: bounds[at + 1] ?? null }));
};

/** Each edge of each ring of the versions, with the versions that have it. */
export const edgesOn = (
  versions: BoundaryVersion[]
): Map<string, { a: Point; b: Point; owners: Set<BoundaryVersion> }> => {
  const edges = new Map<
    string,
    { a: Point; b: Point; owners: Set<BoundaryVersion> }
  >();

  for (const version of versions) {
    for (const polygon of version.geometry.coordinates) {
      for (const ring of polygon) {
        ring.slice(1).forEach((b, at) => {
          const a = ring[at];

          if (pointKey(a) === pointKey(b)) {
            return;
          }

          const key = edgeKey(a, b);
          const edge = edges.get(key) ?? { a, b, owners: new Set() };

          edge.owners.add(version);
          edges.set(key, edge);
        });
      }
    }
  }

  return edges;
};

/**
 * The count of owners that the coast rule takes for an edge. Two colonies share an edge only on land.
 * Two areas can overlap on one coast, so each area edge counts as the edge of one owner.
 */
export const coastOwners = (kind: BorderKind, owners: number): number =>
  kind === 'area-border' ? 1 : owners;

/** The edges that are not coast. An edge is `low` if each owner has low confidence. */
const borderEdges = (
  versions: BoundaryVersion[],
  index: CoastIndex,
  kind: BorderKind
): Edge[] =>
  [...edgesOn(versions).entries()]
    .filter(
      ([, { a, b, owners }]) =>
        !isCoast(index, a, b, coastOwners(kind, owners.size))
    )
    .map(([key, { a, b, owners }]) => ({
      a,
      b,
      key,
      low: [...owners].every(({ confidence }) => confidence === 'low'),
      shared: false,
    }))
    .sort((p, q) => (p.key < q.key ? -1 : 1));

const otherEnd = (edge: Edge, node: string): Point =>
  pointKey(edge.a) === node ? edge.b : edge.a;

/** The edges that touch each node. */
const touching = (edges: Edge[]): Map<string, Edge[]> =>
  indexBy(edges, ({ a, b }) => [pointKey(a), pointKey(b)]);

/** Walks from `start` along `first` until a node that stops the chain, or an edge that the chain has. */
const walk = (
  around: Map<string, Edge[]>,
  seen: Set<string>,
  start: Point,
  first: Edge
): Chain => {
  const points = [start];
  let edge: Edge | undefined = first;
  let node = pointKey(start);

  while (edge && !seen.has(edge.key)) {
    const here: Edge = edge;
    const next = otherEnd(here, node);

    seen.add(here.key);
    points.push(next);
    node = pointKey(next);
    edge =
      around.get(node)?.length === 2
        ? around.get(node)?.find(({ key }) => key !== here.key)
        : undefined;
  }

  return { low: first.low, points, shared: first.shared };
};

/**
 * The chains of the edges that no chain has: each is on a closed ring. A chain starts at the lower end
 * of the lowest-key edge of its ring, so the winding of the owner does not change its key.
 */
const closedRings = (
  edges: Edge[],
  around: Map<string, Edge[]>,
  seen: Set<string>
): Chain[] => {
  const chains: Chain[] = [];

  for (const edge of edges) {
    if (!seen.has(edge.key)) {
      const start = pointKey(edge.a) < pointKey(edge.b) ? edge.a : edge.b;

      chains.push(walk(around, seen, start, edge));
    }
  }

  return chains;
};

/** Chains of edges of one style. A chain runs through a node of two edges, and stops at each other node. */
export const chainsOf = (edges: Edge[]): Chain[] => {
  const around = touching(edges);
  const seen = new Set<string>();
  const chains: Chain[] = [];
  const stops = [...around]
    .filter(([, list]) => list.length !== 2)
    .sort(([p], [q]) => (p < q ? -1 : 1));

  for (const [node, list] of stops) {
    for (const edge of list) {
      if (!seen.has(edge.key)) {
        chains.push(
          walk(around, seen, pointKey(edge.a) === node ? edge.a : edge.b, edge)
        );
      }
    }
  }

  return [...chains, ...closedRings(edges, around, seen)];
};

const chainKey = ({ low, points, shared }: Chain): string =>
  `${low ? 'low' : 'high'}${shared ? ' shared' : ''}:${points.map(pointKey).join(' ')}`;

/** Extends the line of an equal chain of the period before, else starts a new line (one line over a change in part). */
const mergeAcross = (
  periods: { chains: Chain[]; period: Period }[],
  kind: BorderKind
): BorderFeature[] => {
  const features: BorderFeature[] = [];
  let open = new Map<string, BorderFeature>();

  for (const { chains, period } of periods) {
    const next = new Map<string, BorderFeature>();

    for (const chain of chains) {
      const key = chainKey(chain);
      const kept = open.get(key);

      if (kept) {
        kept.properties.validTo = period.to;
        next.set(key, kept);
      } else {
        const feature: BorderFeature = {
          geometry: { coordinates: chain.points, type: 'LineString' },
          properties: {
            confidence: chain.low ? 'low' : 'high',
            kind,
            validFrom: period.from,
            validTo: period.to,
            ...(kind === 'district-border' && { shared: chain.shared }),
          },
          type: 'Feature',
        };

        features.push(feature);
        next.set(key, feature);
      }
    }

    open = next;
  }

  return features;
};

/**
 * One line for each border and none on the coast. Each period of the Boundary versions gives
 * chains of the edges that are not coast; an equal chain over two periods is one line. `kind` is
 * `area-border` for the versions of areas, so the colony lines and the area lines stay apart.
 * `under` holds the versions whose borders can share a line of `boundaries`. A part that a border of
 * `under` also has on a day is `shared`, and a move of such a border starts a period.
 */
export const borderLines = (
  boundaries: BoundaryVersion[],
  coast: Coast,
  kind: BorderKind = 'border',
  under: BoundaryVersion[] = []
): BorderFeature[] => {
  const index = coastIndex(coast);

  return mergeAcross(
    periodsOf([...boundaries, ...under]).map(period => {
      const own = current(boundaries, period.from);

      // No version of `boundaries` is current, so no line starts: skip the work on `under`.
      if (own.length === 0) {
        return { chains: [], period };
      }

      const over = new Set(
        borderEdges(current(under, period.from), index, 'border').map(
          ({ key }) => key
        )
      );
      const edges = borderEdges(own, index, kind).map(edge => ({
        ...edge,
        shared: over.has(edge.key),
      }));

      return {
        chains: [true, false].flatMap(low =>
          [false, true].flatMap(shared =>
            chainsOf(
              edges.filter(edge => edge.low === low && edge.shared === shared)
            )
          )
        ),
        period,
      };
    }),
    kind
  );
};
