import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { Day, Kind } from '#ks/lib/domain/boundaries/types.ts';
import type { MapShapesLevel, PrepareMapDataDeps } from '#ks/scripts/types.ts';

import {
  goesOn,
  startKey,
  startsOf,
  toDay,
} from '#ks/lib/domain/boundaries/model.mts';
import { isCurrentOn } from '#ks/lib/domain/validity/validity.mts';

// Pinned releases: bump the tag, run `npm run map:prepare`, review the diff.
// Usage: npm run map:prepare              downloads the sources and writes the map data
//        npm run map:prepare -- --kinds   sets startKind and endKind on the three files from 1910; downloads nothing
export const NATURAL_EARTH_TAG = 'v5.1.2';
export const PUBLIC_SANS_TAG = 'v2.001';

/** Holds the lines from before the Twelfth Amendment: M1.3 chose it for 1994 to 2006. */
export const NATURAL_EARTH_1994_TAG = 'v4.1.0';

const NATURAL_EARTH_REPO =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector';
const PUBLIC_SANS_URL = `https://raw.githubusercontent.com/uswds/public-sans/${PUBLIC_SANS_TAG}`;

const PROVINCES = 'ne_10m_admin_1_states_provinces';
const PROVINCES_1994 = 'ne_10m_admin_1_v4_1_0';
const PROVINCES_1910 = 'provinces_1910';
const AFRITH_1994 = 'provinces_1994';
const OUTLINE = 'south_africa_outline';
const NEIGHBOURS = 'lesotho_eswatini';
const FREE_STATE_1910 = 'free_state_1910';
const WALVIS_BAY = 'walvis_bay';
const EDGE = 'union_edge';
const MOUNT_CURRIE = 'mount_currie';
const MERAFONG = 'merafong';
const CHANGED = 'changed';

/** Afrith's edge falls short of Natural Earth's outline by less than this; the buffer closes the gap, then the clip trims it. */
const EDGE_BUFFER = '5km';

/** Afrith's Cape part around Walvis Bay, which is outside Natural Earth's outline (M1.8 D2). */
const WALVIS_BAY_TEST =
  'this.centroidX < 16 && this.centroidY < -22 && this.centroidY > -24';

/** afrith/historical-boundary-data, pinned (M1.4). */
export const AFRITH_COMMIT = 'fbdf94d8a561814510f5d62ec552d6d67f3488e6';
const AFRITH_REPO = `https://raw.githubusercontent.com/afrith/historical-boundary-data/${AFRITH_COMMIT}`;

/**
 * The Merafong City outline of HDX COD-AB South Africa, admin level 3, at full
 * detail. The repo holds it, so the run needs no HDX. It comes from the upload of
 * 2026-12-18 (shapefile resource 88ac22a2-113f-4e34-9859-bef1a9d068d9). After a
 * new outline, extract it again by hand:
 *
 * npx mapshaper -i zaf_admin_boundaries.shp.zip combine-files -target zaf_admin3 -filter 'adm3_name == "Merafong City"' -filter-fields adm3_name,adm3_pcode -o data/outlines/merafong-city.geojson format=geojson
 */
export const MERAFONG_OUTLINE = 'data/outlines/merafong-city.geojson';

/** Parts under this are slivers where two sources draw the same line a little apart: afrith's 1994 and 1910 lines, or HDX's and Natural Earth's. */
const SLIVER_M2 = 300e6;

/** `name` is the file in the repo; `layer` is its name in mapshaper. */
const LAYERS = [
  { dir: '10m_physical', layer: 'ne_10m_land', name: 'ne_10m_land' },
  { dir: '10m_physical', layer: 'ne_10m_coastline', name: 'ne_10m_coastline' },
  {
    dir: '10m_physical',
    layer: 'ne_10m_rivers_lake_centerlines',
    name: 'ne_10m_rivers_lake_centerlines',
  },
  { dir: '10m_cultural', layer: PROVINCES, name: PROVINCES },
  {
    dir: '10m_cultural',
    layer: PROVINCES_1994,
    name: PROVINCES,
    tag: NATURAL_EARTH_1994_TAG,
  },
] as const;

/** West, south, east, north: `MAX_BOUNDS` in `lib/domain/map/view.mts` plus a margin. */
const BBOX = '5,-45,45,-10';

