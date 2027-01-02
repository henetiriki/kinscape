import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

import type { Day } from '@ks/lib/domain/boundaries/types.ts';
import type { Validity } from '@ks/lib/domain/validity/types.ts';

import { CITED_SOURCES } from '@ks/__tests__/cited-sources.mts';
import { dynamic, GET } from '@ks/app/map/polities.geojson/route';
import {
  BECHUANALAND,
  NATAL,
  TRANSVAAL,
  TREK,
  ZULULAND,
} from '@ks/lib/domain/boundaries/__tests__/points';
import { fromDay, toDay } from '@ks/lib/domain/boundaries/model.mts';
import { kind } from '@ks/lib/domain/boundaries/schemas.mts';
import { coastOwners, edgesOn } from '@ks/lib/domain/map/borders/borders.mts';
import {
  coastIndex,
  edgeKey,
  isCoast,
  pointKey,
} from '@ks/lib/domain/map/borders/coast.mts';
import { boundaryFile } from '@ks/lib/domain/map/features.mts';
import { isCurrentOn } from '@ks/lib/domain/validity/validity.mts';
import { appCoast, appData, loadAppData } from '@ks/server/boundaries/app-data';

type Feature = {
  properties: {
    endKind?: null | string;
    kind: string;
    name: string;
    polity: string;
    startKind?: string;
  } & Validity;
};

// "holds the features of boundaryFile" builds the body of all Boundary versions, which takes seconds on a busy runner.
vi.setConfig({ testTimeout: 30_000 });

const NOT_DRAWN_IN_2020 = [
  'obiqua',
  'south-africa',
  'cape-colony',
  'cape-district',
  'bloemfontein-district',
  'durban-district',
  'harrismith-district',
  'lydenburg-district',
  'pietermaritzburg-district',
  'potchefstroom-district',
  'rustenburg-district',
  'smithfield-district',
  'weenen-district',
  'winburg-district',
  'zoutpansberg-district',
  'cape-of-good-hope',
  'natal',
  'orange-free-state',
  'queen-adelaide-province',
  'transvaal',
  'orange-river-colony',
  'transvaal-colony',
  'attaqua',
  'chainouqua',
  'cochoqua',
  'colony-of-natal',
  'gcaleka',
  'gonaqua',
  'gorachouqua',
  'goringhaikona',
  'goringhaiqua',
  'gouriqua',
  'graaff-reinet-district',
  'great-namaqua',
  'gqunukhwebe',
  'grigriqua',
  'griqua',
  'hessequa',
  'hurutshe',
  'inqua',
  'kekana-ndebele',
  'koranna',
  'kwena',
  'langa-ndebele',
  'little-namaqua',
  'lydenburg',
  'basotho',
  'bhaca',
  'bomvana',
  'british-kaffraria',
  'hlubi',
  'mfengu',
  'mpondo',
  'mpondomise',
  'natalia',
  'ndebele',
  'ndlambe',
  'ngqika',
  'ngwaketse',
  'orange-free-state-republic',
  'orange-river-sovereignty',
  'outeniqua',
  'pedi',
  'potchefstroom',
  'rolong',
  'south-african-republic',
  'stellenbosch-district',
  'swazi',
  'swellendam-district',
  'taung',
  'thembu',
  'tlhaping',
  'tlokwa',
  'tsonga',
  'utrecht',
  'venda',
  'winburg',
  'winburg-potchefstroom',
  'xesibe',
  'zoutpansberg',
  'zulu',
  'bhele',
  'kunene',
  'magama',
  'mbo',
  'ngwane',
  'tembe',
  'xolo',
  'zizi',
  'british-bechuanaland',
  'british-transvaal',
  'goshen',
  'griqualand-east',
  'griqualand-west',
  'hananwa',
  'hlangweni',
  'kgatla',
  'lobedu',
  'ndzundza-ndebele',
  'ngwato',
  'nieuwe-republiek',
  'phuthi',
  'pondoland',
  'stellaland',
  'tlharo',
  'tonga',
  'tongaland',
  'transkeian-territories',
  'walvis-bay',
  'zululand',
];

/** One build for all tests: it takes seconds. A `Response` keeps its status and headers after a body read. */
const RESPONSE = GET();

/** One parse for all tests: the body is large, and some tests read it for each first day. */
const BODY = RESPONSE.json() as Promise<{
  features: Feature[];
  names: unknown;
  parents: unknown;
  sources: { id: string }[];
  types: unknown;
}>;

const featuresOn = async (kind: string, isoDate: string) => {
  const { features } = await BODY;

  return features.filter(
    ({ properties }) =>
      properties.kind === kind && isCurrentOn(properties, toDay(isoDate))
  );
};

const namesOn = async (isoDate: string) =>
  (await featuresOn('label', isoDate)).map(f => f.properties.name).toSorted();

/** The names of the labels of some Polities on a day. */
const namesOf = async (isoDate: string, polities: string[]) =>
  (await featuresOn('label', isoDate))
    .filter(({ properties }) => polities.includes(properties.polity))
    .map(({ properties }) => properties.name)
    .toSorted();

