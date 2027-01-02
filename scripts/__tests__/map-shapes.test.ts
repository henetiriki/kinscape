import mapshaper from 'mapshaper';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

import type { MapShapesConfig as Config } from '@ks/scripts/types.ts';

import polities from '@ks/data/polities.json' with { type: 'json' };
import sources from '@ks/data/sources.json' with { type: 'json' };
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import { kind } from '@ks/lib/domain/boundaries/schemas.mts';
import { PRECISIONS } from '@ks/lib/domain/map/map-date.mts';
import {
  makeRoot,
  removeRoot,
  writeUnder,
} from '@ks/scripts/__tests__/temp-root.ts';
import {
  buildCommands,
  makeShapes,
  OUTPUT,
  readConfigs,
  ringOf,
  run,
  spansOf,
  stretchOf,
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
  endKind: 'record',
  polity: 'cape-colony',
  shapes: [
    {
      confidence: 'low',
      from: '1652-04-06',
      lines: ['edge', 'sea'],
      note: 'Vol. 2, p. 14.',
      precision: 'day',
      source: 'theal-history',
      startKind: 'event',
    },
    {
      cites: ['theal-history'],
      confidence: 'high',
      from: '1660-01-01',
      lines: ['edge', 'river', 'sea'],
      note: 'Vol. 1, p. 35.',
      precision: 'day',
      source: 'theal-history-1795',
      startKind: 'inferred',
    },
  ],
};

/** A second Polity that starts on the same day as a shape of the first. */
const PROVINCE: Config = {
  endDay: '1661-01-01',
  polity: 'queen-adelaide-province',
  shapes: [
    {
      confidence: 'low',
      from: '1660-01-01',
      lines: ['river', 'sea'],
      note: 'Vol. 2, p. 114.',
      precision: 'day',
      source: 'theal-history-1795',
      startKind: 'unknown',
    },
  ],
};
const PROVINCE_RING = 'queen-adelaide-province/1660-01-01';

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

// BND-10: two areas can use one river line from opposite sides.
it('takes a line with a leading "-" from its last point to its first', () => {
  expect(ringOf(['edge', '-river'], lines)).toStrictEqual([
    ...EDGE,
    ...RIVER.toReversed(),
    EDGE[0],
  ]);
  expect(RIVER[0]).toStrictEqual([0, 4]);
});

/** The geometry that `makeShapes` gives mapshaper for the first shape of `CONFIG`, with `more` set on it. */
const geometryWith = async (more: Partial<Config['shapes'][number]>) => {
  let input = '';

  await makeShapes(
    [{ ...CONFIG, shapes: [{ ...CONFIG.shapes[0], ...more }] }],
    texts,
    {
      applyCommands: (commands, files) => {
        input = String(files['rings.geojson']);

        return echo().applyCommands(commands, files);
      },
    }
  );

  return JSON.parse(input).features[0].geometry;
};

// BND-10: an area can hold two parts that do not touch.
it('gives a shape with parts one ring for each part', async () => {
  expect(await geometryWith({ parts: [['river', 'sea']] })).toStrictEqual({
    coordinates: [[[...EDGE, ...SEA, EDGE[0]]], [[...RIVER, ...SEA, RIVER[0]]]],
    type: 'MultiPolygon',
  });
});

// BND-06: a reserve that the Polity surrounds is an inner ring.
it('gives a shape with holes one inner ring for each hole', async () => {
  expect(
    await geometryWith({ holes: [['river', 'sea'], ['river']] })
  ).toStrictEqual({
    coordinates: [
      [...EDGE, ...SEA, EDGE[0]],
      [...RIVER, ...SEA, RIVER[0]],
      [...RIVER, RIVER[0]],
    ],
    type: 'Polygon',
  });
});