/** Metres. Every layer is simplified in one run so shared edges stay identical. */
const TOLERANCE = 500;

/** The largest gap between afrith's cut-outs and Natural Earth's Lesotho and eSwatini is about 215 km². */
const GAP_FILL_AREA = '300km2';

/** Four decimals is about 11 m. */
export const PRECISION = 0.0001;

/** The weights of Public Sans that the map labels use. The area labels are italic. */
const GLYPH_WEIGHTS = ['SemiBold', 'Italic'] as const;
const GLYPH_RANGES = [
  [0, 255],
  [256, 511],
] as const;

/** First day of the Interim Constitution's provinces; the Union provinces end on it. */
const FIRST_DATE = '1994-04-27';

/** First day of the Union provinces (proclamation of 2 December 1909), Lesotho and eSwatini. */
const UNION_DATE = '1910-05-31';

/** Twelfth Amendment commencement (Proclamation R. 8 of 2006): today's lines apply. */
const TWELFTH_DATE = '2006-03-01';

/** Sixteenth Amendment commencement (Proclamation R. 20 of 2009). */
const SIXTEENTH_DATE = '2009-04-03';

/** Alteration of Provincial Boundaries Act 36 of 1978 (Government Gazette 5941) put Mount Currie in Natal (B1344 D7). */
const MOUNT_CURRIE_DATE = '1978-04-01';

/** Walvis Bay went to Namibia. */
const WALVIS_BAY_DATE = '1994-03-01';

export const BOUNDARY_SOURCE = 'natural-earth-admin-1';
export const BOUNDARY_SOURCE_1994 = 'natural-earth-admin-1-v4';
export const BOUNDARY_SOURCE_1910 = 'afrith-provinces-1910';
export const BOUNDARY_SOURCE_AFRITH_1994 = 'afrith-provinces-1994';
export const BOUNDARY_SOURCE_HDX = 'hdx-cod-ab-zaf';

const FOREIGN = ['LSO', 'SWZ'];

/** The Union's Free State takes Natural Earth's v4.1.0 shape (B289). */
const FREE_STATE_KEY = 'Orange Free State';

/** The layer of today's Free State and Western Cape, which the 1994 layer takes. */
const FIXED_1994 = 'fixed_1994';

/**
 * The afrith name of each province of 1994 that takes today's shape, with its Natural Earth key. No
 * border of the two moves in 2006, so they keep one version from 1994-04-27 (M4.8.17).
 */
const TODAY_IN_1994: Record<string, string> = {
  'Orange Free State': 'Free State',
  'Western Cape': 'Western Cape',
};

/** The mapshaper expression that gives each shape of `FIXED_1994` its afrith key. */
const FIXED_1994_KEY = Object.entries(TODAY_IN_1994).reduceRight(
  (rest, [afrith, natural]) => `key == "${natural}" ? "${afrith}" : ${rest}`,
  'key'
);

/** The names in the Act (South Africa Act 1909, s. 6) to Polity id. */
export const UNION_IDS: Record<string, string> = {
  'Cape of Good Hope': 'cape-of-good-hope',
  Natal: 'natal',
  'Orange Free State': 'orange-free-state',
  Transvaal: 'transvaal',
};

/** Natural Earth admin-1 name (or country code) to Polity id. */
export const POLITY_IDS: Record<string, string> = {
  'Eastern Cape': 'eastern-cape',
  'Free State': 'free-state',
  Gauteng: 'gauteng',
  'KwaZulu-Natal': 'kwazulu-natal',
  Limpopo: 'limpopo',
  LSO: 'lesotho',
  Mpumalanga: 'mpumalanga',
  'Northern Cape': 'northern-cape',
  'North West': 'north-west',
  SWZ: 'eswatini',
  'Western Cape': 'western-cape',
};

/** afrith's 1994 names (Schedule 1 of the 1993 Constitution) to Polity id. */
export const AFRITH_1994_IDS: Record<string, string> = {
  'Eastern Cape': 'eastern-cape',
  'Eastern Transvaal': 'mpumalanga',
  'KwaZulu/Natal': 'kwazulu-natal',
  'North-West': 'north-west',
  'Northern Cape': 'northern-cape',
  'Northern Transvaal': 'limpopo',
  'Orange Free State': 'free-state',
  'Pretoria-Witwatersrand-Vereeniging': 'gauteng',
  'Western Cape': 'western-cape',
};