/** The Polities that the Cape and British Kaffraria give. */
const CAPE = ['british-kaffraria', 'cape-colony'];

// NFR-03
it('is built once, with no session', () => {
  expect(dynamic).toBe('force-static');
  expect(RESPONSE.status).toBe(200);
  expect(RESPONSE.headers.get('content-type')).toBe('application/geo+json');
});

// BND-06
it('holds the features of boundaryFile', async () => {
  const { features } = await BODY;

  expect(features).toEqual(
    JSON.parse(JSON.stringify(boundaryFile(appData(), appCoast()).features))
  );
});

// BND-01
it('gives the feature of each Boundary version its start kind and its end kind', async () => {
  const { features } = await BODY;
  const shapes = features.filter(({ properties }) =>
    ['area', 'boundary', 'district'].includes(properties.kind)
  );
  const bad = shapes.filter(
    ({ properties: { endKind, startKind } }) =>
      !kind.options.includes(startKind as never) ||
      endKind === undefined ||
      (endKind !== null && !kind.options.includes(endKind as never))
  );

  expect(shapes).toHaveLength(appData().boundaries.length);
  expect(bad).toEqual([]);
});

// MAP-05
it('holds the district features of the 265 district shapes, and `shared` on the district borders only', async () => {
  const { features } = await BODY;
  const kinds = features.map(({ properties }) => String(properties.kind));

  expect(kinds.filter(kind => kind === 'district')).toHaveLength(265);
  // Three more than the shapes: Bloemfontein has two names in its first shape, and the Cape District becomes The Cape on 1903-07-01 inside one shape of the Cape, and Port Natal becomes Durban on 1856-07-15 inside one shape of Durban.
  expect(kinds.filter(kind => kind === 'district-label')).toHaveLength(268);
  expect(kinds.filter(kind => kind === 'district-border')).toHaveLength(585);
  expect(
    features
      .filter(({ properties }) => 'shared' in properties)
      .map(({ properties }) => properties.kind)
  ).toEqual(Array<string>(585).fill('district-border'));
});

// MAP-06, MAP-07, BND-03
it('holds the names, parents and types of the data, and no label of the country', async () => {
  const body = await BODY;
  const data = JSON.parse(JSON.stringify(appData())) as ReturnType<
    typeof appData
  >;

  expect(body.names).toEqual(data.names);
  expect(body.parents).toEqual(data.parents);
  expect(body.types).toEqual(data.types);
  expect(data.names.some(({ polity }) => polity === 'south-africa')).toBe(true);
  expect(
    body.features.filter(
      ({ properties }) => properties.polity === 'south-africa'
    )
  ).toEqual([]);
});

type Line = {
  geometry: { coordinates: number[][] };
  properties: { confidence: string } & Validity;
};

const linesOn = async (isoDate: string, kind = 'border') =>
  ((await featuresOn(kind, isoDate)) as unknown as Line[]).map(
    ({ geometry, properties }) => ({
      confidence: properties.confidence,
      points: geometry.coordinates,
    })
  );

const edgesOfLines = (lines: { points: number[][] }[]) =>
  lines.flatMap(({ points }) =>
    points.slice(1).map((point, at) => edgeKey(points[at], point))
  );

/** The versions of one level on `day`: the map draws the colony borders and the area lines apart. */
const versionsOn = (day: Day, level = 'polity') =>
  appData().boundaries.filter(
    version => version.level === level && isCurrentOn(version, day)
  );

/** The keys of the edges of the versions of one level on `day` that are not coast, in order. */
const landKeysOn = (
  index: ReturnType<typeof coastIndex>,
  day: Day,
  level: 'area' | 'polity' = 'polity'
) =>
  [...edgesOn(versionsOn(day, level)).entries()]
    .filter(([, { a, b, owners }]) => {
      const kind = level === 'area' ? 'area-border' : 'border';

      return !isCoast(index, a, b, coastOwners(kind, owners.size));
    })
    .map(([key]) => key)
    .sort();

const FIRST_DAYS = [
  ...new Set(appData().boundaries.map(({ validFrom }) => validFrom)),
].sort((p, q) => p - q);

// BND-05
it('draws each edge between two Polities in one line only on 1910-07-01', async () => {
  const edges = edgesOfLines(await linesOn('1910-07-01'));

  expect(edges.length).toBeGreaterThan(0);
  expect(new Set(edges).size).toBe(edges.length);
});

// BND-05
it('draws no coast and each other edge once, on each first day of a version', async () => {
  const index = coastIndex(appCoast());

  for (const day of FIRST_DAYS) {
    const lines = await linesOn(fromDay(day));

    expect(edgesOfLines(lines).sort(), fromDay(day)).toEqual(
      landKeysOn(index, day)
    );
    expect(
      lines.flatMap(({ points }) =>
        points
          .slice(1)
          .filter(
            (point, at) =>
              index.points.has(pointKey(point)) &&
              index.points.has(pointKey(points[at]))
          )
      ),
      fromDay(day)
    ).toEqual([]);
  }
});

