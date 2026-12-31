import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { UNIT_SQUARE } from '@ks/__tests__/boundary-data.ts';
import { typeRow } from '@ks/lib/domain/boundaries/schemas.mts';
import { writeFixture } from '@ks/server/boundaries/__tests__/write-fixture.ts';
import {
  loadBoundaryData,
  loadCoastline,
} from '@ks/server/boundaries/load.mts';

const props = {
  cites: [],
  confidence: 'high',
  contested: false,
  endKind: null,
  level: 'polity',
  polity: 'p1',
  source: 's1',
  startKind: 'event',
  validFrom: 0,
  validTo: null,
};

const EMPTY = {
  boundaries: [],
  names: [],
  parents: [],
  polities: [],
  sources: [],
  types: [],
};

const feature = { geometry: UNIT_SQUARE, properties: props, type: 'Feature' };

const source = {
  attribution: 'a',
  author: 'b',
  dateChecked: '2026-01-01',
  id: 's1',
  layer: 'l',
  licence: 'CC0',
  licenceLink: 'https://example.com',
  title: 't',
};

describe('loadBoundaryData', () => {
  let root: string;

  const write = (name: string, content: unknown) =>
    writeFixture(root, name, content);

  const collection = (features: unknown[]) => ({
    features,
    type: 'FeatureCollection',
  });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'load-'));
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('returns empty data when no files exist', () => {
    expect(loadBoundaryData(join(root, 'missing'))).toEqual({
      data: EMPTY,
      errors: [],
    });
  });

  it('loads rows and nested boundary files, ignoring other files', () => {
    write('polities.json', {
      names: [{ name: 'N', polity: 'p1', validFrom: 0, validTo: 5 }],
      parents: [],
      polities: [{ id: 'p1' }],
      types: [],
    });
    write('sources.json', { sources: [source] });
    write('boundaries/a/b.geojson', collection([feature]));
    write('boundaries/notes.txt', 'ignored');

    const { data, errors } = loadBoundaryData(root);

    expect(errors).toEqual([]);
    expect(data.polities).toEqual([{ id: 'p1' }]);
    expect(data.names).toHaveLength(1);
    expect(data.sources).toEqual([source]);
    expect(data.boundaries).toHaveLength(1);
    expect(data.boundaries[0]).toMatchObject({ polity: 'p1', validTo: null });
  });

  it('keeps the optional processing note on a source', () => {
    write('sources.json', {
      sources: [{ ...source, processing: 'Simplified to 500 m.' }],
    });

    const { data, errors } = loadBoundaryData(root);

    expect(errors).toEqual([]);
    expect(data.sources[0].processing).toBe('Simplified to 500 m.');
  });

  it('drops unknown fields from each row type', () => {
    write('polities.json', {
      names: [{ extra: 1, name: 'N', polity: 'p1', validFrom: 0, validTo: 5 }],
      parents: [
        { child: 'p1', extra: 1, parent: 'p2', validFrom: 0, validTo: null },
      ],
      polities: [{ extra: 1, id: 'p1' }],
      types: [
        { extra: 1, polity: 'p1', type: 'colony', validFrom: 0, validTo: null },
      ],
    });
    write('sources.json', { sources: [{ ...source, extra: 1 }] });

    const { data, errors } = loadBoundaryData(root);

    expect(errors).toEqual([]);
    expect(Object.keys(data.polities[0])).toEqual(['id']);
    expect(Object.keys(data.parents[0]).toSorted()).toEqual([
      'child',
      'parent',
      'validFrom',
      'validTo',
    ]);
    expect(Object.keys(data.types[0]).toSorted()).toEqual([
      'polity',
      'type',
      'validFrom',
      'validTo',
    ]);
    expect(Object.keys(data.names[0]).toSorted()).toEqual([
      'name',
      'polity',
      'validFrom',
      'validTo',
    ]);
    expect(Object.keys(data.sources[0]).toSorted()).toEqual(
      Object.keys(source).toSorted()
    );
  });

  it.each([
    ['not a date', 'soon'],
    ['not a real day', '2026-02-30'],
    ['an impossible month', '2026-13-01'],
    ['missing', undefined],
  ])('rejects a source whose check date is %s', (_, dateChecked) => {
    const sources = write('sources.json', {
      sources: [{ ...source, dateChecked }],
    });

    expect(loadBoundaryData(root).errors).toEqual([
      `${sources}: sources[0] is not a valid row`,
    ]);
  });

  it('rejects a source whose processing note is not text', () => {
    const sources = write('sources.json', {
      sources: [{ ...source, processing: 5 }],
    });

    expect(loadBoundaryData(root).errors).toEqual([
      `${sources}: sources[0] is not a valid row`,
    ]);
  });

  it('reports invalid JSON in the data files', () => {
    const polities = write('polities.json', '{ nope');
    const sources = write('sources.json', '{ nope');

    expect(loadBoundaryData(root).errors).toEqual([
      `${polities}: not valid JSON`,
      `${sources}: not valid JSON`,
    ]);
  });

  it('reports a list that is missing or not an array', () => {
    const polities = write('polities.json', { names: {} });
    const sources = write('sources.json', 'null');

    expect(loadBoundaryData(root).errors).toEqual([
      `${polities}: "polities" must be an array`,
      `${polities}: "names" must be an array`,
      `${polities}: "types" must be an array`,
      `${polities}: "parents" must be an array`,
      `${sources}: "sources" must be an array`,
    ]);
  });

  it('keeps no row from a list that is missing or not an array', () => {
    write('polities.json', { names: {} });
    write('sources.json', 'null');

    expect(loadBoundaryData(root).data).toEqual(EMPTY);
  });

  it('keeps no version from a boundary file that has a shape error', () => {
    write('boundaries/a.geojson', '{ nope');
    write('boundaries/b.geojson', 'null');
    write('boundaries/c.geojson', { type: 'Feature' });
    write('boundaries/d.geojson', { features: {}, type: 'FeatureCollection' });

    expect(loadBoundaryData(root).data.boundaries).toEqual([]);
  });

  it('ignores a .geojson file outside boundaries/', () => {
    write('stray.geojson', collection([feature]));
    write('other/stray.geojson', collection([feature]));

    expect(loadBoundaryData(root)).toEqual({ data: EMPTY, errors: [] });
  });

  it('reports invalid rows', () => {
    const polities = write('polities.json', {
      names: [{ name: 'N' }, null],
      parents: [{ child: 'p1', parent: 'p2', validFrom: 0 }],
      polities: [{ id: '' }],
      types: [
        { polity: 'p1', type: 'provnce', validFrom: 0, validTo: null },
        { polity: 'p1', type: 'country', validFrom: 0, validTo: null },
      ],
    });
    const sources = write('sources.json', { sources: [{ id: 's1' }] });

    expect(loadBoundaryData(root).errors).toEqual([
      `${polities}: polities[0] is not a valid row`,
      `${polities}: names[0] is not a valid row`,
      `${polities}: names[1] is not a valid row`,
      `${polities}: types[0] is not a valid row`,
      `${polities}: parents[0] is not a valid row`,
      `${sources}: sources[0] is not a valid row`,
    ]);
  });

  it.each(typeRow.shape.type.options)('accepts the type %s', type => {
    write('polities.json', {
      names: [],
      parents: [],
      polities: [],
      types: [{ polity: 'p1', type, validFrom: 0, validTo: null }],
    });

    const { data, errors } = loadBoundaryData(root);

    expect(errors).toEqual([]);
    expect(data.types[0].type).toBe(type);
  });

  it('reports boundary file shape errors', () => {
    const invalid = write('boundaries/a.geojson', '{ nope');
    const nul = write('boundaries/b.geojson', 'null');
    const bare = write('boundaries/c.geojson', { type: 'Feature' });
    const notArray = write('boundaries/d.geojson', {
      features: {},
      type: 'FeatureCollection',
    });

    expect(loadBoundaryData(root).errors.toSorted()).toEqual(
      [
        `${invalid}: not valid JSON`,
        `${nul}: type must be "FeatureCollection"`,
        `${bare}: type must be "FeatureCollection"`,
        `${notArray}: features must be an array`,
      ].toSorted()
    );
  });

  // BND-06
  it('loads each shipped feature as its properties, file and geometry', () => {
    const { data, errors } = loadBoundaryData(join(process.cwd(), 'data'));
    const expected = ['1652', '1910', '1994', 'today'].flatMap(name => {
      const file = join(process.cwd(), 'data', 'boundaries', `${name}.geojson`);
      const json = JSON.parse(readFileSync(file, 'utf8')) as {
        features: {
          geometry: unknown;
          properties: {
            cites?: string[];
            confidence: string;
            contested: boolean;
            endKind: null | string;
            level: string;
            polity: string;
            source: string;
            startKind: string;
            validFrom: number;
            validTo: null | number;
          };
        }[];
      };

      return json.features.map(({ geometry, properties }) => ({
        cites: properties.cites ?? [],
        confidence: properties.confidence,
        contested: properties.contested,
        endKind: properties.endKind,
        file,
        geometry,
        level: properties.level,
        polity: properties.polity,
        source: properties.source,
        startKind: properties.startKind,
        validFrom: properties.validFrom,
        validTo: properties.validTo,
      }));
    });

    expect(errors).toEqual([]);
    expect(expected.length).toBeGreaterThan(0);
    expect(
      data.boundaries.toSorted((a, b) => a.file.localeCompare(b.file))
    ).toEqual(expected);
  });

  // BND-07
  it('loads a version of the level area', () => {
    write(
      'boundaries/a.geojson',
      collection([{ ...feature, properties: { ...props, level: 'area' } }])
    );

    const { data, errors } = loadBoundaryData(root);

    expect(errors).toEqual([]);
    expect(data.boundaries.map(({ level }) => level)).toEqual(['area']);
  });

  it('reports each bad feature', () => {
    const path = write(
      'boundaries/a.geojson',
      collection([
        feature,
        null,
        { type: 'Point' },
        { geometry: UNIT_SQUARE, type: 'Feature' },
        {
          geometry: UNIT_SQUARE,
          properties: { ...props, level: 'x' },
          type: 'Feature',
        },
        {
          geometry: UNIT_SQUARE,
          properties: { ...props, confidence: 'x' },
          type: 'Feature',
        },
        { properties: props, type: 'Feature' },
        {
          geometry: { coordinates: [], type: 'Polygon' },
          properties: props,
          type: 'Feature',
        },
        {
          geometry: { coordinates: 1, type: 'MultiPolygon' },
          properties: props,
          type: 'Feature',
        },
      ])
    );

    expect(loadBoundaryData(root).errors).toEqual([
      `${path}: features[1] must be a "Feature"`,
      `${path}: features[2] must be a "Feature"`,
      `${path}: features[3] has invalid properties`,
      `${path}: features[4] (p1 from 1652-01-01) has invalid properties`,
      `${path}: features[5] (p1 from 1652-01-01) has invalid properties`,
      `${path}: features[6] geometry must be a MultiPolygon`,
      `${path}: features[7] geometry must be a MultiPolygon`,
      `${path}: features[8] geometry must be a MultiPolygon`,
    ]);
  });

  // BND-01
  it.each([
    ['no start kind', { startKind: undefined }],
    ['a start kind outside the four', { startKind: 'guess' }],
    ['an end kind outside the four', { endKind: 'guess' }],
    ['no end kind', { endKind: undefined }],
  ])('names the Polity and the day of a version with %s', (_, change) => {
    const path = write(
      'boundaries/a.geojson',
      collection([
        {
          ...feature,
          properties: { ...props, polity: 'cape', validFrom: 10, ...change },
        },
      ])
    );

    expect(loadBoundaryData(root).errors).toEqual([
      `${path}: features[0] (cape from 1652-01-11) has invalid properties`,
    ]);
  });

  it.each(['event', 'record', 'inferred', 'unknown'])(
    'accepts the kind %s for a start and an end',
    kind => {
      write(
        'boundaries/a.geojson',
        collection([
          {
            ...feature,
            properties: { ...props, endKind: kind, startKind: kind },
          },
        ])
      );

      const { data, errors } = loadBoundaryData(root);

      expect(errors).toEqual([]);
      expect(data.boundaries[0]).toMatchObject({
        endKind: kind,
        startKind: kind,
      });
    }
  );

  it('names no Polity when the properties have none to name', () => {
    const path = write(
      'boundaries/a.geojson',
      collection([
        {
          ...feature,
          properties: { ...props, polity: 5 },
        },
        {
          ...feature,
          properties: { ...props, validFrom: 1.5 },
        },
        { ...feature, properties: { ...props, level: 'x', validFrom: 1e9 } },
        { ...feature, properties: { ...props, polity: '' } },
        {
          ...feature,
          properties: { ...props, level: 'x', validFrom: -99_950_000 },
        },
      ])
    );

    expect(loadBoundaryData(root).errors).toEqual([
      `${path}: features[0] has invalid properties`,
      `${path}: features[1] has invalid properties`,
      `${path}: features[2] has invalid properties`,
      `${path}: features[3] has invalid properties`,
      `${path}: features[4] has invalid properties`,
    ]);
  });

  it('reads the lines of a coastline and skips a null or another geometry', () => {
    const line = [
      [0, 0],
      [1, 1],
    ];
    const path = write(
      'coast.geojson',
      collection([
        { geometry: { coordinates: line, type: 'LineString' } },
        { geometry: { coordinates: [line, line], type: 'MultiLineString' } },
        { geometry: null },
        { geometry: { coordinates: [0, 0], type: 'Point' } },
      ])
    );

    expect(loadCoastline(path)).toEqual([line, line, line]);
  });

  it('stops on a coastline file that is not valid JSON, or that is missing', () => {
    const path = write('bad.geojson', '{');

    expect(() => loadCoastline(path)).toThrow(`${path}: not valid JSON`);
    expect(() => loadCoastline(join(root, 'none.geojson'))).toThrow(
      'must be a GeoJSON file of lines'
    );
  });

  it('stops on a coastline with a line that is not a list of points', () => {
    const lines = [
      collection([{ geometry: { coordinates: [0, 0], type: 'LineString' } }]),
      collection([
        { geometry: { coordinates: [[0, 0]], type: 'MultiLineString' } },
      ]),
      collection([{}]),
      { type: 'FeatureCollection' },
    ];

    for (const [at, content] of lines.entries()) {
      const path = write(`bad-${at}.geojson`, content);

      expect(() => loadCoastline(path)).toThrow(
        `${path}: must be a GeoJSON file of lines`
      );
    }
  });
});
