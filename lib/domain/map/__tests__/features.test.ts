import { describe, expect, it } from 'vitest';

import type {
  BoundaryData,
  BoundaryVersion,
} from '@ks/lib/domain/boundaries/types.ts';

import { BLOEMFONTEIN } from '@ks/lib/domain/boundaries/__tests__/points';
import { source } from '@ks/lib/domain/boundaries/__tests__/source';
import { asDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { politiesAt } from '@ks/lib/domain/boundaries/polities-at.mts';
import { borderLines } from '@ks/lib/domain/map/borders/borders.mts';
import {
  boundaryFile,
  lookupOf,
  polityCollection,
} from '@ks/lib/domain/map/features.mts';
import { chainOn } from '@ks/lib/domain/pins/chain.mts';
import { loadAppData } from '@ks/server/boundaries/app-data';

const named = (
  name: string,
  polity: string,
  validFrom: number,
  validTo: null | number
) => ({
  name,
  polity,
  validFrom: asDay(validFrom),
  validTo: validTo === null ? null : asDay(validTo),
});

const polygon = (x: number, y: number, size: number) => [
  [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
    [x, y],
  ],
];

const version = (
  polity: string,
  validFrom: number,
  validTo: null | number,
  coordinates = [polygon(0, 0, 2)]
): BoundaryVersion => ({
  cites: [],
  confidence: 'high',
  contested: false,
  endKind: validTo === null ? null : 'inferred',
  file: 'f',
  geometry: { coordinates, type: 'MultiPolygon' },
  level: 'polity',
  polity,
  source: 's',
  startKind: 'record',
  validFrom: asDay(validFrom),
  validTo: validTo === null ? null : asDay(validTo),
});

const district = (
  polity: string,
  validFrom: number,
  validTo: null | number
): BoundaryVersion => ({
  ...version(polity, validFrom, validTo),
  level: 'district',
});

const data = (overrides: Partial<BoundaryData>): BoundaryData => ({
  boundaries: [],
  names: [],
  parents: [],
  polities: [],
  sources: [],
  types: [],
  ...overrides,
});

describe('polityCollection', () => {
  it('has a boundary feature per Boundary version, dated', () => {
    const { features } = polityCollection(
      data({ boundaries: [version('a', 10, 20)] })
    );

    expect(features).toEqual([
      {
        geometry: expect.objectContaining({ type: 'MultiPolygon' }),
        properties: {
          confidence: 'high',
          contested: false,
          endKind: 'inferred',
          kind: 'boundary',
          polity: 'a',
          startKind: 'record',
          validFrom: 10,
          validTo: 20,
        },
        type: 'Feature',
      },
    ]);
  });

  it('puts one dated label point per name row inside the largest polygon', () => {
    const { features } = polityCollection(
      data({
        boundaries: [
          version('a', 0, null, [
            polygon(0, 0, 1),
            polygon(10, 10, 4),
            polygon(20, 20, 2),
          ]),
        ],
        names: [named('Alpha', 'a', 5, null)],
      })
    );
    const label = features.find(f => f.properties.kind === 'label');

    expect(label?.properties).toEqual({
      kind: 'label',
      name: 'Alpha',
      polity: 'a',
      validFrom: 5,
      validTo: null,
    });
    expect(label?.geometry).toEqual({
      coordinates: [12, 12],
      type: 'Point',
    });
  });

  it('labels the first of two polygons of the same area', () => {
    const { features } = polityCollection(
      data({
        boundaries: [
          version('a', 0, null, [polygon(0, 0, 4), polygon(10, 10, 4)]),
        ],
        names: [named('Alpha', 'a', 0, null)],
      })
    );
    const label = features.find(f => f.properties.kind === 'label');

    expect(label?.geometry).toEqual({ coordinates: [2, 2], type: 'Point' });
  });

  it('types the collection and each label as GeoJSON', () => {
    const collection = polityCollection(
      data({
        boundaries: [version('a', 0, null)],
        names: [named('Alpha', 'a', 0, null)],
      })
    );

    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features.map(({ type }) => type)).toEqual([
      'Feature',
      'Feature',
    ]);
  });

  it('labels each name row from a Boundary version of its own dates', () => {
    const { features } = polityCollection(
      data({
        boundaries: [
          version('a', 0, 10, [polygon(0, 0, 2)]),
          version('a', 10, null, [polygon(50, 50, 2)]),
          version('b', 0, null, [polygon(80, 80, 2)]),
        ],
        names: [
          named('Old', 'a', 0, 10),
          named('New', 'a', 10, null),
          named('Orphan', 'c', 0, null),
        ],
      })
    );
    const labels = features.filter(f => f.properties.kind === 'label');

    expect(labels.map(f => [f.properties.name, f.geometry])).toEqual([
      ['Old', { coordinates: [1, 1], type: 'Point' }],
      ['New', { coordinates: [51, 51], type: 'Point' }],
    ]);
  });

  it('moves one name to each Boundary version it overlaps, dated to the overlap', () => {
    const { features } = polityCollection(
      data({
        boundaries: [
          version('a', 0, 10, [polygon(0, 0, 2)]),
          version('a', 10, 30, [polygon(50, 50, 2)]),
          version('a', 30, null, [polygon(70, 70, 2)]),
        ],
        names: [named('Same', 'a', 5, 40), named('Open', 'a', 20, null)],
      })
    );
    const labels = features.filter(f => f.properties.kind === 'label');

    expect(
      labels.map(f => [
        f.properties.name,
        f.properties.validFrom,
        f.properties.validTo,
        f.geometry,
      ])
    ).toEqual([
      ['Same', 5, 10, { coordinates: [1, 1], type: 'Point' }],
      ['Same', 10, 30, { coordinates: [51, 51], type: 'Point' }],
      ['Same', 30, 40, { coordinates: [71, 71], type: 'Point' }],
      ['Open', 20, 30, { coordinates: [51, 51], type: 'Point' }],
      ['Open', 30, null, { coordinates: [71, 71], type: 'Point' }],
    ]);
  });

  describe('a contested area', () => {
    const claim = (polity: string, validFrom: number, validTo: number) => ({
      ...version(polity, validFrom, validTo),
      contested: true,
    });
    const contested = polityCollection(
      data({
        boundaries: [claim('colony', 40, 80), claim('republic', 30, 90)],
        names: [
          named('Republic', 'republic', 30, null),
          named('Colony', 'colony', 40, 70),
          named('Province', 'colony', 70, null),
        ],
      })
    );
    const of = (kind: string) =>
      contested.features.filter(f => f.properties.kind === kind);

    // BND-04
    it('has one hatch feature for the two claims, dated to their overlap', () => {
      expect(of('hatch')).toEqual([
        {
          geometry: expect.objectContaining({ type: 'MultiPolygon' }),
          properties: {
            kind: 'hatch',
            polity: 'republic',
            validFrom: 40,
            validTo: 80,
          },
          type: 'Feature',
        },
      ]);
    });

    // MAP-04
    it('has one label for each name row of the second claim, with the first name and the other', () => {
      expect(of('label').map(({ properties }) => properties)).toEqual([
        {
          kind: 'label',
          name: 'Republic',
          other: 'Colony',
          polity: 'republic',
          validFrom: 40,
          validTo: 70,
        },
        {
          kind: 'label',
          name: 'Republic',
          other: 'Province',
          polity: 'republic',
          validFrom: 70,
          validTo: 80,
        },
      ]);
    });

    // MAP-04
    it('has no plain label for a claim, and still a boundary feature for each', () => {
      expect(of('boundary')).toHaveLength(2);
      expect(
        of('label').filter(({ properties }) => !('other' in properties))
      ).toEqual([]);
    });

    it('has no label for name rows that share no day with the area', () => {
      const { features } = polityCollection(
        data({
          boundaries: [claim('a', 10, 20), claim('b', 10, 20)],
          names: [named('A', 'a', 10, 15), named('B', 'b', 15, null)],
        })
      );

      expect(features.filter(f => f.properties.kind === 'label')).toEqual([]);
      expect(features.filter(f => f.properties.kind === 'hatch')).toHaveLength(
        1
      );
    });
  });
});