// BND-10
it('draws each area edge once, and none on the coast, on each first day of a version', async () => {
  const index = coastIndex(appCoast());
  let drawn = 0;

  for (const day of FIRST_DAYS) {
    const lines = await linesOn(fromDay(day), 'area-border');
    const wanted = landKeysOn(index, day, 'area');

    drawn += wanted.length;
    expect(edgesOfLines(lines).sort(), fromDay(day)).toEqual(wanted);
  }

  expect(drawn).toBeGreaterThan(0);
});

// MAP-05 (#1798 D4)
it('draws each land edge of Graaff-Reinet on 1800-01-01 and none on its coast, `shared` where a colony has the edge', async () => {
  const day = toDay('1800-01-01');
  const index = coastIndex(appCoast());
  const lines = (await featuresOn(
    'district-border',
    '1800-01-01'
  )) as unknown as {
    geometry: { coordinates: number[][] };
    properties: { shared: boolean };
  }[];
  const drawn = (shared: boolean) =>
    new Set(
      edgesOfLines(
        lines
          .filter(({ properties }) => properties.shared === shared)
          .map(({ geometry }) => ({ points: geometry.coordinates }))
      )
    );
  const ownEdges = [...edgesOn(versionsOn(day, 'district')).entries()].filter(
    ([, { owners }]) =>
      [...owners].some(({ polity }) => polity === 'graaff-reinet-district')
  );
  const { coast = [], land = [] } = Object.groupBy(
    ownEdges,
    ([, { a, b, owners }]) =>
      isCoast(index, a, b, coastOwners('district-border', owners.size))
        ? 'coast'
        : 'land'
  );
  const colony = new Set(landKeysOn(index, day));
  const landKeys = land.map(([key]) => key);

  expect(coast.length).toBeGreaterThan(0);
  expect(landKeys.length).toBeGreaterThan(0);
  for (const [key] of coast) {
    expect(drawn(true).has(key) || drawn(false).has(key)).toBe(false);
  }
  expect(landKeys.filter(key => drawn(true).has(key))).toEqual(
    landKeys.filter(key => colony.has(key))
  );
  expect(landKeys.filter(key => drawn(false).has(key))).toEqual(
    landKeys.filter(key => !colony.has(key))
  );
  expect(landKeys.some(key => colony.has(key))).toBe(true);
});

// BND-05
it('ends two lines at one point only where three border edges meet', async () => {
  for (const day of FIRST_DAYS) {
    const lines = (await linesOn(fromDay(day))).filter(
      ({ points }) => pointKey(points[0]) !== pointKey(points.at(-1) ?? [])
    );
    const ends = new Map<string, number>();
    const edgesAt = new Map<string, number>();

    for (const { points } of lines) {
      for (const point of [points[0], points.at(-1) ?? []]) {
        ends.set(pointKey(point), (ends.get(pointKey(point)) ?? 0) + 1);
      }
    }
    for (const { points } of await linesOn(fromDay(day))) {
      points.slice(1).forEach((point, at) => {
        for (const end of [point, points[at]]) {
          edgesAt.set(pointKey(end), (edgesAt.get(pointKey(end)) ?? 0) + 1);
        }
      });
    }

    expect(
      [...ends]
        .filter(([key, count]) => count >= 2 && (edgesAt.get(key) ?? 0) < 3)
        .map(([key]) => key),
      fromDay(day)
    ).toEqual([]);
  }
});

/** The keys of the coast edges and of the land edges of `versions`. */
const coastAndLand = (versions: Parameters<typeof edgesOn>[0]) => {
  const index = coastIndex(appCoast());
  const { coast = [], land = [] } = Object.groupBy(
    edgesOn(versions).entries(),
    ([, { a, b }]) => (isCoast(index, a, b, 1) ? 'coast' : 'land')
  );

  return { coast: coast.map(([key]) => key), land: land.map(([key]) => key) };
};

// BND-05
it('draws no line on the coast of Walvis Bay on 1910-07-01, and one on its land border', async () => {
  const day = toDay('1910-07-01');
  const enclave = versionsOn(day)
    .flatMap(version => version.geometry.coordinates)
    .filter(([ring]) =>
      ring.every(([x, y]) => x > 14 && x < 15.2 && y > -24 && y < -22)
    );

  const { coast, land } = coastAndLand([
    {
      ...versionsOn(day)[0],
      geometry: { coordinates: enclave, type: 'MultiPolygon' },
    },
  ]);
  const drawn = new Set(edgesOfLines(await linesOn('1910-07-01')));

  expect(coast.length).toBeGreaterThan(0);
  expect(land.length).toBeGreaterThan(0);
  expect(coast.filter(key => drawn.has(key))).toEqual([]);
  expect(land.every(key => drawn.has(key))).toBe(true);
});

/** The confidence of the line on each land edge of `versions` whose owner ids `keep` accepts. A land edge with no line gives `undefined`. */
const landConfidence = async (
  isoDate: string,
  keep: (owners: string[]) => boolean,
  versions = versionsOn(toDay(isoDate))
) => {
  const lines = await linesOn(isoDate);
  const land = new Set(coastAndLand(versions).land);

  return [...edgesOn(versions).entries()]
    .filter(
      ([key, { owners }]) =>
        land.has(key) && keep([...owners].map(({ polity }) => polity))
    )
    .map(
      ([key]) =>
        lines.find(line => edgesOfLines([line]).includes(key))?.confidence
    );
};

