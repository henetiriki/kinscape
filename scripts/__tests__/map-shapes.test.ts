import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

import type { MapShapesConfig as Config } from '@ks/scripts/types.ts';

import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  makeRoot,
  removeRoot,
  writeUnder,
} from '@ks/scripts/__tests__/temp-root.ts';
import {
  buildCommands,
  days,
  makeShapes,
  OUTPUT,
  ringOf,
  run,
  stretch,
} from '@ks/scripts/map-shapes.mts';

// BND-06
const collectionOf = (lines: Record<string, number[][]>) =>
  JSON.stringify({
    features: Object.entries(lines).map(([id, coordinates]) => ({
      geometry: { coordinates, type: 'LineString' },
      properties: { id },
      type: 'Feature',
    })),
    type: 'FeatureCollection',
  });

const LINES = collectionOf({
  edge: [
    [0, 0],
    [0, 4],
  ],
  sea: [
    [4, 4],
    [4, 0],
  ],
});
const RIVERS = collectionOf({
  101: [
    [0, 4],
    [1, 4],
    [2, 4],
    [3, 4],
    [4, 4],
  ],
});

const CONFIG: Config = {
  endDay: '1795-09-16',
  polity: 'cape-colony',
  shapes: [
    {
      confidence: 'low',
      from: '1652-04-06',
      id: 'a',
      parts: [
        { line: 'edge' },
        { from: [0, 4], river: '101', to: [4, 4] },
        { line: 'sea' },
      ],
    },
    {
      confidence: 'low',
      from: '1660-01-01',
      id: 'b',
      parts: [{ line: 'edge' }],
    },
  ],
  source: 'theal-history',
};

const lines = new Map([
  [
    'edge',
    [
      [0, 0],
      [0, 4],
    ],
  ],
]) as never;
const rivers = new Map([
  [
    '101',
    [
      [0, 4],
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ],
  ],
]) as never;

it('takes a river stretch in the direction of the ring', () => {
  expect(
    stretch({ from: [1, 4], river: '101', to: [3, 4] }, lines, rivers)
  ).toStrictEqual([
    [1, 4],
    [2, 4],
    [3, 4],
  ]);
  expect(
    stretch({ from: [3, 4], river: '101', to: [1, 4] }, lines, rivers)
  ).toStrictEqual([
    [3, 4],
    [2, 4],
    [1, 4],
  ]);
});

it('joins the parts in order and closes the ring', () => {
  expect(
    ringOf(
      [{ line: 'edge' }, { from: [0, 4], river: '101', to: [2, 4] }],
      lines,
      rivers
    )
  ).toStrictEqual([
    [0, 0],
    [0, 4],
    [0, 4],
    [1, 4],
    [2, 4],
    [0, 0],
  ]);
});

it('stops on a part with no line', () => {
  expect(() => ringOf([{ line: 'gone' }], lines, rivers)).toThrow(
    'No line with the id gone'
  );
});

it('ends each shape on the first day of the next one', () => {
  expect(days(CONFIG.shapes, CONFIG.endDay)).toStrictEqual([
    { validFrom: toDay('1652-04-06'), validTo: toDay('1660-01-01') },
    { validFrom: toDay('1660-01-01'), validTo: toDay('1795-09-16') },
  ]);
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

const texts = { land: '{}', lines: LINES, rivers: RIVERS };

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
  await expect(makeShapes(CONFIG, texts, echo('b'))).rejects.toThrow(
    'The shape b has no land'
  );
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
  writeUnder(root, 'data/shapes/rivers.geojson', RIVERS);
  writeUnder(root, 'public/map/land.geojson', '{}');

  await run(root, echo());

  expect(OUTPUT).toBe('data/boundaries/1652.geojson');
  expect(
    JSON.parse(readFileSync(join(root, OUTPUT), 'utf8')).features
  ).toHaveLength(2);
});
