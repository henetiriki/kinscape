import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type {
  MapShapesConfig as Config,
  MapShapesDeps,
  MapShapesPoint as Point,
  MapShapesShape as ShapeConfig,
} from '#ks/scripts/types.ts';

import { toDay } from '#ks/lib/domain/boundaries/model.mts';
import { asMultiPolygon, collection } from '#ks/scripts/prepare-map-data.mts';

// Makes the shapes of the VOC Cape from hand-drawn lines, clips them to the land and writes
// data/boundaries/1652.geojson. It needs no network. Run it again after a change of
// public/map/land.geojson or of mapshaper. Usage: npm run map:shapes

type LineFeature = {
  geometry: { coordinates: Point[]; type: 'LineString' };
  properties: { id: string };
};

type Lines = Map<string, Point[]>;

export const SHAPES_DIR = 'data/shapes';
export const OUTPUT = 'data/boundaries/1652.geojson';

/** Four decimals is about 11 m, as in `map:prepare`. */
const PRECISION = 0.0001;

const linesOf = (text: string): Lines =>
  new Map(
    (JSON.parse(text).features as LineFeature[]).map(
      ({ geometry, properties }) => [properties.id, geometry.coordinates]
    )
  );

const lookup = (lines: Lines, id: string): Point[] => {
  const line = lines.get(id);

  if (line === undefined) {
    throw new Error(`No line with the id ${id}`);
  }

  return line;
};

/** The ring of a shape: its lines in order, closed by its first point. */
export const ringOf = (ids: string[], lines: Lines): Point[] => {
  const points = ids.flatMap(id => lookup(lines, id));

  return [...points, points[0]];
};

/** The start and end day of each shape: it ends on the first day of the next one. */
export const days = (
  shapes: ShapeConfig[],
  endDay: string
): { validFrom: number; validTo: number }[] =>
  shapes.map(({ from }, index) => ({
    validFrom: toDay(from),
    validTo: toDay(shapes[index + 1]?.from ?? endDay),
  }));

const inputOf = (config: Config, lines: Lines): string =>
  JSON.stringify({
    features: config.shapes.map(({ from, lines: ids }) => ({
      geometry: {
        coordinates: [ringOf(ids, lines)],
        type: 'Polygon',
      },
      properties: { id: from },
      type: 'Feature',
    })),
    type: 'FeatureCollection',
  });

export const buildCommands = (): string =>
  `-i rings.geojson land.geojson combine-files -clip land target=rings -o clipped.json format=geojson precision=${PRECISION} target=rings`;

type Clipped = {
  geometry: { coordinates: unknown; type: string };
  properties: { id: string };
}[];

/** The boundary file of the shapes, from the inputs as text. */
export const makeShapes = async (
  config: Config,
  texts: { land: string; lines: string },
  deps: MapShapesDeps
) => {
  const output = await deps.applyCommands(buildCommands(), {
    'land.geojson': texts.land,
    'rings.geojson': inputOf(config, linesOf(texts.lines)),
  });
  const content = output['clipped.json'];

  if (content === undefined) {
    throw new Error('mapshaper wrote no clipped.json');
  }

  const clipped = new Map(
    (
      JSON.parse(
        typeof content === 'string' ? content : Buffer.from(content).toString()
      ).features as Clipped
    ).map(({ geometry, properties }) => [properties.id, geometry])
  );
  const range = days(config.shapes, config.endDay);

  return collection(
    config.shapes.map(({ confidence, from }, index) => {
      const geometry = clipped.get(from);

      if (geometry === undefined) {
        throw new Error(`The shape ${from} has no land`);
      }

      return {
        geometry: asMultiPolygon(geometry),
        properties: {
          confidence,
          contested: false,
          level: 'polity',
          polity: config.polity,
          source: config.source,
          validFrom: range[index].validFrom,
          validTo: range[index].validTo,
        },
        type: 'Feature',
      } as never;
    })
  );
};

/** Reads the inputs under `root` and writes `OUTPUT`, and no other file. */
export const run = async (root: string, deps: MapShapesDeps): Promise<void> => {
  const read = (path: string): string => readFileSync(join(root, path), 'utf8');
  const config: Config = JSON.parse(read(`${SHAPES_DIR}/cape-colony.json`));
  const shapes = await makeShapes(
    config,
    {
      land: read('public/map/land.geojson'),
      lines: read(`${SHAPES_DIR}/cape-colony.geojson`),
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