/** The confidence of the line on each land edge that exactly `owned` own. */
const confidenceBetween = (isoDate: string, ...owned: string[]) =>
  landConfidence(
    isoDate,
    owners => owners.toSorted().join() === owned.toSorted().join()
  );

/** Check that the border of `pair` on `isoDate` is solid, and that each land border whose owners `keep` accepts is dashed. */
const expectSolidAndDashed = async (
  isoDate: string,
  pair: [string, string],
  keep: (owners: string[]) => boolean
) => {
  const shared = await confidenceBetween(isoDate, ...pair);
  const own = await landConfidence(isoDate, keep);

  expect(distinct(shared)).toEqual(new Set(['high']));
  expect(distinct(own)).toEqual(new Set(['low']));
};

/** The confidence of each border found. Some borders must exist, and each has a line. */
const distinct = (found: (string | undefined)[]) => {
  expect(found.length).toBeGreaterThan(0);
  expect(found).not.toContain(undefined);

  return new Set(found);
};

/** The confidences on `isoDate` of the border of each of `groups`, which are the ids of its owners. */
const confidencesOf = (isoDate: string, ...groups: string[][]) =>
  Promise.all(
    groups.map(async owned => [
      ...distinct(await confidenceBetween(isoDate, ...owned)),
    ])
  );

/** Check the confidence of each land border that one of `polities` owns, but the ones that `except` owns too. */
const expectLandBorders = async (
  isoDate: string,
  confidence: string,
  polities: readonly string[],
  except?: string
) => {
  const land = await landConfidence(
    isoDate,
    owners =>
      owners.some(polity => polities.includes(polity)) &&
      !owners.some(polity => polity === except)
  );

  expect(distinct(land)).toEqual(new Set([confidence]));
};

// BND-05
it('draws the border of the Free State and Lesotho, and that of the Free State and the Northern Cape, solid on 2007-01-01', async () => {
  expect(
    await confidencesOf(
      '2007-01-01',
      ['free-state', 'lesotho'],
      ['free-state', 'northern-cape']
    )
  ).toEqual([['high'], ['high']]);
});

// BND-05
it('draws the border of Gauteng and North West dashed, and each other border between two Polities solid, on 2007-01-01', async () => {
  const other = (owners: string[]) =>
    owners.length > 1 &&
    !(owners.includes('gauteng') && owners.includes('north-west'));

  expect(await confidencesOf('2007-01-01', ['gauteng', 'north-west'])).toEqual([
    ['low'],
  ]);
  expect(distinct(await landConfidence('2007-01-01', other))).toEqual(
    new Set(['high'])
  );
});

// BND-05
it('draws each land border of Lesotho and eSwatini solid, and the border of the Cape and the Orange Free State dashed, on 1950-01-01', async () => {
  await expectLandBorders('1950-01-01', 'high', ['lesotho', 'eswatini']);
  expect(
    await confidencesOf('1950-01-01', [
      'cape-of-good-hope',
      'orange-free-state',
    ])
  ).toEqual([['low']]);
});

// BND-05
it.each([
  ['1871-11-02', 'low'],
  ['1871-11-03', 'high'],
  ['1890-01-01', 'high'],
])(
  'draws the border that Basutoland shares with the Free State on %s with %s confidence',
  async (date, confidence) => {
    const shared = await confidenceBetween(
      date,
      'lesotho',
      'orange-free-state-republic'
    );

    expect(distinct(shared)).toEqual(new Set([confidence]));
  }
);

// BND-05
it.each(['1871-11-03', '1884-03-18', '1890-01-01'])(
  'draws each land border of Basutoland solid on %s',
  async date => {
    await expectLandBorders(date, 'high', ['lesotho']);
  }
);

// BND-05
it.each(['1872-01-01', '1877-01-01', '1880-01-01'])(
  'draws each land border of Griqualand West dashed on %s',
  async date => {
    await expectLandBorders(date, 'low', ['griqualand-west']);
  }
);

// BND-05
it.each(['1884-01-01', '1884-09-01', '1886-01-01', '1892-01-01'])(
  'draws each land border of Stellaland, Goshen and British Bechuanaland dashed on %s',
  async date => {
    await expectLandBorders(date, 'low', BECHUANALAND);
  }
);

// BND-05
it.each([
  '1872-01-01',
  '1879-01-01',
  '1882-01-01',
  '1886-01-01',
  '1889-01-01',
  '1896-01-01',
])(
  'draws each land border of the Transvaal, the Nieuwe Republiek and Swaziland dashed, but the one with Natal, on %s',
  async date => {
    await expectLandBorders(date, 'low', TRANSVAAL, 'colony-of-natal');
  }
);

