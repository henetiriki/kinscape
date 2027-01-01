import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { TintSpan } from '#ks/lib/design/types.ts';
import type { Kind } from '#ks/lib/domain/boundaries/types.ts';
import type {
  MapShapesConfig as Config,
  MapShapesDeps,
  MapShapesPoint as Point,
  MapShapesShape as Shape,
} from '#ks/scripts/types.ts';

import {
  collection,
  PRECISION,
  readOutput,
  version,
} from '#ks/scripts/prepare-map-data.mts';

// Makes the shapes of data/shapes/*.json from the lines of data/shapes/lines.geojson, clips them to the
// land and writes data/boundaries/1652.geojson. It needs no network. Run it again after a change of
// public/map/land.geojson, of public/map/rivers.geojson or of mapshaper. Usage: npm run map:shapes

type LineFeature = {
  geometry: { coordinates: Point[]; type: 'LineString' };
  /** A line with a `river` holds only the two ends of its stretch of that basemap river. */
  properties: { id: string; note?: string; river?: string };
};

type Lines = Map<string, Point[]>;

type RiverFeature = {
  geometry:
    | { coordinates: Point[]; type: 'LineString' }
    | { coordinates: Point[][]; type: 'MultiLineString' };
  properties: { name?: null | string };
};

export const SHAPES_DIR = 'data/shapes';
export const OUTPUT = 'data/boundaries/1652.geojson';

const nearest = (points: Point[], [x, y]: Point): Point =>
  points.reduce((best, point) =>
    Math.hypot(point[0] - x, point[1] - y) <
    Math.hypot(best[0] - x, best[1] - y)
      ? point
      : best
  );

/** The vertices next to each vertex, over all parts: two parts join where they share a vertex. */
const neighbours = (parts: Point[][]): Map<string, Point[]> => {
  const next = new Map<string, Point[]>();
  const link = (from: Point, to: Point) =>
    next.set(String(from), [...(next.get(String(from)) ?? []), to]);

  for (const part of parts) {
    part.slice(1).forEach((point, index) => {
      link(part[index], point);
      link(point, part[index]);
    });
  }

  return next;
};

/** The vertices of a river from the one nearest `from` to the one nearest `to`. */
export const stretchOf = (parts: Point[][], [from, to]: Point[]): Point[] => {
  const next = neighbours(parts);
  const start = nearest(parts.flat(), from);
  const end = nearest(parts.flat(), to);
  const seen = new Set([String(start)]);
  const paths = [[start]];

  // The loop also walks the paths that it adds.
  for (const path of paths) {
    const at = String(path.at(-1));

    if (at === String(end)) {
      return path;
    }

    for (const point of next.get(at)!) {
      if (!seen.has(String(point))) {
        seen.add(String(point));
        paths.push([...path, point]);
      }
    }
  }

  throw new Error(`The river has a gap between ${start} and ${end}`);
};

const partsOf = (rivers: RiverFeature[], name: string): Point[][] => {
  const parts = rivers
    .filter(({ properties }) => properties.name === name)
    .flatMap(({ geometry }) =>
      geometry.type === 'LineString'
        ? [geometry.coordinates]
        : geometry.coordinates
    );

  if (parts.length === 0) {
    throw new Error(`The basemap has no river ${name}`);
  }

  return parts;
};

const linesOf = (text: string, riversText: string): Lines => {
  const rivers: RiverFeature[] = JSON.parse(riversText).features;

  return new Map(
    (JSON.parse(text).features as LineFeature[]).map(
      ({ geometry: { coordinates }, properties: { id, river } }) => [
        id,
        river === undefined
          ? coordinates
          : stretchOf(partsOf(rivers, river), coordinates),
      ]
    )
  );
};

/** The points of a line. A leading "-" gives them from the last to the first. */
const lookup = (lines: Lines, id: string): Point[] => {
  const reversed = id.startsWith('-');
  const line = lines.get(reversed ? id.slice(1) : id);

  if (line === undefined) {
    throw new Error(`No line with the id ${id}`);
  }

  return reversed ? line.toReversed() : line;
};

/** The ring of a shape: its lines in order, closed by its first point. */
export const ringOf = (ids: string[], lines: Lines): Point[] => {
  const points = ids.flatMap(id => lookup(lines, id));

  return [...points, points[0]];
};

/** Two Polities can have a shape that starts on one day. */
const ringId = (polity: string, from: string): string => `${polity}/${from}`;

/** A Polygon with an inner ring for each of its `holes`, or a MultiPolygon for a shape with `parts`. In a MultiPolygon the holes lie in the polygon of `lines`. */
const geometryOf = ({ holes = [], lines: ids, parts }: Shape, lines: Lines) =>
  parts === undefined
    ? {
        coordinates: [ids, ...holes].map(ring => ringOf(ring, lines)),
        type: 'Polygon',
      }
    : {
        coordinates: [
          [ids, ...holes].map(ring => ringOf(ring, lines)),
          ...parts.map(part => [ringOf(part, lines)]),
        ],
        type: 'MultiPolygon',
      };