type Change = {
  file: 'today' | 'union';
  polity: string;
  validTo: string;
} & Omit<Range, 'validTo'>;

/** The keys of the `changed` layer. Each shape cuts short the version of its Polity that it starts in. */
export const CHANGES: Record<string, Change> = {
  'cape-1978': {
    confidence: 'low',
    file: 'union',
    polity: 'cape-of-good-hope',
    source: BOUNDARY_SOURCE_1910,
    validFrom: MOUNT_CURRIE_DATE,
    validTo: WALVIS_BAY_DATE,
  },
  'cape-walvis': {
    confidence: 'low',
    file: 'union',
    polity: 'cape-of-good-hope',
    source: BOUNDARY_SOURCE_1910,
    validFrom: WALVIS_BAY_DATE,
    validTo: FIRST_DATE,
  },
  'gauteng-2006': {
    confidence: 'low',
    file: 'today',
    polity: 'gauteng',
    source: BOUNDARY_SOURCE_HDX,
    validFrom: TWELFTH_DATE,
    validTo: SIXTEENTH_DATE,
  },
  'natal-1978': {
    confidence: 'low',
    file: 'union',
    polity: 'natal',
    source: BOUNDARY_SOURCE_AFRITH_1994,
    validFrom: MOUNT_CURRIE_DATE,
    validTo: FIRST_DATE,
  },
  'north-west-2006': {
    confidence: 'low',
    file: 'today',
    polity: 'north-west',
    source: BOUNDARY_SOURCE_HDX,
    validFrom: TWELFTH_DATE,
    validTo: SIXTEENTH_DATE,
  },
};

type Feature = {
  geometry: { coordinates: unknown; type: string };
  properties: Record<string, unknown>;
  type: 'Feature';
};

const SHAPE_PARTS = ['shp', 'dbf', 'prj'] as const;

/** The layers that `prepare` reads back. */
const OUTPUTS = [
  'ne_10m_land',
  'ne_10m_coastline',
  'ne_10m_rivers_lake_centerlines',
  PROVINCES,
  PROVINCES_1910,
  AFRITH_1994,
  CHANGED,
];

const keyIs = (key: string) => `key == "${key}"`;
const keyIsNot = (key: string) => `key != "${key}"`;

/** Today's provinces, Lesotho and eSwatini, their outline, and the v4.1.0 Free State. */
const naturalEarthCommands = (): string[] => [
  `-filter 'scalerank <= 7' target=ne_10m_rivers_lake_centerlines`,
  `-filter 'adm0_a3 == "ZAF" || adm0_a3 == "LSO" || adm0_a3 == "SWZ"' target=${PROVINCES}`,
  `-each 'key = adm0_a3 == "ZAF" ? name : adm0_a3' target=${PROVINCES}`,
  `-dissolve key target=${PROVINCES}`,
  `-filter 'adm0_a3 == "ZAF"' target=${PROVINCES_1994}`,
  `-each 'key = name' target=${PROVINCES_1994}`,
  `-dissolve key target=${PROVINCES_1994}`,
  `-filter '${FOREIGN.map(keyIsNot).join(' && ')}' + name=${OUTLINE} target=${PROVINCES}`,
  `-dissolve target=${OUTLINE}`,
  `-clip ${OUTLINE} target=${PROVINCES_1994}`,
  `-filter '${FOREIGN.map(keyIs).join(' || ')}' + name=${NEIGHBOURS} target=${PROVINCES}`,
  `-filter 'key == "Free State"' + name=${FREE_STATE_1910} target=${PROVINCES_1994}`,
  `-each 'key = "${FREE_STATE_KEY}"' target=${FREE_STATE_1910}`,
  `-erase ${NEIGHBOURS} target=${FREE_STATE_1910}`,
  `-filter '${Object.values(TODAY_IN_1994).map(keyIs).join(' || ')}' + name=${FIXED_1994} target=${PROVINCES}`,
  `-each 'key = ${FIXED_1994_KEY}' target=${FIXED_1994}`,
];