// BND-05
it.each([
  ['1872-01-01', 'south-african-republic'],
  ['1879-01-01', 'british-transvaal'],
  ['1882-01-01', 'south-african-republic'],
  ['1896-01-01', 'south-african-republic'],
  ['1880-01-01', 'cape-colony'],
  ['1886-01-01', 'cape-colony'],
  ['1890-01-01', 'cape-colony'],
  ['1896-01-01', 'cape-colony'],
])(
  'draws the border that Natal shares with the Polity on %s solid (%s)',
  async (date, polity) => {
    const shared = await confidenceBetween(date, 'colony-of-natal', polity);

    expect(distinct(shared)).toEqual(new Set(['high']));
  }
);

// BND-05
it.each([
  ['1872-01-01', 'cape-colony', 'colony-of-natal'],
  ['1880-01-01', 'cape-colony', 'colony-of-natal'],
  ['1886-01-01', 'cape-colony', 'colony-of-natal'],
  ['1890-01-01', 'cape-colony', 'colony-of-natal'],
  ['1896-01-01', 'cape-colony', 'colony-of-natal'],
  ['1898-01-01', 'colony-of-natal', ''],
])(
  'draws the border of Basutoland solid on %s, and each other land border of %s dashed but the one with %s',
  async (date, polity, except) => {
    await expectSolidAndDashed(
      date,
      [polity, 'lesotho'],
      owners =>
        owners.includes(polity) &&
        !owners.includes('lesotho') &&
        !owners.includes(except)
    );
  }
);

// BND-05
it('draws the land border of Walvis Bay solid, and no line on its coast, on 1880-01-01', async () => {
  const day = toDay('1880-01-01');
  const { coast, land } = coastAndLand(
    versionsOn(day).filter(({ polity }) => polity === 'walvis-bay')
  );
  const drawn = new Set(edgesOfLines(await linesOn('1880-01-01')));
  const walvis = await landConfidence('1880-01-01', owners =>
    owners.includes('walvis-bay')
  );

  expect(coast.length).toBeGreaterThan(0);
  expect(coast.filter(key => drawn.has(key))).toEqual([]);
  expect(land.length).toBeGreaterThan(0);
  expect(land.every(key => drawn.has(key))).toBe(true);
  expect(distinct(walvis)).toEqual(new Set(['high']));
});

// BND-05
it('draws the border that Griqualand East shares with Basutoland solid on 1877-01-01, and each other land border of Griqualand East and the Transkeian Territories dashed, but the one with Natal', async () => {
  const shared = await confidenceBetween(
    '1877-01-01',
    'griqualand-east',
    'lesotho'
  );
  const own = await landConfidence(
    '1877-01-01',
    owners =>
      (owners.includes('griqualand-east') ||
        owners.includes('transkeian-territories')) &&
      !owners.includes('lesotho') &&
      !owners.includes('colony-of-natal')
  );
  const natal = await confidenceBetween(
    '1877-01-01',
    'colony-of-natal',
    'griqualand-east'
  );

  expect(distinct(shared)).toEqual(new Set(['high']));
  expect(distinct(own)).toEqual(new Set(['low']));
  expect(distinct(natal)).toEqual(new Set(['high']));
});

// BND-05
it('draws each land border of Pondoland dashed, but the one with Natal, on 1894-06-01', async () => {
  const pondoland = await landConfidence(
    '1894-06-01',
    owners =>
      owners.includes('pondoland') && !owners.includes('colony-of-natal')
  );
  const natal = await confidenceBetween(
    '1894-06-01',
    'colony-of-natal',
    'pondoland'
  );

  expect(distinct(natal)).toEqual(new Set(['high']));
  expect(distinct(pondoland)).toEqual(new Set(['low']));
});

// BND-05
it('draws the land border of the Cape dashed, and no line on its coast, on 1750-01-01', async () => {
  const lines = await linesOn('1750-01-01');
  const drawn = new Set(edgesOfLines(lines));
  const { coast, land } = coastAndLand(versionsOn(toDay('1750-01-01')));

  expect(land.length).toBeGreaterThan(0);
  expect(land.filter(key => !drawn.has(key))).toEqual([]);
  expect(coast.length).toBeGreaterThan(0);
  expect(coast.filter(key => drawn.has(key))).toEqual([]);
  expect(new Set(lines.map(({ confidence }) => confidence))).toEqual(
    new Set(['low'])
  );
});

// BND-05
it.each([
  ['1797-01-01', 'low'],
  ['1800-01-01', 'high'],
  ['1810-01-01', 'high'],
  ['1830-01-01', 'low'],
])(
  'draws the land border of the Cape on %s with %s confidence',
  async (date, confidence) => {
    const lines = await linesOn(date);

    expect(lines.length).toBeGreaterThan(0);
    expect(new Set(lines.map(line => line.confidence))).toEqual(
      new Set([confidence])
    );
  }
);

// The border that the two share, then the other land borders of each.
const KAFFRARIA_AND_CAPE = [
  ['british-kaffraria', 'cape-colony'],
  ['british-kaffraria'],
  ['cape-colony'],
];

// BND-05
it.each([
  ['1848-01-01', 'high'],
  ['1850-01-01', 'high'],
])(
  'draws each land border of the Cape and British Kaffraria on %s with %s confidence, and each has a line',
  async (date, confidence) => {
    expect(await confidencesOf(date, ...KAFFRARIA_AND_CAPE)).toEqual([
      [confidence],
      [confidence],
      [confidence],
    ]);
  }
);

