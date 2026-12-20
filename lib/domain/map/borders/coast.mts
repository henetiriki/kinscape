import type { Coast } from '#ks/lib/domain/map/borders/types.ts';

/** An edge within this distance of the coastline at both ends and its middle is coast. */
export const COAST_KM = 1.75;

/** The size of a grid cell in degrees: more than `COAST_KM`, so the 3 by 3 cells around a point hold each near segment. */
const CELL = 0.05;

const KM_PER_DEGREE = 111.2;

export type CoastIndex = {
  grid: Map<string, [Point, Point][]>;
  near: Map<string, boolean>;
  points: Set<string>;
};

type Point = number[];

export const pointKey = ([x, y]: Point): string => `${x},${y}`;

export const edgeKey = (a: Point, b: Point): string => {
  const [first, second] = [pointKey(a), pointKey(b)].sort();

  return `${first}|${second}`;
};

const cellOf = (value: number): number => Math.floor(value / CELL);

/** The distance in km from `p` to the segment, on a flat projection with x scaled by the latitude. */
const distanceKm = (p: Point, [a, b]: [Point, Point]): number => {
  const scale = Math.cos((p[1] * Math.PI) / 180);
  const ax = (a[0] - p[0]) * scale;
  const ay = a[1] - p[1];
  const dx = (b[0] - a[0]) * scale;
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t =
    length === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length));

  return Math.hypot(ax + t * dx, ay + t * dy) * KM_PER_DEGREE;
};

/** The grid of the coastline segments and the set of its points. Build it once for each file. */
export const coastIndex = (coast: Coast): CoastIndex => {
  const index: CoastIndex = {
    grid: new Map(),
    near: new Map(),
    points: new Set(),
  };

  for (const line of coast) {
    line.forEach((point, at) => {
      index.points.add(pointKey(point));

      if (at === 0) {
        return;
      }

      const segment: [Point, Point] = [line[at - 1], point];
      const [x0, x1] = [segment[0][0], point[0]].sort((p, q) => p - q);
      const [y0, y1] = [segment[0][1], point[1]].sort((p, q) => p - q);

      for (let cx = cellOf(x0); cx <= cellOf(x1); cx += 1) {
        for (let cy = cellOf(y0); cy <= cellOf(y1); cy += 1) {
          const key = `${cx},${cy}`;

          index.grid.set(key, [...(index.grid.get(key) ?? []), segment]);
        }
      }
    });
  }

  return index;
};

const isNear = (index: CoastIndex, p: Point): boolean => {
  const [cx, cy] = [cellOf(p[0]), cellOf(p[1])];

  for (let x = cx - 1; x <= cx + 1; x += 1) {
    for (let y = cy - 1; y <= cy + 1; y += 1) {
      if (
        index.grid.get(`${x},${y}`)?.some(s => distanceKm(p, s) <= COAST_KM)
      ) {
        return true;
      }
    }
  }

  return false;
};

/**
 * Whether the edge is coast. Rule 1: both ends are points of the coastline. Rule 2: only one
 * Polity has the edge, and its two ends and its middle are each within `COAST_KM` of a segment.
 */
export const isCoast = (
  index: CoastIndex,
  a: Point,
  b: Point,
  owners: number
): boolean => {
  if (index.points.has(pointKey(a)) && index.points.has(pointKey(b))) {
    return true;
  }

  if (owners !== 1) {
    return false;
  }

  const key = edgeKey(a, b);
  const kept = index.near.get(key);

  if (kept !== undefined) {
    return kept;
  }

  const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const near = [a, b, middle].every(p => isNear(index, p));

  index.near.set(key, near);

  return near;
};