/** `copy` puts a copy of the `key` shape of `from` in `name`. */
const copy = (from: string, key: string, name: string): string =>
  `-filter '${keyIs(key)}' + name=${name} target=${from}`;

/** Drops each part of `layer` under `SLIVER_M2`, and joins the rest. */
const dropSlivers = (layer: string): string[] => [
  `-explode target=${layer}`,
  `-filter 'this.area >= ${SLIVER_M2}' target=${layer}`,
  `-dissolve target=${layer}`,
];

/** Mount Currie from afrith's raw lines, and the outer edge of the Union with afrith's Walvis Bay part. */
const rawAfrithCommands = (): string[] => [
  `-filter 'name == "KwaZulu/Natal"' + name=${MOUNT_CURRIE} target=${AFRITH_1994}`,
  `-filter 'name == "Natal"' + name=natal_raw target=${PROVINCES_1910}`,
  `-erase natal_raw target=${MOUNT_CURRIE}`,
  ...dropSlivers(MOUNT_CURRIE),
  `-filter 'name == "Cape of Good Hope"' + name=${WALVIS_BAY} target=${PROVINCES_1910}`,
  `-explode target=${WALVIS_BAY}`,
  `-filter '${WALVIS_BAY_TEST}' target=${WALVIS_BAY}`,
  `-dissolve target=${WALVIS_BAY}`,
  `-filter true + name=${EDGE} target=${OUTLINE}`,
  `-filter true + name=walvis_edge target=${WALVIS_BAY}`,
  `-merge-layers target=${EDGE},walvis_edge name=${EDGE}`,
  `-dissolve target=${EDGE}`,
];

/**
 * The steps of the `afrith-provinces-1910` row for one afrith layer, clipped to `edge`. The layer
 * `fixed` takes the place of the afrith provinces named in `dropped`.
 */
const afrithCommands = (
  layer: string,
  edge: string,
  dropped: string[],
  fixed: string
): string[] => [
  `-each 'key = name' target=${layer}`,
  `-dissolve key target=${layer}`,
  `-filter '${dropped.map(keyIsNot).join(' && ')}' target=${layer}`,
  `-buffer ${EDGE_BUFFER} topological target=${layer}`,
  `-erase ${fixed} target=${layer}`,
  `-erase ${NEIGHBOURS} target=${layer}`,
  `-clip ne_10m_land target=${layer}`,
  `-clip ${edge} target=${layer}`,
  `-filter true + name=${layer}_free_state target=${fixed}`,
  `-filter true + name=${layer}_neighbours target=${NEIGHBOURS}`,
  `-merge-layers target=${layer},${layer}_free_state,${layer}_neighbours name=${layer}`,
  `-clean gap-fill-area=${GAP_FILL_AREA} target=${layer}`,
];

const layerOf = (key: string): string => key.replaceAll('-', '_');

/** The shapes of `CHANGES`, cut from the processed Cape and today's Gauteng, in the one `changed` layer. */
const changedCommands = (): string[] => [
  copy(PROVINCES_1910, 'Cape of Good Hope', 'cape_1978'),
  `-erase ${MOUNT_CURRIE} target=cape_1978`,
  `-filter true + name=cape_walvis target=cape_1978`,
  `-erase ${WALVIS_BAY} target=cape_walvis`,
  copy(PROVINCES_1910, 'Cape of Good Hope', 'natal_1978'),
  `-clip ${MOUNT_CURRIE} target=natal_1978`,
  copy(PROVINCES_1910, 'Natal', 'natal_part'),
  `-merge-layers target=natal_1978,natal_part name=natal_1978`,
  copy(PROVINCES, 'Gauteng', 'gauteng_2006'),
  `-erase ${MERAFONG} target=gauteng_2006`,
  ...dropSlivers('gauteng_2006'),
  // North West takes the rest of Gauteng: Merafong and the slivers.
  copy(PROVINCES, 'Gauteng', 'north_west_2006'),
  `-erase gauteng_2006 target=north_west_2006`,
  copy(PROVINCES, 'North West', 'north_west_part'),
  `-merge-layers target=north_west_2006,north_west_part name=north_west_2006`,
  ...Object.keys(CHANGES).flatMap(key => [
    `-dissolve target=${layerOf(key)}`,
    `-each 'key = "${key}"' target=${layerOf(key)}`,
  ]),
  `-merge-layers target=${Object.keys(CHANGES).map(layerOf).join(',')} name=${CHANGED}`,
];