// NFR-08, BND-06
describe('boundaryFile', () => {
  it('holds the features of polityCollection, the border lines and the cited sources', () => {
    const cited = source('s');
    const input = data({
      boundaries: [version('a', 0, null)],
      sources: [cited, source('unused')],
    });
    const file = boundaryFile(input, []);

    expect(file).toEqual({
      ...polityCollection(input),
      features: [
        ...polityCollection(input).features,
        ...borderLines(input.boundaries, []),
      ],
      names: input.names,
      parents: input.parents,
      sources: [cited],
      types: input.types,
    });
    expect(file.features.map(({ properties }) => properties.kind)).toEqual([
      'boundary',
      'border',
    ]);
  });

  // BND-05
  it('draws no line on the coast that it is given', () => {
    const input = data({ boundaries: [version('a', 0, null)] });
    const coast = [
      [
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
        [0, 0],
      ],
    ];

    expect(boundaryFile(input, coast).features).toHaveLength(1);
  });

  // BND-10 (#1662 plan D7)
  it('gives an area the kind area, and no colony label and no colony border', () => {
    const area = { ...version('g', 0, null), level: 'area' as const };
    const input = data({
      boundaries: [area],
      names: [named('Gcaleka', 'g', 0, null)],
    });
    const { features } = boundaryFile(input, []);

    expect(
      features.filter(({ properties }) =>
        ['border', 'label'].includes(String(properties.kind))
      )
    ).toEqual([]);
    expect(features.slice(0, 1)).toEqual([
      {
        geometry: expect.objectContaining({ type: 'MultiPolygon' }),
        properties: {
          confidence: 'high',
          contested: false,
          endKind: null,
          kind: 'area',
          polity: 'g',
          startKind: 'record',
          validFrom: 0,
          validTo: null,
        },
        type: 'Feature',
      },
    ]);
  });

  // BND-10, MAP-05
  it('gives an area a label point and a dotted line of its own kind', () => {
    const area = { ...version('g', 0, null), level: 'area' as const };
    const { features } = boundaryFile(
      data({
        boundaries: [area],
        names: [named('Gcaleka', 'g', 0, null)],
      }),
      []
    );

    expect(features.map(({ properties }) => properties.kind)).toEqual([
      'area',
      'area-label',
      'area-border',
    ]);
    expect(features[1]).toEqual({
      geometry: { coordinates: [1, 1], type: 'Point' },
      properties: {
        kind: 'area-label',
        name: 'Gcaleka',
        polity: 'g',
        validFrom: 0,
        validTo: null,
      },
      type: 'Feature',
    });
  });

  // BND-10
  it('draws the lines of two overlapping areas, and draws none on the coast', () => {
    const first = { ...version('g', 0, null), level: 'area' as const };
    const second = {
      ...version('n', 0, null, [polygon(1, 1, 2)]),
      level: 'area' as const,
    };
    const input = data({ boundaries: [first, second] });
    const kinds = (coast: number[][][]) =>
      boundaryFile(input, coast).features.filter(
        ({ properties }) => properties.kind === 'area-border'
      );

    expect(kinds([])).toHaveLength(2);
    expect(kinds(polygon(0, 0, 2))).toHaveLength(1);
  });

  // BND-10: two areas can share one coast, so a shared edge is not a land border.
  it('draws no line on the coast that two areas share', () => {
    const area = (polity: string) => ({
      ...version(polity, 0, null),
      level: 'area' as const,
    });
    // About 0.5 km below the south edge of both areas, with no point of theirs.
    const coast = [
      [
        [-1, -0.005],
        [3, -0.005],
      ],
    ];
    const lines = boundaryFile(
      data({ boundaries: [area('g'), area('n')] }),
      coast
    ).features.filter(
      ({ properties }) => properties.kind === 'area-border'
    ) as unknown as { geometry: { coordinates: number[][] } }[];
    const onSouthEdge = lines.flatMap(({ geometry: { coordinates } }) =>
      coordinates
        .slice(1)
        .filter((point, at) => point[1] === 0 && coordinates[at][1] === 0)
    );

    expect(lines).not.toHaveLength(0);
    expect(onSouthEdge).toEqual([]);
  });

  // MAP-05
  it('gives a district its own shape, label point and lines, and no colony feature', () => {
    const { features } = boundaryFile(
      data({
        boundaries: [district('d', 0, null)],
        names: [named('Soutpansberg', 'd', 0, null)],
      }),
      []
    );

    expect(features.map(({ properties }) => properties.kind)).toEqual([
      'district',
      'district-label',
      'district-border',
    ]);
    expect(features[1]).toEqual({
      geometry: { coordinates: [1, 1], type: 'Point' },
      properties: {
        kind: 'district-label',
        name: 'Soutpansberg',
        polity: 'd',
        validFrom: 0,
        validTo: null,
      },
      type: 'Feature',
    });
    expect(features[2].properties).toMatchObject({ shared: false });
  });

  // MAP-05
  it('gives a district with two names one after the other two label points', () => {
    const { features } = polityCollection(
      data({
        boundaries: [district('d', 0, null)],
        names: [named('Old', 'd', 0, 5), named('New', 'd', 5, null)],
      })
    );

    expect(
      features
        .filter(({ properties }) => properties.kind === 'district-label')
        .map(({ properties }) => [
          properties.name,
          properties.validFrom,
          properties.validTo,
        ])
    ).toEqual([
      ['Old', 0, 5],
      ['New', 5, null],
    ]);
  });

  // BND-05
  it('gives the lines of a district the confidence of its version', () => {
    const confidence = (value: 'high' | 'low') =>
      boundaryFile(
        data({
          boundaries: [{ ...district('d', 0, null), confidence: value }],
        }),
        []
      )
        .features.filter(
          ({ properties }) => properties.kind === 'district-border'
        )
        .map(({ properties }) => properties.confidence);

    expect(confidence('low')).toEqual(['low']);
    expect(confidence('high')).toEqual(['high']);
  });

  // MAP-05
  it('marks a district line on the border of its colony `shared`', () => {
    const lines = boundaryFile(
      data({ boundaries: [version('c', 0, null), district('d', 0, null)] }),
      []
    ).features.filter(
      ({ properties }) => properties.kind === 'district-border'
    );

    expect(lines.map(({ properties }) => properties.shared)).toEqual([true]);
  });

  // BND-05
  it('draws the border lines of Polity versions only, not of a district', () => {
    const district = {
      ...version('a', 0, null, [polygon(0, 0, 1)]),
      level: 'district' as const,
    };
    const input = data({ boundaries: [version('a', 0, null), district] });
    const lines = boundaryFile(input, []).features.filter(
      ({ properties }) => properties.kind === 'border'
    );

    expect(lines).toEqual(borderLines([version('a', 0, null)], []));
  });
});