// BND-10: a shape with parts keeps its holes, in the first polygon only.
it('gives a shape with parts and holes the holes in its first polygon', async () => {
  expect(
    await geometryWith({ holes: [['river']], parts: [['river', 'sea']] })
  ).toStrictEqual({
    coordinates: [
      [
        [...EDGE, ...SEA, EDGE[0]],
        [...RIVER, RIVER[0]],
      ],
      [[...RIVER, ...SEA, RIVER[0]]],
    ],
    type: 'MultiPolygon',
  });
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

const NO_RIVERS = JSON.stringify({ features: [], type: 'FeatureCollection' });

const texts = { land: '{}', lines: LINES, rivers: NO_RIVERS };

it('ends each shape on the first day of the next one', async () => {
  const { features } = await makeShapes([CONFIG], texts, echo());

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

// BND-10 (#1663 plan step 4)
it('gives a version the level of its config, and the level polity with none', async () => {
  const area = { ...CONFIG, level: 'area' } as Config;
  const made = (config: Config) =>
    makeShapes([config], texts, echo()).then(({ features }) =>
      features.map(({ properties }) => properties.level)
    );

  expect(await made(area)).toStrictEqual(['area', 'area']);
  expect(await made({ ...CONFIG, level: 'district' } as Config)).toStrictEqual([
    'district',
    'district',
  ]);
  expect(await made(CONFIG)).toStrictEqual(['polity', 'polity']);
});

/** The config with `change` on its first shape. */
const firstShape = (change: Partial<Config['shapes'][number]>): Config => {
  const [first, ...others] = CONFIG.shapes;

  return { ...CONFIG, shapes: [{ ...first, ...change }, ...others] };
};

// BND-10 (#1663 plan step 4)
it('ends a shape on its own `to` day, so a gap can lie before the next shape', async () => {
  const { features } = await makeShapes(
    [firstShape({ to: '1655-01-01' })],
    texts,
    echo()
  );

  expect(features.map(({ properties }) => properties.validTo)).toStrictEqual([
    toDay('1655-01-01'),
    toDay('1795-09-16'),
  ]);
});

// MAP-01
it('gives the span of each shape: its Polity, days and line ids', () => {
  expect(spansOf(CONFIG)).toStrictEqual([
    {
      contested: false,
      from: '1652-04-06',
      lines: ['edge', 'sea'],
      polity: 'cape-colony',
      to: '1660-01-01',
    },
    {
      contested: false,
      from: '1660-01-01',
      lines: ['edge', 'river', 'sea'],
      polity: 'cape-colony',
      to: '1795-09-16',
    },
  ]);
});

// BND-01
it('gives the last shape of a file with no `endDay` no last day', async () => {
  const config: Config = { ...CONFIG, endDay: undefined };
  const { features } = await makeShapes([config], texts, echo());

  expect(spansOf(config).map(({ to }) => to)).toStrictEqual([
    '1660-01-01',
    null,
  ]);
  expect(features.map(({ properties }) => properties.validTo)).toStrictEqual([
    toDay('1660-01-01'),
    null,
  ]);
});

// BND-04
it('gives `contested: true` to a contested shape and `false` to a shape with no field', async () => {
  const config = firstShape({ contested: true });
  const { features } = await makeShapes([config], texts, echo());

  expect(features.map(({ properties }) => properties.contested)).toStrictEqual([
    true,
    false,
  ]);
  expect(spansOf(config).map(({ contested }) => contested)).toStrictEqual([
    true,
    false,
  ]);
});

// MAP-01
it('ends a span on its `to` day, drops a leading "-", and counts the parts and holes but no sea line', () => {
  const [span] = spansOf({
    ...CONFIG,
    shapes: [
      {
        ...CONFIG.shapes[0],
        holes: [['-hole']],
        lines: ['-edge', 'sea-gap', 'river'],
        parts: [['-part', 'sea-bay']],
        to: '1655-01-01',
      },
    ],
  });

  expect(span.to).toBe('1655-01-01');
  expect(span.lines).toStrictEqual(['edge', 'river', 'part', 'hole']);
});

it('makes one version per shape from the clipped rings', async () => {
  const { features } = await makeShapes([CONFIG], texts, echo());

  expect(features.map(({ properties }) => properties)).toStrictEqual([
    {
      cites: [],
      confidence: 'low',
      contested: false,
      endKind: null,
      level: 'polity',
      polity: 'cape-colony',
      source: 'theal-history',
      startKind: 'event',
      validFrom: toDay('1652-04-06'),
      validTo: toDay('1660-01-01'),
    },
    {
      cites: ['theal-history'],
      confidence: 'high',
      contested: false,
      endKind: 'record',
      level: 'polity',
      polity: 'cape-colony',
      source: 'theal-history-1795',
      startKind: 'inferred',
      validFrom: toDay('1660-01-01'),
      validTo: toDay('1795-09-16'),
    },
  ]);
  expect(features[0].geometry.type).toBe('MultiPolygon');
});

const endKindsOf = async (configs: Config[]) =>
  (await makeShapes(configs, texts, echo())).features.map(
    ({ properties }) => properties.endKind
  );

// BND-01
it('copies the start kind of each shape', async () => {
  const { features } = await makeShapes([CONFIG, PROVINCE], texts, echo());

  expect(features.map(({ properties }) => properties.startKind)).toStrictEqual([
    'event',
    'inferred',
    'unknown',
  ]);
});

// BND-01
it('gives the end kind of a shape with `to` to that shape, and the end kind of the config to the last shape', async () => {
  const config = firstShape({ endKind: 'unknown', to: '1655-01-01' });

  expect(await endKindsOf([config])).toStrictEqual(['unknown', 'record']);
});

// BND-01 (plan D5)
it('gives the end kind null to a shape that has `to` and no end kind, and to the last shape of a config with no end kind', async () => {
  const config: Config = {
    ...firstShape({ to: '1655-01-01' }),
    endKind: undefined,
  };

  expect(await endKindsOf([config])).toStrictEqual([null, null]);
});

// BND-01
it('gives the end kind null to a shape that ends on the first day of the next one', async () => {
  expect(await endKindsOf([CONFIG, PROVINCE])).toStrictEqual([
    null,
    'record',
    null,
  ]);
});

// BND-01
it('gives the last shape of a file with no `endDay` no end kind', async () => {
  const config: Config = { ...CONFIG, endDay: undefined };

  expect(await endKindsOf([config])).toStrictEqual([null, null]);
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

  expect((await makeShapes([CONFIG], texts, bytes)).features).toHaveLength(2);
});

it('stops when mapshaper writes no file', async () => {
  await expect(
    makeShapes([CONFIG], texts, { applyCommands: () => Promise.resolve({}) })
  ).rejects.toThrow('mapshaper wrote no clipped.json');
});

it('stops on a shape that has no land', async () => {
  await expect(
    makeShapes([CONFIG], texts, echo('cape-colony/1660-01-01'))
  ).rejects.toThrow('The shape cape-colony/1660-01-01 has no land');
});

it('stops on a shape that mapshaper keeps with no geometry', async () => {
  const clipped = {
    features: CONFIG.shapes.map(({ from }) => ({
      geometry: null,
      properties: { id: `cape-colony/${from}` },
      type: 'Feature',
    })),
    type: 'FeatureCollection',
  };

  await expect(
    makeShapes([CONFIG], texts, {
      applyCommands: () =>
        Promise.resolve({ 'clipped.json': JSON.stringify(clipped) }),
    })
  ).rejects.toThrow('The shape cape-colony/1652-04-06 has no land');
});

// BND-01
it('keeps the shapes of two Polities apart, also on one first day', async () => {
  const { features } = await makeShapes([CONFIG, PROVINCE], texts, echo());

  expect(
    features.map(({ geometry, properties: { polity, validTo } }) => ({
      points: (geometry.coordinates as number[][][][])[0][0].length,
      polity,
      validTo,
    }))
  ).toStrictEqual([
    { points: 5, polity: 'cape-colony', validTo: toDay('1660-01-01') },
    { points: 8, polity: 'cape-colony', validTo: toDay('1795-09-16') },
    {
      points: 6,
      polity: 'queen-adelaide-province',
      validTo: toDay('1661-01-01'),
    },
  ]);
  await expect(
    makeShapes([CONFIG, PROVINCE], texts, echo(PROVINCE_RING))
  ).rejects.toThrow(`The shape ${PROVINCE_RING} has no land`);
});

const UPPER = [
  [0, 0],
  [1, 0],
  [2, 0],
];
/** Runs against the flow of `UPPER`, as a feature of Natural Earth can. */
const LOWER = [
  [5, 1],
  [4, 0],
  [3, 0],
  [2, 0],
];
const PARTS = [UPPER, LOWER] as never;

it('cuts the stretch of a river between the vertices nearest its two ends', () => {
  const stretch = [
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
  ];

  expect(
    stretchOf(PARTS, [
      [1.1, 0.2],
      [4.1, -0.1],
    ])
  ).toStrictEqual(stretch);
  expect(
    stretchOf(PARTS, [
      [4.1, -0.1],
      [1.1, 0.2],
    ])
  ).toStrictEqual(stretch.toReversed());
});

it('stops if the parts of the river do not join', () => {
  const apart = [
    UPPER,
    [
      [8, 0],
      [9, 0],
    ],
  ] as never;

  expect(() =>
    stretchOf(apart, [
      [0, 0],
      [9, 0],
    ])
  ).toThrow('The river has a gap between 0,0 and 9,0');
});

it('takes a river line from the basemap', async () => {
  const river = JSON.stringify({
    features: [
      ...(
        JSON.parse(LINES) as { features: { properties: { id: string } }[] }
      ).features.filter(({ properties }) => properties.id !== 'river'),
      {
        geometry: {
          coordinates: [
            [1, 0],
            [5, 1],
          ],
          type: 'LineString',
        },
        properties: {
          id: 'river',
          river: 'Orange',
          source: 'natural-earth-rivers',
        },
        type: 'Feature',
      },
    ],
    type: 'FeatureCollection',
  });
  const rivers = JSON.stringify({
    features: [
      {
        geometry: { coordinates: UPPER, type: 'LineString' },
        properties: { name: 'Orange' },
        type: 'Feature',
      },
      {
        geometry: { coordinates: [LOWER], type: 'MultiLineString' },
        properties: { name: 'Orange' },
        type: 'Feature',
      },
      {
        geometry: {
          coordinates: [
            [1, 0],
            [5, 1],
          ],
          type: 'LineString',
        },
        properties: { name: 'Vaal' },
        type: 'Feature',
      },
    ],
    type: 'FeatureCollection',
  });
  const { features } = await makeShapes(
    [CONFIG],
    { ...texts, lines: river, rivers },
    echo()
  );

  expect(features[1].geometry.coordinates).toStrictEqual([
    [[...EDGE, [1, 0], [2, 0], [3, 0], [4, 0], [5, 1], ...SEA, EDGE[0]]],
  ]);
});

it('names a river that the basemap lacks', async () => {
  const lines = LINES.replace('"id":"river"', '"id":"river","river":"Ornage"');

  await expect(
    makeShapes([CONFIG], { ...texts, lines }, echo())
  ).rejects.toThrow('The basemap has no river Ornage');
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
  writeUnder(root, 'data/shapes/lines.geojson', LINES);
  writeUnder(
    root,
    'data/shapes/queen-adelaide-province.json',
    JSON.stringify(PROVINCE)
  );
  writeUnder(root, 'public/map/land.geojson', '{}');
  writeUnder(root, 'public/map/rivers.geojson', NO_RIVERS);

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
  ).toHaveLength(3);
});

// BND-06
it('makes the committed shapes from the committed lines and land', async () => {
  const read = (path: string) => readFileSync(path, 'utf8');
  const made = await makeShapes(
    readConfigs('.'),
    {
      land: read('public/map/land.geojson'),
      lines: read('data/shapes/lines.geojson'),
      rivers: read('public/map/rivers.geojson'),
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
    readFileSync('data/shapes/lines.geojson', 'utf8')
  ) as { features: { properties: { id: string; source?: string } }[] };
  const rows = new Set(sources.sources.map(({ id }) => id));

  expect(
    features
      .filter(({ properties: { source } }) => !rows.has(source ?? ''))
      .map(({ properties: { id } }) => id)
      .filter(id => !id.startsWith('sea-'))
  ).toEqual([]);
});

/** The 44 rows of the short texts of the sources of the shapes and the lines. */
const SHAPE_ROWS = [
  'bartholomew-1885',
  'basutoland-records',
  'bird-annals-of-natal',
  'boon-orange-free-state-1885',
  'borckenhagen-oranjevrijstaat-1892',
  'britannica-1911',
  'cape-gazette-1829',
  'cape-gazette-1837',
  'cape-gazette-1848',
  'cape-gazette-1910',
  'cory-rise',
  'creswicke-transvaal-war',
  'dower-kokstad-1902',
  'eybers-select-documents',
  'government-gazette-za',
  'hansard-1895-05-03',
  'hdx-cod-ab-zaf',
  'henkel-kaffraria-1903',
  'hertslet-africa',
  'leutwein-elf-jahre',
  'natal-blue-books',
  'natal-handbook-1911',
  'native-affairs-commission-1905',
  'natives-land-commission-1916',
  'natural-earth-rivers',
  'orange-free-state-sketch-1876',
  'orc-proclamations-1902',
  'south-west-africa-natives-1918',
  'stieler-1891',
  'stow-native-races',
  'theal-history',
  'theal-history-1795',
  'theal-history-1873',
  'transvaal-proclamations-1900-1902',
  'tso-3124-middelburg-1960',
  'tso-3420-riversdale-1961',
  'union-census-1918',
  'union-year-book-6',
  'union-year-book-8',
  'vmap0-rivers',
  'walker-historical-atlas-1922',
  'war-office-native-tribes',
  'za-acts-1993-2009',
  'zar-codex-1894',
];

/** A day, a month and a year: "6 April 1652". */
const FULL_DATE = /\d{1,2} [A-Z][a-z]{2,8} \d{4}/;
const ISO_DATE = /\d{4}-\d{2}-\d{2}/;
/** The day of the HDX upload: a date of the data, not of a border. */
const UPLOAD_DAY = 'updated 2026-12-18';

const committed = readConfigs('.').flatMap(({ polity, shapes }) =>
  shapes.map(shape => ({ ...shape, label: `${polity}/${shape.from}` }))
);

// BND-01
it('gives each committed shape a note with a page, and a precision', () => {
  expect(committed).toHaveLength(649);
  expect(
    committed
      .filter(({ note }) => !/\b(pp?\.|sheets?) \d/.test(note ?? ''))
      .map(({ label }) => label)
  ).toEqual([]);
  expect(
    committed
      .filter(({ precision }) => !PRECISIONS.includes(precision))
      .map(({ label }) => label)
  ).toEqual([]);
});

// BND-01
it('gives each committed shape a start kind, and an end kind only with `to`', () => {
  expect(
    committed
      .filter(({ startKind }) => !kind.options.includes(startKind))
      .map(({ label }) => label)
  ).toEqual([]);
  expect(
    committed
      .filter(
        ({ endKind, to }) =>
          (endKind === undefined) !== (to === undefined) ||
          (endKind !== undefined && !kind.options.includes(endKind))
      )
      .map(({ label }) => label)
  ).toEqual([]);
});

// BND-01 (plan D5)
it('gives each committed config with an `endDay` an end kind, but Lesotho and eSwatini', () => {
  expect(
    readConfigs('.')
      .filter(
        ({ endDay, endKind }) =>
          (endDay === undefined) !== (endKind === undefined)
      )
      .map(({ polity }) => polity)
      .toSorted()
  ).toEqual(['eswatini', 'lesotho']);
});

// BND-01
it('gives a committed shape with the precision month or year low confidence, a first day, and its words', () => {
  const rough = committed.filter(({ precision }) => precision !== 'day');

  expect(rough.length).toBeGreaterThan(0);
  for (const { confidence, from, label, note, precision } of rough) {
    expect(confidence, label).toBe('low');
    expect(from, label).toMatch(precision === 'year' ? /-01-01$/ : /-01$/);
    expect(note, label).toContain(`only the ${precision}`);
  }
});

// NFR-08
it('holds no Polity name and no full date in the 44 short texts', () => {
  const names = polities.names.map(({ name }) => name);
  const rows = sources.sources.filter(({ id }) => SHAPE_ROWS.includes(id));

  expect(rows.map(({ id }) => id).toSorted()).toEqual(SHAPE_ROWS);
  for (const { id, processing = '' } of rows) {
    expect(
      names.filter(name => processing.includes(name)),
      id
    ).toEqual([]);
    expect(processing, id).not.toMatch(FULL_DATE);
    expect(processing.replace(UPLOAD_DAY, ''), id).not.toMatch(ISO_DATE);
  }
});
