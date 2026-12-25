import mapshaper from 'mapshaper';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

import type { MapShapesConfig as Config } from '@ks/scripts/types.ts';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  makeRoot,
  removeRoot,
  writeUnder,
} from '@ks/scripts/__tests__/temp-root.ts';
import {
  buildCommands,
  makeShapes,
  OUTPUT,
  ringOf,
  run,
} from '@ks/scripts/map-shapes.mts';

// BND-06
const EDGE = [
  [0, 0],
  [0, 4],
];
const RIVER = [
  [0, 4],
  [2, 4],
  [4, 4],
];
const SEA = [
  [4, 0],
  [2, -1],
];

const LINES = JSON.stringify({
  features: Object.entries({ edge: EDGE, river: RIVER, sea: SEA }).map(
    ([id, coordinates]) => ({
      geometry: { coordinates, type: 'LineString' },
      properties: { id, source: 'theal-history' },
      type: 'Feature',
    })
  ),
  type: 'FeatureCollection',
});

const CONFIG: Config = {
  endDay: '1795-09-16',
  polity: 'cape-colony',
  shapes: [
    { confidence: 'low', from: '1652-04-06', lines: ['edge', 'sea'] },
    { confidence: 'low', from: '1660-01-01', lines: ['edge', 'river', 'sea'] },
  ],
  source: 'theal-history',
};

const lines = new Map([
  ['edge', EDGE],
  ['river', RIVER],
]) as never;

it('joins the lines in order and closes the ring', () => {
  expect(ringOf(['edge', 'river'], lines)).toStrictEqual([
    ...EDGE,
    ...RIVER,
    EDGE[0],
  ]);
});

it('stops on a line that the file lacks', () => {
  expect(() => ringOf(['gone'], lines)).toThrow('No line with the id gone');
});

it('clips the rings to the land', () => {
  expect(buildCommands()).toContain('-clip land target=rings');
});

const echo = (drop?: string) => ({
  applyCommands: (
    _commands: string,
    input: Record<string, string | Uint8Array>
  ) => {
    const ring = JSON.parse(String(input['rings.geojson']));

    ring.features = ring.features.filter(
      ({ properties }: { properties: { id: string } }) => properties.id !== drop
    );

    return Promise.resolve({ 'clipped.json': JSON.stringify(ring) });
  },
});

const texts = { land: '{}', lines: LINES };

it('ends each shape on the first day of the next one', async () => {
  const { features } = await makeShapes(CONFIG, texts, echo());

  expect(
    features.map(({ properties: { validFrom, validTo } }) => ({
      validFrom,
      validTo,
    }))
  ).toStrictEqual([
    { validFrom: toDay('1652-04-06'), validTo: toDay('1660-01-01') },
    { validFrom: toDay('1660-01-01'), validTo: toDay('1795-09-16') },
  ]);
});

it('makes one version per shape from the clipped rings', async () => {
  const { features } = await makeShapes(CONFIG, texts, echo());

  expect(features.map(({ properties }) => properties)).toStrictEqual([
    {
      confidence: 'low',
      contested: false,
      level: 'polity',
      polity: 'cape-colony',
      source: 'theal-history',
      validFrom: toDay('1652-04-06'),
      validTo: toDay('1660-01-01'),
    },
    {
      confidence: 'low',
      contested: false,
      level: 'polity',
      polity: 'cape-colony',
      source: 'theal-history',
      validFrom: toDay('1660-01-01'),
      validTo: toDay('1795-09-16'),
    },
  ]);
  expect(features[0].geometry.type).toBe('MultiPolygon');
});

it('reads a clipped file that mapshaper gives as bytes', async () => {
  const bytes = {
    applyCommands: async (
      commands: string,
      input: Record<string, string | Uint8Array>
    ) => {
      const output = await echo().applyCommands(commands, input);

      return { 'clipped.json': Buffer.from(output['clipped.json'] as string) };
    },
  };

  expect((await makeShapes(CONFIG, texts, bytes)).features).toHaveLength(2);
});

it('stops when mapshaper writes no file', async () => {
  await expect(
    makeShapes(CONFIG, texts, { applyCommands: () => Promise.resolve({}) })
  ).rejects.toThrow('mapshaper wrote no clipped.json');
});

it('stops on a shape that has no land', async () => {
  await expect(makeShapes(CONFIG, texts, echo('1660-01-01'))).rejects.toThrow(
    'The shape 1660-01-01 has no land'
  );
});

it('stops on a shape that mapshaper keeps with no geometry', async () => {
  const clipped = {
    features: CONFIG.shapes.map(({ from }) => ({
      geometry: null,
      properties: { id: from },
      type: 'Feature',
    })),
    type: 'FeatureCollection',
  };

  await expect(
    makeShapes(CONFIG, texts, {
      applyCommands: () =>
        Promise.resolve({ 'clipped.json': JSON.stringify(clipped) }),
    })
  ).rejects.toThrow('The shape 1652-04-06 has no land');
});

let root: string | undefined;

afterEach(() => {
  if (root !== undefined) {
    removeRoot(root);
    root = undefined;
  }
});

it('writes only the boundary file', async () => {
  root = makeRoot('map-shapes-');
  writeUnder(root, 'data/shapes/cape-colony.json', JSON.stringify(CONFIG));
  writeUnder(root, 'data/shapes/cape-colony.geojson', LINES);
  writeUnder(root, 'public/map/land.geojson', '{}');

  const files = (dir: string) =>
    readdirSync(dir, { encoding: 'utf8', recursive: true });
  const before = files(root);

  await run(root, echo());

  expect(files(root).filter(path => !before.includes(path))).toStrictEqual([
    'data/boundaries',
    OUTPUT,
  ]);
  expect(OUTPUT).toBe('data/boundaries/1652.geojson');
  expect(
    JSON.parse(readFileSync(join(root, OUTPUT), 'utf8')).features
  ).toHaveLength(2);
});

// BND-06
it('makes the committed shapes from the committed lines and land', async () => {
  const read = (path: string) => readFileSync(path, 'utf8');
  const made = await makeShapes(
    JSON.parse(read('data/shapes/cape-colony.json')) as Config,
    {
      land: read('public/map/land.geojson'),
      lines: read('data/shapes/cape-colony.geojson'),
    },
    { applyCommands: mapshaper.applyCommands }
  );

  expect(JSON.parse(JSON.stringify(made))).toStrictEqual(
    JSON.parse(read(OUTPUT))
  );
});

// NFR-08
it('names a source row for each line, except the lines at sea', () => {
  const { features } = JSON.parse(
    readFileSync('data/shapes/cape-colony.geojson', 'utf8')
  ) as { features: { properties: { id: string; source?: string } }[] };
  const rows = new Set(sources.sources.map(({ id }) => id));

  expect(
    features
      .filter(({ properties: { source } }) => !rows.has(source ?? ''))
      .map(({ properties: { id } }) => id)
      .filter(id => !id.startsWith('sea-'))
  ).toEqual([]);
});