/** The files of the one mapshaper run, so the simplify step keeps each shared edge the same. */
const INPUTS = [
  ...LAYERS.map(({ layer }) => `${layer}.shp`),
  `${PROVINCES_1910}.geojson`,
  `${AFRITH_1994}.geojson`,
  `${MERAFONG}.geojson`,
];

export const buildCommands = (): string =>
  [
    `-i ${INPUTS.join(' ')} combine-files`,
    ...naturalEarthCommands(),
    ...rawAfrithCommands(),
    ...afrithCommands(PROVINCES_1910, EDGE, [FREE_STATE_KEY], FREE_STATE_1910),
    ...afrithCommands(
      AFRITH_1994,
      OUTLINE,
      Object.keys(TODAY_IN_1994),
      FIXED_1994
    ),
    ...changedCommands(),
    `-clip bbox=${BBOX} target=*`,
    `-simplify interval=${TOLERANCE} keep-shapes`,
    ...OUTPUTS.map(
      layer =>
        `-o ${layer}.json format=geojson precision=${PRECISION} target=${layer}`
    ),
  ].join(' ');

const asText = (content: string | Uint8Array): string =>
  typeof content === 'string' ? content : Buffer.from(content).toString();

const writeFile = (
  root: string,
  path: string,
  content: string | Uint8Array
): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

const writeJson = (root: string, path: string, content: unknown): void =>
  writeFile(root, path, `${JSON.stringify(content)}\n`);

export const readOutput = (
  output: Record<string, string | Uint8Array>,
  name: string
): string => {
  const content = output[`${name}.json`];

  if (content === undefined) {
    throw new Error(`mapshaper wrote no ${name}.json`);
  }

  return asText(content);
};

const asMultiPolygon = (geometry: Feature['geometry']) => ({
  coordinates:
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : (geometry.coordinates as unknown[]),
  type: 'MultiPolygon',
});

const geometries = (
  provinces: Feature[],
  expected: string[],
  label = 'Natural Earth admin-1 keys differ from POLITY_IDS'
) => {
  const found = new Map(
    provinces.map(({ geometry, properties }) => [
      String(properties.key),
      geometry,
    ])
  );
  const missing = expected.filter(key => !found.has(key));
  const unknown = [...found.keys()].filter(key => !expected.includes(key));

  if (missing.length > 0 || unknown.length > 0) {
    throw new Error(`${label}: missing [${missing}], unexpected [${unknown}]`);
  }

  return found;
};

type Range = {
  /** `[]` when none. */
  cites?: string[];
  confidence: 'high' | 'low';
  /** `false` when none. */
  contested?: boolean;
  /** What the last day stands for; `null` when the Polity goes on. `withKinds` sets it for the files from 1910. */
  endKind?: Kind | null;
  /** The level of the version; `polity` when none. */
  level?: MapShapesLevel;
  /** The Polity id, when the key is not a name of `POLITY_IDS` or `UNION_IDS`. */
  polity?: string;
  source: string;
  /** What the first day stands for. `withKinds` sets it for the files from 1910. */
  startKind?: Kind;
  validFrom: string;
  validTo: null | string;
};

export const version = (
  geometry: Feature['geometry'],
  key: string,
  range: Range
) => ({
  geometry: asMultiPolygon(geometry),
  properties: {
    cites: range.cites ?? [],
    confidence: range.confidence,
    contested: range.contested ?? false,
    endKind: range.endKind,
    level: range.level ?? 'polity',
    polity: range.polity ?? POLITY_IDS[key] ?? UNION_IDS[key],
    source: range.source,
    startKind: range.startKind,
    validFrom: toDay(range.validFrom),
    validTo: range.validTo === null ? null : toDay(range.validTo),
  },
  type: 'Feature',
});

export const collection = (features: ReturnType<typeof version>[]) => ({
  features: features.toSorted(
    (a, b) =>
      a.properties.polity.localeCompare(b.properties.polity) ||
      a.properties.validFrom - b.properties.validFrom
  ),
  type: 'FeatureCollection',
});

type Collection = ReturnType<typeof collection>;
type Cutter = { end: Day; feature: Collection['features'][number] };