// BND-05
it('draws the border of British Kaffraria solid, and each other land border of the Cape dashed, on 1861-01-01', async () => {
  expect(await confidencesOf('1861-01-01', ...KAFFRARIA_AND_CAPE)).toEqual([
    ['high'],
    ['high'],
    ['low'],
  ]);
});

// BND-05
it('draws each land border of the Cape dashed on 1851-01-01, but the border that British Kaffraria owns too', async () => {
  const cape = await landConfidence(
    '1851-01-01',
    owners =>
      owners.includes('cape-colony') && !owners.includes('british-kaffraria')
  );

  expect(distinct(cape)).toEqual(new Set(['low']));
});

it('draws each border solid on 2010-01-01', async () => {
  const lines = await linesOn('2010-01-01');

  expect(lines.length).toBeGreaterThan(0);
  expect(new Set(lines.map(({ confidence }) => confidence))).toEqual(
    new Set(['high'])
  );
});

// NFR-08
it('lists the 56 cited sources, each equal to its row in data/sources.json', async () => {
  const { sources } = await BODY;
  const raw = (
    JSON.parse(readFileSync('data/sources.json', 'utf8')) as {
      sources: { id: string }[];
    }
  ).sources;

  expect(sources.map(row => row.id).toSorted()).toEqual(CITED_SOURCES);
  for (const row of sources) {
    expect(row).toEqual(raw.find(({ id }) => id === row.id));
  }
});

// MAP-01, MAP-05, BND-01
it('serves the 11 Polities and their names, and no other country', async () => {
  const ids = loadAppData()
    .polities.map(row => row.id)
    .filter(id => !NOT_DRAWN_IN_2020.includes(id));

  expect(
    (await featuresOn('boundary', '2020-01-01'))
      .map(f => f.properties.polity)
      .toSorted()
  ).toEqual(ids.toSorted());
  expect(await namesOn('2020-01-01')).toEqual([
    'Eastern Cape',
    'Free State',
    'Gauteng',
    'KwaZulu-Natal',
    'Lesotho',
    'Limpopo',
    'Mpumalanga',
    'North West',
    'Northern Cape',
    'Western Cape',
    'eSwatini',
  ]);
});

// MAP-06
it('serves the 1994 names, with Swaziland, on 1995-06-01', async () => {
  expect(await namesOn('1995-06-01')).toEqual([
    'Eastern Cape',
    'Eastern Transvaal',
    'KwaZulu/Natal',
    'Lesotho',
    'North-West',
    'Northern Cape',
    'Northern Transvaal',
    'Orange Free State',
    'Pretoria-Witwatersrand-Vereeniging',
    'Swaziland',
    'Western Cape',
  ]);
  expect(await featuresOn('boundary', '1995-06-01')).toHaveLength(11);
});

// MAP-06
it('calls it Swaziland in 2015 and eSwatini in 2020', async () => {
  expect(await namesOn('2015-01-01')).toContain('Swaziland');
  expect(await namesOn('2015-01-01')).not.toContain('eSwatini');
  expect(await namesOn('2020-01-01')).toContain('eSwatini');
});

// BND-01, BND-02
it('draws no Polity before 1652-04-06, and the VOC Cape from that day', async () => {
  expect(await featuresOn('boundary', '1652-04-05')).toHaveLength(0);
  expect(await featuresOn('boundary', '1652-04-06')).toHaveLength(1);
  expect(await namesOn('1652-04-06')).toEqual(['VOC Cape']);
  expect(await namesOn('1795-09-15')).toEqual(['VOC Cape']);
  expect(await namesOn('1795-09-16')).toEqual(['British-occupied Cape']);
});

// BND-01, BND-02
it('draws the Cape until 1910-05-30, with Queen Adelaide Province in 1836 and British Kaffraria in 1850', async () => {
  expect(await namesOn('1836-01-01')).toEqual([
    'Cape Colony (British)',
    'Queen Adelaide Province',
  ]);
  expect(await featuresOn('boundary', '1836-01-01')).toHaveLength(2);
  expect(await namesOf('1847-12-16', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1847-12-17', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1850-01-01', CAPE)).toEqual([
    'British Kaffraria',
    'Cape Colony (British)',
  ]);
  expect(await namesOf('1866-04-17', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1871-10-26', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1871-10-27', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1899-10-11', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1910-05-30', CAPE)).toEqual(['Cape Colony (British)']);
  expect(await namesOf('1910-05-31', CAPE)).toEqual([]);
  expect(
    (await featuresOn('boundary', '1910-05-31')).filter(({ properties }) =>
      CAPE.includes(properties.polity)
    )
  ).toHaveLength(0);
});

// BND-05
it.each([
  ['1843-06-01', 'low'],
  ['1845-01-01', 'low'],
  ['1846-01-01', 'high'],
  ['1866-01-01', 'high'],
])(
  'draws the land border of Natal on %s with %s confidence',
  async (date, confidence) => {
    const natal = await landConfidence(
      date,
      () => true,
      versionsOn(toDay(date)).filter(({ polity }) => NATAL.includes(polity))
    );

    expect(distinct(natal)).toEqual(new Set([confidence]));
  }
);