// MAP-07
describe('lookupOf', () => {
  const source = data({
    boundaries: [version('a', 0, 10), version('a', 10, null)],
    names: [named('Old', 'a', 0, 10), named('New', 'a', 10, null)],
  });
  const here = { latitude: 1, longitude: 1 };
  // The file holds border lines too, and `MapView` gives it to `onData` as GeoJSON, so the cast matches `useChain`.
  const lookupFrom = (input: BoundaryData) =>
    lookupOf(boundaryFile(input, []) as Parameters<typeof lookupOf>[0]);

  it('gives politiesAt the same rows as the data that made the file', () => {
    const lookup = lookupFrom(source);

    for (const day of [5, 10, 50]) {
      expect(politiesAt(here, asDay(day), lookup)).toEqual(
        politiesAt(here, asDay(day), source)
      );
    }
    expect(politiesAt(here, asDay(5), lookup)).toEqual([
      { name: 'Old', polity: 'a' },
    ]);
  });

  it('reads boundary features as boundaries and the names member as names', () => {
    const lookup = lookupFrom(source);

    expect(lookup.boundaries).toHaveLength(2);
    expect(lookup.boundaries[0]).toEqual({
      contested: false,
      geometry: expect.objectContaining({ type: 'MultiPolygon' }),
      polity: 'a',
      validFrom: 0,
      validTo: 10,
    });
    expect(lookup.names).toEqual([
      { name: 'Old', polity: 'a', validFrom: 0, validTo: 10 },
      { name: 'New', polity: 'a', validFrom: 10, validTo: null },
    ]);
    expect(lookup.parents).toEqual([]);
    expect(lookup.types).toEqual([]);
  });

  // BND-04
  it('keeps the contested flag of a version', () => {
    const lookup = lookupFrom(
      data({
        boundaries: [{ ...version('a', 0, null), contested: true }],
        names: [named('A', 'a', 0, null)],
      })
    );

    expect(lookup.boundaries[0].contested).toBe(true);
    expect(politiesAt(here, asDay(5), lookup)).toEqual([
      { contested: true, name: 'A', polity: 'a' },
    ]);
  });

  // BND-10 (#1662 plan D7)
  it('keeps an area, so a click and a Pin still find it', () => {
    const area = { ...version('g', 0, null), level: 'area' as const };
    const lookup = lookupFrom(
      data({
        boundaries: [area],
        names: [named('Gcaleka', 'g', 0, null)],
        types: [
          { polity: 'g', type: 'area', validFrom: asDay(0), validTo: null },
        ],
      })
    );

    expect(chainOn(here, asDay(5), lookup)).toEqual([
      { name: 'Gcaleka', type: 'Approximate area' },
    ]);
  });

  // BND-03
  it('keeps a district, so politiesAt finds the district and its colony', () => {
    const lookup = lookupFrom(
      data({
        boundaries: [version('c', 0, null), district('d', 0, null)],
        names: [named('Colony', 'c', 0, null), named('District', 'd', 0, null)],
      })
    );

    expect(politiesAt(here, asDay(5), lookup)).toEqual([
      { name: 'Colony', polity: 'c' },
      { name: 'District', polity: 'd' },
    ]);
  });

  // MAP-07, BND-03
  it('gives chainOn the rows of the data on the file of loadAppData()', () => {
    const app = loadAppData();
    const lookup = lookupFrom(app);
    const day = toDay('1950-06-01');

    expect(chainOn(BLOEMFONTEIN, day, lookup)).toEqual([
      { name: 'Bloemfontein', type: 'District' },
      { name: 'Orange Free State', type: 'Province' },
      { name: 'Union of South Africa', type: 'Country' },
    ]);
    expect(chainOn(BLOEMFONTEIN, day, lookup)).toEqual(
      chainOn(BLOEMFONTEIN, day, app)
    );
  }, 20_000);
});