type Geometries = ReturnType<typeof geometries>;

/** The changes that start inside `base` must follow each other and end within `base`. Else the versions overlap. */
const checkChained = (base: Cutter['feature'], inside: Cutter[]): void => {
  const { polity, validTo } = base.properties;

  inside.forEach(({ end, feature }, index) => {
    const previous = inside[index - 1];

    if (
      (previous !== undefined && feature.properties.validFrom < previous.end) ||
      (validTo !== null && end > validTo)
    ) {
      throw new Error(`the changes of ${polity} overlap or pass its end`);
    }
  });
};

/**
 * Ends `base` on the first day that a change of its Polity starts inside it. If the change starts
 * with `base`, `base` starts again on the end day of the change. The changes inside `base` follow
 * each other and end within it.
 */
export const cut = (
  base: Collection['features'][number],
  changes: Cutter[]
): Collection['features'] => {
  const inside = changes
    .filter(
      ({ feature }) =>
        feature.properties.polity === base.properties.polity &&
        isCurrentOn(base.properties, feature.properties.validFrom)
    )
    .toSorted(
      (a, b) => a.feature.properties.validFrom - b.feature.properties.validFrom
    );
  const [first] = inside;

  if (first === undefined) {
    return [base];
  }

  checkChained(base, inside);

  return first.feature.properties.validFrom === base.properties.validFrom
    ? [{ ...base, properties: { ...base.properties, validFrom: first.end } }]
    : [
        {
          ...base,
          properties: {
            ...base.properties,
            validTo: first.feature.properties.validFrom,
          },
        },
      ];
};

/** `versions` cut short by the `CHANGES` of `file`, with those changes. */
const withChanges = (
  file: Change['file'],
  versions: Collection,
  changed: Geometries
) => {
  const changes = Object.entries(CHANGES)
    .filter(([, change]) => change.file === file)
    .map(([key, change]) => ({
      end: toDay(change.validTo),
      feature: version(changed.get(key) as Feature['geometry'], key, change),
    }));

  return collection([
    ...versions.features.flatMap(base => cut(base, changes)),
    ...changes.map(({ feature }) => feature),
  ]);
};

/** The Free State and the Western Cape have today's shape and no end: no border of them moves in 2006. The other seven provinces end on the Twelfth Amendment. */
const oldCollection = (old: Geometries, today: Geometries) =>
  collection(
    [...old].map(([key, geometry]) => {
      const fixed = TODAY_IN_1994[key];

      return version(
        fixed === undefined
          ? geometry
          : (today.get(fixed) as Feature['geometry']),
        key,
        {
          confidence: 'high',
          polity: AFRITH_1994_IDS[key],
          source:
            fixed === undefined ? BOUNDARY_SOURCE_AFRITH_1994 : BOUNDARY_SOURCE,
          validFrom: FIRST_DATE,
          validTo: fixed === undefined ? TWELFTH_DATE : null,
        }
      );
    })
  );

// Lesotho and eSwatini have today's shape from the Union, and the other provinces from the Twelfth Amendment.
// The Free State and the Western Cape start in 1994, in `oldCollection`.
const todayCollection = (today: Geometries) =>
  collection(
    [...today]
      .filter(([key]) => !Object.values(TODAY_IN_1994).includes(key))
      .map(([key, geometry]) =>
        version(geometry, key, {
          confidence: 'high',
          source: BOUNDARY_SOURCE,
          validFrom: FOREIGN.includes(key) ? UNION_DATE : TWELFTH_DATE,
          validTo: null,
        })
      )
  );

const unionCollection = (union: Geometries) =>
  collection(
    [...union].map(([key, geometry]) =>
      version(geometry, key, {
        confidence: 'low',
        source:
          key === FREE_STATE_KEY ? BOUNDARY_SOURCE_1994 : BOUNDARY_SOURCE_1910,
        validFrom: UNION_DATE,
        validTo: FIRST_DATE,
      })
    )
  );

type Files = Record<'old' | 'today' | 'union', Collection>;

/** The committed file of each collection. */
export const FILES = {
  old: 'data/boundaries/1994.geojson',
  today: 'data/boundaries/today.geojson',
  union: 'data/boundaries/1910.geojson',
} as const;