// BND-05
it('draws each land border of Winburg and Potchefstroom dashed on 1840-01-01', async () => {
  const trek = await landConfidence('1840-01-01', owners =>
    owners.some(id => TREK.includes(id))
  );

  expect(distinct(trek)).toEqual(new Set(['low']));
});

// BND-05
it('draws the border that Winburg-Potchefstroom shares with Natal solid on 1847-01-01, and each other land border dashed', async () => {
  expect(
    await confidencesOf(
      '1847-01-01',
      ['colony-of-natal', 'winburg-potchefstroom'],
      ['winburg-potchefstroom']
    )
  ).toEqual([['high'], ['low']]);
});

// BND-05, MAP-01
it.each([
  ['orange-free-state-republic', '1862-01-01'],
  ['lesotho', '1870-07-01'],
  ['utrecht', '1855-01-01'],
  ['lydenburg', '1859-01-01'],
  ['south-african-republic', '1865-01-01'],
  ['south-african-republic', '1870-03-01'],
])(
  'draws the border that Natal shares with the Polity %s solid on %s, and each other land border dashed',
  async (polity, date) => {
    await expectSolidAndDashed(
      date,
      ['colony-of-natal', polity],
      owners => owners.includes(polity) && !owners.includes('colony-of-natal')
    );
  }
);

/** The keys of the edges that exactly `owned` own, on `isoDate`. */
const sharedEdges = (isoDate: string, ...owned: string[]) =>
  [...edgesOn(versionsOn(toDay(isoDate))).entries()]
    .filter(
      ([, { owners }]) =>
        [...owners]
          .map(({ polity }) => polity)
          .toSorted()
          .join() === owned.toSorted().join()
    )
    .map(([key]) => key);

// BND-05
it('moves the border that Natal shares with the Free State on drakensberg-north to the South African Republic on 1860-04-04, and draws it solid', async () => {
  const before = sharedEdges(
    '1860-04-03',
    'colony-of-natal',
    'orange-free-state-republic'
  );
  const after = new Set(
    sharedEdges('1860-04-05', 'colony-of-natal', 'south-african-republic')
  );
  const moved = before.filter(key => after.has(key));

  expect(moved.length).toBeGreaterThan(0);

  const lines = await linesOn('1860-04-05');
  const confidence = moved.map(
    key => lines.find(line => edgesOfLines([line]).includes(key))?.confidence
  );

  expect(new Set(confidence)).toEqual(new Set(['high']));
});

// BND-01, BND-02
it('draws Natalia from 1839-03-01, and Natal until 1910-05-30', async () => {
  expect(await namesOf('1839-02-28', NATAL)).toEqual([]);
  expect(await namesOf('1841-01-01', NATAL)).toEqual(['Republic of Natalia']);
  expect(await namesOf('1871-10-26', NATAL)).toEqual(['Colony of Natal']);
  expect(await namesOf('1871-10-27', NATAL)).toEqual(['Colony of Natal']);
  expect(await namesOf('1899-10-11', NATAL)).toEqual(['Colony of Natal']);
  expect(await namesOf('1910-05-30', NATAL)).toEqual(['Colony of Natal']);
  expect(await namesOf('1910-05-31', NATAL)).toEqual([]);
});

// BND-05
it.each(['1872-01-01', '1888-01-01', '1896-01-01'])(
  'draws each land border of Natal solid on %s',
  async date => {
    await expectLandBorders(date, 'high', ['colony-of-natal']);
  }
);

// BND-05
it.each(['1888-01-01', '1896-01-01'])(
  'draws each land border of Zululand and Tongaland dashed, but the one with Natal, on %s',
  async date => {
    await expectLandBorders(date, 'low', ZULULAND, 'colony-of-natal');
  }
);

// MAP-06, BND-02
it('draws the four colonies on the day before 1910-05-31, and the four provinces from that day', async () => {
  expect(await featuresOn('boundary', '1910-05-30')).toHaveLength(6);
  expect(await namesOn('1910-05-30')).toEqual([
    'Basutoland',
    'Cape Colony (British)',
    'Colony of Natal',
    'Orange River Colony',
    'Swaziland',
    'Transvaal Colony',
  ]);
  expect(await featuresOn('boundary', '1910-05-31')).toHaveLength(6);
  expect(await namesOn('1910-05-31')).toEqual([
    'Basutoland',
    'Cape of Good Hope/Cape Province',
    'Natal',
    'Orange Free State',
    'Swaziland',
    'Transvaal',
  ]);
});

// MAP-06, BND-02
it('draws the four Union provinces with Basutoland and Swaziland in 1950', async () => {
  expect(await namesOn('1950-01-01')).toEqual([
    'Basutoland',
    'Cape of Good Hope/Cape Province',
    'Natal',
    'Orange Free State',
    'Swaziland',
    'Transvaal',
  ]);
  expect(await featuresOn('boundary', '1950-01-01')).toHaveLength(6);
});