const inputOf = (configs: Config[], lines: Lines): string =>
  JSON.stringify({
    features: configs.flatMap(({ polity, shapes }) =>
      shapes.map(shape => ({
        geometry: geometryOf(shape, lines),
        properties: { id: ringId(polity, shape.from) },
        type: 'Feature',
      }))
    ),
    type: 'FeatureCollection',
  });

export const buildCommands = (): string =>
  `-i rings.geojson land.geojson combine-files -clip land target=rings -o clipped.json format=geojson precision=${PRECISION} target=rings`;

type Clipped = {
  /** `null` for a shape wholly at sea, if mapshaper keeps it. */
  geometry: null | Parameters<typeof version>[0];
  properties: { id: string };
}[];

/**
 * The Polity, the days and the line ids of each shape of a config, with no line at sea.
 * The last day is the `to` of the shape, else the `from` of the next one, else the `endDay`: this is its one home.
 * A last shape with none of the three has `null`: the Polity exists today.
 */
export const spansOf = ({ endDay, polity, shapes }: Config): TintSpan[] =>
  shapes.map(
    ({ contested, from, holes = [], lines, parts = [], to }, index) => ({
      contested: contested ?? false,
      from,
      lines: [...lines, ...parts.flat(), ...holes.flat()]
        .map(id => id.replace(/^-/, ''))
        .filter(id => !id.startsWith('sea-')),
      polity,
      to: to ?? shapes[index + 1]?.from ?? endDay ?? null,
    })
  );

/**
 * The end kind of the shape at `index`, whose last day is `to`. A shape with its own `to` has its own
 * end kind, the last shape has the end kind of its config, and each other shape has `null`: a shape
 * follows it. A config with no `endKind` gives `null` to its last shape (M4.8.1 D5).
 */
const endKindOf = (
  { endKind, shapes }: Config,
  index: number,
  to: null | string
): Kind | null => {
  if (to === null) {
    return null;
  }

  if (shapes[index].to !== undefined) {
    return shapes[index].endKind ?? null;
  }

  return index === shapes.length - 1 ? (endKind ?? null) : null;
};

/** The boundary file of the shapes, from the inputs as text. */
export const makeShapes = async (
  configs: Config[],
  texts: { land: string; lines: string; rivers: string },
  deps: MapShapesDeps
) => {
  const output = await deps.applyCommands(buildCommands(), {
    'land.geojson': texts.land,
    'rings.geojson': inputOf(configs, linesOf(texts.lines, texts.rivers)),
  });
  const clipped = new Map(
    (JSON.parse(readOutput(output, 'clipped')).features as Clipped).map(
      ({ geometry, properties }) => [properties.id, geometry]
    )
  );

  return collection(
    configs.flatMap(config => {
      const { level, polity, shapes } = config;
      const spans = spansOf(config);

      return shapes.map(
        ({ cites, confidence, contested, from, source, startKind }, index) => {
          const id = ringId(polity, from);
          const geometry = clipped.get(id);

          if (!geometry) {
            throw new Error(`The shape ${id} has no land`);
          }

          return version(geometry, id, {
            cites: cites ?? [],
            confidence,
            contested,
            endKind: endKindOf(config, index, spans[index].to),
            level,
            polity,
            source,
            startKind,
            validFrom: from,
            validTo: spans[index].to,
          });
        }
      );
    })
  );
};

/** The config of each Polity: every JSON file of `SHAPES_DIR` under `root`. */
export const readConfigs = (root: string): Config[] =>
  readdirSync(join(root, SHAPES_DIR))
    .filter(name => name.endsWith('.json'))
    .map(name =>
      JSON.parse(readFileSync(join(root, SHAPES_DIR, name), 'utf8'))
    );

/** Reads the inputs under `root` and writes `OUTPUT`, and no other file. */
export const run = async (root: string, deps: MapShapesDeps): Promise<void> => {
  const read = (path: string): string => readFileSync(join(root, path), 'utf8');
  const shapes = await makeShapes(
    readConfigs(root),
    {
      land: read('public/map/land.geojson'),
      lines: read(`${SHAPES_DIR}/lines.geojson`),
      rivers: read('public/map/rivers.geojson'),
    },
    deps
  );

  mkdirSync(dirname(join(root, OUTPUT)), { recursive: true });
  writeFileSync(join(root, OUTPUT), `${JSON.stringify(shapes)}\n`);
};

/* v8 ignore start -- needs mapshaper and the data work; only runs when invoked directly */
if (import.meta.main) {
  const { default: mapshaper } = await import('mapshaper');

  await run('.', { applyCommands: mapshaper.applyCommands });
}
/* v8 ignore stop */
