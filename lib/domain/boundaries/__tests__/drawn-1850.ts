import { createHash } from 'node:crypto';

import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';
import type { Coast } from '@ks/lib/domain/map/borders/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { boundaryFile } from '@ks/lib/domain/map/features.mts';

type Position = number[];

/** About 20 m. `map:shapes` adds a vertex to a shape where another line crosses it, and rounds it to 4 decimals. */
const STRAIGHT = 0.0002;

const offsetFrom = (
  point: Position,
  [ax, ay]: Position,
  [bx, by]: Position
) => {
  const [dx, dy] = [bx - ax, by - ay];
  const squared = dx * dx + dy * dy;
  const along = Math.max(
    0,
    Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / squared)
  );

  return Math.hypot(point[0] - (ax + along * dx), point[1] - (ay + along * dy));
};

/** The nearest vertex to the line between its neighbours, if it lies within `STRAIGHT` of it. */
const flattest = (points: Position[], closed: boolean) => {
  const range = closed
    ? points.keys()
    : Array.from({ length: points.length - 2 }, (_, index) => index + 1);
  const offsets = [...range].map(index => ({
    index,
    offset: offsetFrom(
      points[index],
      points[(index - 1 + points.length) % points.length],
      points[(index + 1) % points.length]
    ),
  }));

  return offsets
    .filter(({ offset }) => offset < STRAIGHT)
    .toSorted((a, b) => a.offset - b.offset)[0]?.index;
};

/** A line or ring without the vertices that lie on the line between their neighbours. A ring starts at its lowest vertex. */
const straight = (line: Position[], closed: boolean): Position[] => {
  let points = closed ? line.slice(0, -1) : line;
  const least = closed ? 3 : 2;

  for (
    let flat = flattest(points, closed);
    flat !== undefined && points.length > least;
    flat = flattest(points, closed)
  ) {
    points = points.filter((_, index) => index !== flat);
  }

  const start = points.reduce(
    (low, [x, y], index) =>
      x < points[low][0] || (x === points[low][0] && y < points[low][1])
        ? index
        : low,
    0
  );

  return closed
    ? [...points.slice(start), ...points.slice(0, start), points[start]]
    : points;
};

type Geometry =
  | { coordinates: Position; type: 'Point' }
  | { coordinates: Position[]; type: 'LineString' }
  | { coordinates: Position[][]; type: 'Polygon' }
  | { coordinates: Position[][][]; type: 'MultiPolygon' };

/** The coordinates of a geometry, with no vertex that its neighbours already imply. A label point is rounded to 2 decimals. */
const normalised = (geometry: Geometry): unknown => {
  switch (geometry.type) {
    case 'LineString':
      return straight(geometry.coordinates, false);
    case 'MultiPolygon':
      return geometry.coordinates
        .map(polygon => polygon.map(ring => straight(ring, true)))
        .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    case 'Point':
      return geometry.coordinates.map(x => Math.round(x * 100) / 100);
    case 'Polygon':
      return [geometry.coordinates.map(ring => straight(ring, true))];
  }
};

/**
 * One line for each border, boundary and label that the map draws on a day: the kind, the Polity, the first day
 * and a hash of the geometry without its collinear vertices. Sorted.
 */
export const drawnOn = (data: BoundaryData, coast: Coast, date: string) => {
  const day = toDay(date);

  return boundaryFile(data, coast)
    .features.flatMap(({ geometry, properties }) => {
      const { kind, polity, validFrom, validTo } = properties as {
        kind: string;
        polity?: string;
        validFrom: number;
        validTo: null | number;
      };

      if (
        !['border', 'boundary', 'label'].includes(kind) ||
        validFrom > day ||
        (validTo !== null && day >= validTo)
      ) {
        return [];
      }

      const hash = createHash('sha256')
        .update(JSON.stringify(normalised(geometry as Geometry)))
        .digest('hex')
        .slice(0, 12);

      return [[kind, polity, validFrom, hash].filter(Boolean).join(' ')];
    })
    .toSorted();
};

/**
 * `drawnOn` for 1850-01-01: the districts must not change what the map draws. The list is that of `main` at 398ed525, except for Natal (70724), the Sovereignty (71620) and the borders that start on 1847-12-23 with British Kaffraria (71578). M4.8.16 (#1845) changed the shapes of British Kaffraria and the Cape.
 * Their lines have vertices where a district meets them, each within 5 m of the line at 398ed525.
 */
export const MAIN_1850 = [
  'border 70724 c5dedd784560',
  'border 71578 c4a3d972489b',
  'border 71578 e52edf359d69',
  'border 71578 e9a172c9b577',
  'border 71600 aea4c99ab1ef',
  'border 71620 466e79db5450',
  'border 71620 8488b7610eab',
  'border 71620 bac9219e99b3',
  'border 71620 d530323ccf93',
  'border 71620 fc4e06459c83',
  'boundary british-kaffraria 71600 3b2b529ca3f7',
  'boundary cape-colony 71600 cd15e4b51144',
  'boundary colony-of-natal 70724 ff00e2befffb',
  'boundary orange-river-sovereignty 71620 6f1b69b2bee4',
  'boundary winburg-potchefstroom 71620 de6229faf7e8',
  'label british-kaffraria 71600 f2522df5434d',
  'label cape-colony 71600 6ed2d611bcd5',
  'label colony-of-natal 70724 b74a47f4bea8',
  'label orange-river-sovereignty 71620 4b96c6ea63e5',
  'label winburg-potchefstroom 71620 a5083dda206c',
];