/**
 * The versions whose first day is no change of border (M4.8.17): the day joins two sources. Lesotho
 * and eSwatini change from afrith's Union data to Natural Earth's on the first day of the Union, and
 * no border moves.
 */
const INFERRED_STARTS: ReadonlySet<string> = new Set(
  ['lesotho', 'eswatini'].map(polity => startKey(polity, toDay(UNION_DATE)))
);

/** The keys of `object` in A to Z order, as the other boundary files write them. */
const inKeyOrder = <T extends object>(object: T): T =>
  Object.fromEntries(
    Object.entries(object).toSorted(([a], [b]) => a.localeCompare(b))
  ) as T;

/**
 * Sets `startKind` and `endKind` on each version of the three files from 1910 (BND-01). A start is
 * `event`, unless `INFERRED_STARTS` names it. An end is `null` where a version of the same Polity
 * in any of the files starts on it. Each other end is 1994-04-27, which the Interim Constitution
 * set: `event`. The result does not depend on the kinds that a version has.
 */
export const withKinds = (files: Files): Files => {
  const starts = startsOf(
    Object.values(files).flatMap(({ features }) =>
      features.map(({ properties }) => properties)
    )
  );
  const event: Kind = 'event';
  const kinded = (collected: Collection): Collection => ({
    ...collected,
    features: collected.features.map(feature => {
      const { polity, validFrom, validTo } = feature.properties;

      return {
        ...feature,
        properties: inKeyOrder({
          ...feature.properties,
          endKind:
            validTo === null || goesOn(starts, polity, validTo) ? null : event,
          startKind: INFERRED_STARTS.has(startKey(polity, validFrom))
            ? ('inferred' as const)
            : event,
        }),
      };
    }),
  });

  return {
    old: kinded(files.old),
    today: kinded(files.today),
    union: kinded(files.union),
  };
};

/**
 * `provinces1910` holds afrith's provinces of 1910, the v4.1.0 Free State, Lesotho
 * and eSwatini. `provinces1994` holds afrith's provinces of 1994, today's Free State
 * and Western Cape, Lesotho and eSwatini. Each layer is gap filled so its shapes meet. `union` holds
 * the four provinces to the Interim Constitution. `old` holds the nine
 * provinces from the Interim Constitution: seven end on the Twelfth Amendment,
 * and the Free State and the Western Cape, with today's shapes, have no end.
 * `today` holds Lesotho and eSwatini from the Union, and the seven other
 * provinces from the Twelfth Amendment, all with today's shapes. Each shape of
 * `changed` cuts short a version of `union` or `today` (`CHANGES`). A shape that
 * starts with a version makes that version start again on the end day of the shape.
 */
export const boundaryVersions = (
  provinces: Feature[],
  provinces1994: Feature[],
  provinces1910: Feature[],
  changed: Feature[]
) => {
  const today = geometries(provinces, Object.keys(POLITY_IDS));
  const old = geometries(
    provinces1994,
    [...Object.keys(AFRITH_1994_IDS), ...FOREIGN],
    'afrith provinces-1994 names differ from AFRITH_1994_IDS'
  );
  const joined = geometries(
    provinces1910,
    [...Object.keys(UNION_IDS), ...FOREIGN],
    'afrith provinces-1910 names differ from UNION_IDS'
  );
  const shapes = geometries(
    changed,
    Object.keys(CHANGES),
    'changed keys differ from CHANGES'
  );
  const withoutForeign = (found: Geometries): Geometries =>
    new Map([...found].filter(([key]) => !FOREIGN.includes(key)));

  return withKinds({
    old: oldCollection(withoutForeign(old), today),
    today: withChanges('today', todayCollection(today), shapes),
    union: withChanges(
      'union',
      unionCollection(withoutForeign(joined)),
      shapes
    ),
  });
};

/** The features of a GeoJSON FeatureCollection, or `undefined` for other text. */
const featuresOf = (text: string): Feature[] | undefined => {
  try {
    const features: unknown = JSON.parse(text)?.features;

    return Array.isArray(features) ? features : undefined;
  } catch {
    return undefined;
  }
};