// MAP-06
it('calls it Basutoland until 1966-10-03 and Lesotho from 1966-10-04', async () => {
  expect(await namesOn('1966-10-03')).toContain('Basutoland');
  expect(await namesOn('1966-10-03')).not.toContain('Lesotho');
  expect(await namesOn('1966-10-04')).toContain('Lesotho');
  expect(await namesOn('1970-01-01')).toContain('Lesotho');
  expect(await namesOn('1970-01-01')).not.toContain('Basutoland');
});

// MAP-06, BND-02
it('gives way to the 1994 provinces on 1994-04-27 with no gap or overlap', async () => {
  expect(await featuresOn('boundary', '1994-04-26')).toHaveLength(6);
  expect(await namesOn('1994-04-26')).toEqual([
    'Cape of Good Hope/Cape Province',
    'Lesotho',
    'Natal',
    'Orange Free State',
    'Swaziland',
    'Transvaal',
  ]);
  expect(await namesOn('1994-04-27')).toEqual(
    expect.arrayContaining(['Western Cape', 'Eastern Cape', 'Northern Cape'])
  );
  expect(await namesOn('1994-04-27')).not.toContain(
    'Cape of Good Hope/Cape Province'
  );
  expect(await featuresOn('boundary', '1994-04-27')).toHaveLength(11);
  expect(await featuresOn('label', '1994-04-27')).toHaveLength(11);
});

// MAP-06, BND-02
it('changes a label on a rename and keeps one shape either side', async () => {
  const { boundaries } = loadAppData();
  const shapeOn = (isoDate: string) =>
    boundaries.filter(
      version =>
        version.polity === 'mpumalanga' && isCurrentOn(version, toDay(isoDate))
    );
  const labelOn = async (isoDate: string) =>
    (await featuresOn('label', isoDate))
      .filter(f => f.properties.polity === 'mpumalanga')
      .map(f => f.properties.name);

  expect(await labelOn('1995-09-19')).toEqual(['Eastern Transvaal']);
  expect(await labelOn('1995-09-20')).toEqual(['Mpumalanga']);
  expect(shapeOn('1995-09-19')).toHaveLength(1);
  expect(shapeOn('1995-09-19')).toEqual(shapeOn('1995-09-20'));
});

// MAP-06
it('switches shapes on 2006-03-01 and 2009-04-03 with one label each day', async () => {
  const labels = async (isoDate: string) =>
    (await featuresOn('label', isoDate)).filter(
      f => f.properties.polity === 'gauteng'
    );
  const boundaries = async (isoDate: string) =>
    (await featuresOn('boundary', isoDate)).filter(
      f => f.properties.polity === 'gauteng'
    );

  for (const date of ['2006-02-28', '2006-03-01', '2009-04-02', '2009-04-03']) {
    expect(await labels(date)).toHaveLength(1);
    expect(await boundaries(date)).toHaveLength(1);
  }
});

const hatchedOn = async (isoDate: string) =>
  (await featuresOn('hatch', isoDate)).map(f => f.properties.polity).toSorted();

// BND-04
it('hatches the Transvaal and the Orange Free State once each on 1901-06-01', async () => {
  expect(await hatchedOn('1901-06-01')).toEqual([
    'orange-free-state-republic',
    'south-african-republic',
  ]);
});

// BND-04
it('hatches only the Orange Free State on 1900-06-01', async () => {
  expect(await hatchedOn('1900-06-01')).toEqual(['orange-free-state-republic']);
});

// BND-04, MAP-04
it.each(['1900-05-23', '1902-05-31', '1902-06-01'])(
  'draws no hatch on %s',
  async date => {
    expect(await hatchedOn(date)).toEqual([]);
  }
);

// MAP-04
it('gives each contested area one label with both names on 1901-06-01', async () => {
  const labels = (await featuresOn('label', '1901-06-01')) as unknown as {
    properties: { name: string; other?: string; polity: string };
  }[];

  expect(
    labels
      .filter(({ properties }) => properties.other !== undefined)
      .map(({ properties }) => [properties.name, properties.other])
      .toSorted()
  ).toEqual([
    ['Orange Free State', 'Orange River Colony'],
    ['South African Republic', 'Transvaal Colony'],
  ]);
  expect(
    labels.filter(({ properties }) =>
      ['Orange River Colony', 'Transvaal Colony'].includes(properties.name)
    )
  ).toEqual([]);
});

// MAP-04
it('labels the colonies with no second line on 1902-06-01', async () => {
  const labels = (await featuresOn('label', '1902-06-01')) as unknown as {
    properties: { name: string; other?: string };
  }[];

  expect(labels.map(({ properties }) => properties.name)).toEqual(
    expect.arrayContaining(['Orange River Colony', 'Transvaal Colony'])
  );
  expect(labels.every(({ properties }) => properties.other === undefined)).toBe(
    true
  );
});

// MAP-06
it('dates every feature inside the data and never past today', async () => {
  const { features } = await BODY;

  for (const { properties } of features) {
    expect(properties.validFrom).toBeGreaterThanOrEqual(toDay('1652-04-06'));
    expect(properties.validTo ?? Infinity).toBeGreaterThan(
      properties.validFrom
    );
  }
});