/** Returns `text`. Stops the run unless it holds one shape, Merafong City. */
const checkOutline = (path: string, text: string): string => {
  const shapes = featuresOf(text);

  if (shapes === undefined) {
    throw new Error(`${path}: not a GeoJSON FeatureCollection`);
  }

  const names = shapes.map(({ properties }) => properties.adm3_name);

  if (names.length !== 1 || names[0] !== 'Merafong City') {
    throw new Error(
      `${path}: ${names.length} shapes [${names}], not 1 "Merafong City"`
    );
  }

  return text;
};

const writeVersions = (root: string, files: Files): void => {
  for (const [name, path] of Object.entries(FILES)) {
    writeJson(root, path, files[name as keyof Files]);
  }
};

/** Sets the kinds on the three committed files under `root` and writes them back. It downloads nothing. */
export const writeKinds = (root: string): void => {
  const read = (path: string): Collection =>
    JSON.parse(readFileSync(join(root, path), 'utf8'));

  writeVersions(
    root,
    withKinds({
      old: read(FILES.old),
      today: read(FILES.today),
      union: read(FILES.union),
    })
  );
};

/** Downloads Natural Earth, afrith's 1910 and 1994 provinces and Public Sans, then writes the committed map data under `root`. */
export const prepare = async (
  root: string,
  deps: PrepareMapDataDeps,
  outline = MERAFONG_OUTLINE
): Promise<void> => {
  const path = join(root, outline);
  const input: Record<string, string | Uint8Array> = {
    [`${MERAFONG}.geojson`]: checkOutline(path, readFileSync(path, 'utf8')),
  };

  for (const layer of LAYERS) {
    const tag = 'tag' in layer ? layer.tag : NATURAL_EARTH_TAG;

    for (const part of SHAPE_PARTS) {
      const bytes = await deps.download(
        `${NATURAL_EARTH_REPO}/${tag}/${layer.dir}/${layer.name}.${part}`
      );

      // Mapshaper reads the projection file as text.
      input[`${layer.layer}.${part}`] = part === 'prj' ? asText(bytes) : bytes;
    }
  }

  // GeoJSON is read as text, like the projection files.
  for (const layer of [PROVINCES_1910, AFRITH_1994]) {
    input[`${layer}.geojson`] = asText(
      await deps.download(`${AFRITH_REPO}/${layer.replace('_', '-')}.geojson`)
    );
  }

  const output = await deps.applyCommands(buildCommands(), input);
  const features = (name: string): Feature[] =>
    JSON.parse(readOutput(output, name)).features;

  const versions = boundaryVersions(
    features(PROVINCES),
    features(AFRITH_1994),
    features(PROVINCES_1910),
    features(CHANGED)
  );

  writeVersions(root, versions);

  for (const [file, name] of [
    ['land', 'ne_10m_land'],
    ['coastline', 'ne_10m_coastline'],
    ['rivers', 'ne_10m_rivers_lake_centerlines'],
  ]) {
    writeFile(root, `public/map/${file}.geojson`, readOutput(output, name));
  }

  for (const weight of GLYPH_WEIGHTS) {
    const font = await deps.download(
      `${PUBLIC_SANS_URL}/fonts/ttf/PublicSans-${weight}.ttf`
    );

    for (const [start, end] of GLYPH_RANGES) {
      writeFile(
        root,
        `public/glyphs/Public Sans ${weight}/${start}-${end}.pbf`,
        await deps.glyphRange(font, start, end)
      );
    }
  }

  writeFile(
    root,
    'public/glyphs/OFL.txt',
    await deps.download(`${PUBLIC_SANS_URL}/OFL.txt`)
  );
};

/* v8 ignore start -- needs the network and native modules; only runs when invoked directly */
if (import.meta.main && process.argv.includes('--kinds')) {
  writeKinds('.');
} else if (import.meta.main) {
  const { default: fontnik } = await import('fontnik');
  const { default: mapshaper } = await import('mapshaper');

  await prepare('.', {
    applyCommands: mapshaper.applyCommands,
    download: async url => {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`${url}: HTTP ${response.status}`);
      }

      return new Uint8Array(await response.arrayBuffer());
    },
    glyphRange: (font, start, end) =>
      new Promise((resolve, reject) => {
        fontnik.range({ end, font, start }, (error, glyphs) =>
          error ? reject(error) : resolve(glyphs)
        );
      }),
  });
}
/* v8 ignore stop */
