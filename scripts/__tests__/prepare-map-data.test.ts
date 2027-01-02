import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrepareMapDataDeps } from '@ks/scripts/types.ts';

import sources from '@ks/data/sources.json' with { type: 'json' };
import { toDay } from '@ks/lib/domain/boundaries/model.mts';
import {
  AFRITH_1994_IDS,
  BOUNDARY_SOURCE,
  BOUNDARY_SOURCE_1910,
  BOUNDARY_SOURCE_1994,
  BOUNDARY_SOURCE_AFRITH_1994,
  BOUNDARY_SOURCE_HDX,
  boundaryVersions,
  buildCommands,
  CHANGES,
  cut,
  FILES,
  MERAFONG_OUTLINE,
  POLITY_IDS,
  prepare,
  UNION_IDS,
  version,
  writeKinds,
} from '@ks/scripts/prepare-map-data.mts';

const ring = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
];

const province = (key: string, type = 'Polygon') => ({
  geometry: {
    coordinates: type === 'Polygon' ? [ring] : [[ring]],
    type,
  },
  properties: { key },
  type: 'Feature' as const,
});

// One province for each key. Every second one is a MultiPolygon.
const bothTypes = (keys: string[]) =>
  keys.map((key, index) =>
    province(key, index % 2 === 0 ? 'Polygon' : 'MultiPolygon')
  );

const allProvinces = () => bothTypes(Object.keys(POLITY_IDS));

const unionProvinces = () =>
  bothTypes([...Object.keys(UNION_IDS), 'LSO', 'SWZ']);

const afrithProvinces = () =>
  [...Object.keys(AFRITH_1994_IDS), 'LSO', 'SWZ'].map(key => province(key));

const changedShapes = () => Object.keys(CHANGES).map(key => province(key));

const versions = () =>
  boundaryVersions(
    allProvinces(),
    afrithProvinces(),
    unionProvinces(),
    changedShapes()
  );

describe('buildCommands', () => {
  it('imports the eight inputs and simplifies them in one run', () => {
    const commands = buildCommands();

    expect(commands).toContain(
      '-i ne_10m_land.shp ne_10m_coastline.shp ne_10m_rivers_lake_centerlines.shp ne_10m_admin_1_states_provinces.shp ne_10m_admin_1_v4_1_0.shp provinces_1910.geojson provinces_1994.geojson merafong.geojson combine-files -filter'
    );
    expect(commands).toContain(
      '-erase lesotho_eswatini target=free_state_1910'
    );
    for (const layer of ['provinces_1910', 'provinces_1994']) {
      expect(commands).toContain(`-erase lesotho_eswatini target=${layer}`);
      expect(commands).toContain(`-clip ne_10m_land target=${layer}`);
      expect(commands).toContain(
        `-merge-layers target=${layer},${layer}_free_state,${layer}_neighbours name=${layer} -clean gap-fill-area=300km2 target=${layer}`
      );
    }
  });

  it("joins today's Free State and Western Cape to the 1994 layer and leaves Mount Currie unclipped", () => {
    const commands = buildCommands();

    expect(commands).toContain(
      `-filter 'key == "Free State" || key == "Western Cape"' + name=fixed_1994 target=ne_10m_admin_1_states_provinces`
    );
    expect(commands).toContain(
      `-filter 'key != "Orange Free State" && key != "Western Cape"' target=provinces_1994 -buffer 5km topological target=provinces_1994 -erase fixed_1994 target=provinces_1994`
    );
    expect(commands).toContain(
      '-filter true + name=provinces_1994_free_state target=fixed_1994'
    );
    expect(commands).toContain(
      `-each 'key = key == "Free State" ? "Orange Free State" : key == "Western Cape" ? "Western Cape" : key' target=fixed_1994`
    );
    expect(commands).not.toContain('kwazulu_natal');
    expect(commands).toContain(
      `-erase natal_raw target=mount_currie -explode target=mount_currie -filter 'this.area >= 300000000' target=mount_currie`
    );
  });

  it('clips the 1994 layer to the outline and cuts the changed shapes', () => {
    const commands = buildCommands();

    expect(commands).toContain(
      '-clip south_africa_outline target=provinces_1994'
    );
    expect(commands).toContain(
      `-erase merafong target=gauteng_2006 -explode target=gauteng_2006 -filter 'this.area >= 300000000' target=gauteng_2006`
    );
    expect(commands).toContain('-erase mount_currie target=cape_1978');
    expect(commands).toContain(
      '-merge-layers target=cape_1978,cape_walvis,gauteng_2006,natal_1978,north_west_2006 name=changed'
    );
  });

  it("takes the 1910 Free State from Natural Earth v4.1.0 and keeps Walvis Bay and the outline's edge", () => {
    const commands = buildCommands();

    expect(commands).toContain(
      `-filter 'key == "Free State"' + name=free_state_1910 target=ne_10m_admin_1_v4_1_0`
    );
    expect(commands).toContain(
      `-filter 'key != "Orange Free State"' target=provinces_1910 -buffer 5km topological target=provinces_1910 -erase free_state_1910 target=provinces_1910`
    );
    expect(commands).toContain(
      '-merge-layers target=union_edge,walvis_edge name=union_edge -dissolve target=union_edge'
    );
    expect(commands).toContain('-clip union_edge target=provinces_1910');
    expect(commands).toContain("'scalerank <= 7'");
    expect(commands).toContain('-clip bbox=5,-45,45,-10 target=*');
    expect(commands).toContain(
      '-clip south_africa_outline target=ne_10m_admin_1_v4_1_0'
    );
    expect(commands.match(/-simplify interval=500 keep-shapes/g)).toHaveLength(
      1
    );
    expect(commands.match(/precision=0\.0001/g)).toHaveLength(7);
  });
});

describe('boundaryVersions', () => {
  it('makes the Union provinces low confidence, in seven versions to 1994-04-27', () => {
    const { union } = versions();

    expect(
      union.features.map(f => [
        f.properties.polity,
        f.properties.validFrom,
        f.properties.validTo,
      ])
    ).toEqual([
      ['cape-of-good-hope', 94_382, 119_159],
      ['cape-of-good-hope', 119_159, 124_972],
      ['cape-of-good-hope', 124_972, 125_029],
      ['natal', 94_382, 119_159],
      ['natal', 119_159, 125_029],
      ['orange-free-state', 94_382, 125_029],
      ['transvaal', 94_382, 125_029],
    ]);
    expect(union.features[0].geometry.coordinates).toEqual([[ring]]);
    expect(union.features[0].properties).toEqual({
      cites: [],
      confidence: 'low',
      contested: false,
      endKind: null,
      level: 'polity',
      polity: 'cape-of-good-hope',
      source: 'afrith-provinces-1910',
      startKind: 'event',
      validFrom: 94_382,
      validTo: 119_159,
    });
    expect(union.features.every(f => f.properties.confidence === 'low')).toBe(
      true
    );
  });

  it('cites Natural Earth v4.1.0 for the Orange Free State, and afrith 1994 for Natal from 1978-04-01', () => {
    const { union } = versions();

    expect(
      union.features.map(f => [f.properties.polity, f.properties.source])
    ).toEqual([
      ['cape-of-good-hope', 'afrith-provinces-1910'],
      ['cape-of-good-hope', 'afrith-provinces-1910'],
      ['cape-of-good-hope', 'afrith-provinces-1910'],
      ['natal', 'afrith-provinces-1910'],
      ['natal', 'afrith-provinces-1994'],
      ['orange-free-state', 'natural-earth-admin-1-v4'],
      ['transvaal', 'afrith-provinces-1910'],
    ]);
  });

  it('makes the 1994 provinces high confidence from 1994-04-27, and the Free State and Western Cape go on', () => {
    const { old } = versions();

    expect(old.features).toHaveLength(9);
    expect(old.features.map(f => f.properties.polity)).not.toContain('lesotho');
    expect(old.features[0].geometry.coordinates).toEqual([[ring]]);
    expect(old.features.every(f => f.properties.cites.length === 0)).toBe(true);
    expect(old.features[0].properties).toEqual({
      cites: expect.any(Array),
      confidence: 'high',
      contested: false,
      endKind: null,
      level: 'polity',
      polity: 'eastern-cape',
      source: 'afrith-provinces-1994',
      startKind: 'event',
      validFrom: 125_029,
      validTo: 129_355,
    });
    expect(
      old.features
        .filter(f => f.properties.source === 'natural-earth-admin-1')
        .map(f => [f.properties.polity, f.properties.validTo])
    ).toEqual([
      ['free-state', null],
      ['western-cape', null],
    ]);
    expect(
      old.features.filter(f => f.properties.source === 'afrith-provinces-1994')
    ).toHaveLength(7);
  });

  it("takes the Free State and Western Cape of 1994 from today's shapes", () => {
    const moved = [
      [5, 5],
      [6, 5],
      [6, 6],
      [5, 5],
    ];
    const { old } = boundaryVersions(
      allProvinces().map(feature =>
        ['Free State', 'Western Cape'].includes(String(feature.properties.key))
          ? {
              ...feature,
              geometry: { coordinates: [moved], type: 'Polygon' },
            }
          : feature
      ),
      afrithProvinces(),
      unionProvinces(),
      changedShapes()
    );
    const shapeOf = (polity: string) =>
      old.features.find(f => f.properties.polity === polity)?.geometry
        .coordinates;

    expect(shapeOf('free-state')).toEqual([[moved]]);
    expect(shapeOf('western-cape')).toEqual([[moved]]);
    expect(shapeOf('gauteng')).toEqual([[ring]]);
  });

  it('gives a province one version, and Gauteng and North West three, with only 2006 low', () => {
    const { today } = versions();
    const range = (polity: string) =>
      today.features
        .filter(f => f.properties.polity === polity)
        .map(f => [
          f.properties.confidence,
          f.properties.source,
          f.properties.validFrom,
          f.properties.validTo,
        ]);

    expect(today.features).toHaveLength(11);
    expect(today.features.every(f => f.geometry.type === 'MultiPolygon')).toBe(
      true
    );
    expect(range('eastern-cape')).toEqual([
      ['high', 'natural-earth-admin-1', 129_355, null],
    ]);
    expect(range('free-state')).toEqual([]);
    expect(range('western-cape')).toEqual([]);
    for (const polity of ['gauteng', 'north-west']) {
      expect(range(polity)).toEqual([
        ['low', 'hdx-cod-ab-zaf', 129_355, 130_484],
        ['high', 'natural-earth-admin-1', 130_484, null],
      ]);
    }
    for (const polity of ['lesotho', 'eswatini']) {
      expect(range(polity)).toEqual([
        ['high', 'natural-earth-admin-1', 94_382, null],
      ]);
    }
  });

  it("draws Lesotho and eSwatini from today's shapes, not the 1910 layer", () => {
    const filled = [
      [2, 2],
      [3, 2],
      [3, 3],
      [2, 2],
    ];
    const { today, union } = boundaryVersions(
      allProvinces(),
      afrithProvinces(),
      unionProvinces().map(feature =>
        feature.properties.key === 'LSO'
          ? { ...feature, geometry: { coordinates: [filled], type: 'Polygon' } }
          : feature
      ),
      changedShapes()
    );
    const lesotho = today.features.filter(
      f => f.properties.polity === 'lesotho'
    );

    expect(lesotho.map(f => f.geometry.coordinates)).toEqual([[[ring]]]);
    expect(union.features.map(f => f.properties.polity)).not.toContain(
      'lesotho'
    );
  });

  describe('kinds', () => {
    const DAYS = {
      cape1978: 119_159,
      first: 125_029,
      sixteenth: 130_484,
      twelfth: 129_355,
      union: 94_382,
    };
    const starts = (collection: { features: { properties: object }[] }) =>
      (
        collection.features as {
          properties: {
            polity: string;
            startKind: string;
            validFrom: number;
          };
        }[]
      ).map(({ properties }) => [
        properties.polity,
        properties.validFrom,
        properties.startKind,
      ]);

    // BND-01
    it('gives an end kind only to a version after which its Polity has no version', () => {
      const { old, today, union } = versions();
      const ends = union.features.map(f => [
        f.properties.polity,
        f.properties.validTo,
        f.properties.endKind,
      ]);

      expect(ends).toEqual([
        ['cape-of-good-hope', DAYS.cape1978, null],
        ['cape-of-good-hope', 124_972, null],
        ['cape-of-good-hope', DAYS.first, 'event'],
        ['natal', DAYS.cape1978, null],
        ['natal', DAYS.first, 'event'],
        ['orange-free-state', DAYS.first, 'event'],
        ['transvaal', DAYS.first, 'event'],
      ]);
      expect(old.features.map(f => f.properties.endKind)).toEqual(
        Array(9).fill(null)
      );
      expect(today.features.map(f => f.properties.endKind)).toEqual(
        Array(11).fill(null)
      );
    });

    // BND-01
    it('gives each start the kind event, but a join of sources and a change of confidence only', () => {
      const { old, today, union } = versions();
      const inferred = (collection: Parameters<typeof starts>[0]) =>
        starts(collection).filter(([, , kind]) => kind === 'inferred');

      expect(inferred(union)).toEqual([]);
      expect(inferred(old)).toEqual([]);
      expect(inferred(today).toSorted()).toEqual(
        [
          ['eswatini', DAYS.union, 'inferred'],
          ['lesotho', DAYS.union, 'inferred'],
        ].toSorted()
      );
      expect(starts(today)).toContainEqual([
        'gauteng',
        DAYS.sixteenth,
        'event',
      ]);
      expect(starts(today)).toContainEqual([
        'north-west',
        DAYS.sixteenth,
        'event',
      ]);
      expect(starts(today)).toContainEqual(['gauteng', DAYS.twelfth, 'event']);
    });

    // BND-01
    it('writes the properties in key order', () => {
      expect(Object.keys(versions().union.features[0].properties)).toEqual([
        'cites',
        'confidence',
        'contested',
        'endKind',
        'level',
        'polity',
        'source',
        'startKind',
        'validFrom',
        'validTo',
      ]);
    });
  });

  it('stops when the source names differ from the expected Polities', () => {
    expect(() =>
      boundaryVersions(
        [...allProvinces().slice(1), province('Atlantis')],
        afrithProvinces(),
        unionProvinces(),
        changedShapes()
      )
    ).toThrow('missing [Eastern Cape], unexpected [Atlantis]');
    expect(() =>
      boundaryVersions(
        allProvinces(),
        [...afrithProvinces().slice(1), province('Transkei')],
        unionProvinces(),
        changedShapes()
      )
    ).toThrow(
      'afrith provinces-1994 names differ from AFRITH_1994_IDS: missing [Eastern Cape], unexpected [Transkei]'
    );
    expect(() =>
      boundaryVersions(
        allProvinces(),
        afrithProvinces(),
        [...unionProvinces().slice(1), province('Griqualand')],
        changedShapes()
      )
    ).toThrow(
      'afrith provinces-1910 names differ from UNION_IDS: missing [Cape of Good Hope], unexpected [Griqualand]'
    );
    expect(() =>
      boundaryVersions(
        allProvinces(),
        afrithProvinces(),
        unionProvinces(),
        changedShapes().slice(1)
      )
    ).toThrow('changed keys differ from CHANGES: missing [cape-1978]');
  });
});

describe('prepare', () => {
  let root: string;

  const outputs = (): Record<string, string | Uint8Array> => ({
    'changed.json': JSON.stringify({ features: changedShapes() }),
    'ne_10m_admin_1_states_provinces.json': JSON.stringify({
      features: allProvinces(),
    }),
    'ne_10m_coastline.json': new TextEncoder().encode('coast'),
    'ne_10m_land.json': 'land',
    'ne_10m_rivers_lake_centerlines.json': 'rivers',
    'provinces_1910.json': JSON.stringify({ features: unionProvinces() }),
    'provinces_1994.json': JSON.stringify({ features: afrithProvinces() }),
  });

  const deps = (output = outputs()): PrepareMapDataDeps => ({
    applyCommands: vi.fn(async () => output),
    download: vi.fn(async (url: string) => new TextEncoder().encode(url)),
    glyphRange: vi.fn(async (_font, start, end) =>
      new TextEncoder().encode(`${start}-${end}`)
    ),
  });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'prepare-'));
    mkdirSync(join(root, 'data/outlines'), { recursive: true });
    copyFileSync(MERAFONG_OUTLINE, join(root, MERAFONG_OUTLINE));
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('downloads the pinned data and writes every committed file', async () => {
    const fake = deps();

    await prepare(root, fake);

    const urls = vi.mocked(fake.download).mock.calls.map(([url]) => url);

    expect(urls).toHaveLength(20);
    expect(new Set(urls.map(url => new URL(url).host))).toEqual(
      new Set(['raw.githubusercontent.com'])
    );
    expect(urls[0]).toBe(
      'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/10m_physical/ne_10m_land.shp'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/10m_cultural/ne_10m_admin_1_states_provinces.dbf'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v4.1.0/10m_cultural/ne_10m_admin_1_states_provinces.shp'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/afrith/historical-boundary-data/fbdf94d8a561814510f5d62ec552d6d67f3488e6/provinces-1910.geojson'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/afrith/historical-boundary-data/fbdf94d8a561814510f5d62ec552d6d67f3488e6/provinces-1994.geojson'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/uswds/public-sans/v2.001/fonts/ttf/PublicSans-SemiBold.ttf'
    );
    expect(urls).toContain(
      'https://raw.githubusercontent.com/uswds/public-sans/v2.001/fonts/ttf/PublicSans-Italic.ttf'
    );

    const [commands, input] = vi.mocked(fake.applyCommands).mock.calls[0];

    expect(commands).toBe(buildCommands());
    expect(Object.keys(input)).toHaveLength(18);
    expect(typeof input['provinces_1910.geojson']).toBe('string');
    expect(typeof input['provinces_1994.geojson']).toBe('string');
    expect(
      JSON.parse(String(input['merafong.geojson'])).features.map(
        (f: { properties: { adm3_name: string } }) => f.properties.adm3_name
      )
    ).toEqual(['Merafong City']);
    expect(typeof input['ne_10m_admin_1_v4_1_0.dbf']).toBe('object');
    expect(typeof input['ne_10m_land.prj']).toBe('string');
    expect(typeof input['ne_10m_land.shp']).toBe('object');

    const read = (path: string) => readFileSync(join(root, path), 'utf8');

    expect(read('public/map/land.geojson')).toBe('land');
    expect(read('public/map/coastline.geojson')).toBe('coast');
    expect(read('public/map/rivers.geojson')).toBe('rivers');
    expect(read('public/glyphs/OFL.txt')).toContain(
      'public-sans/v2.001/OFL.txt'
    );
    expect(read('public/glyphs/Public Sans SemiBold/0-255.pbf')).toBe('0-255');
    expect(read('public/glyphs/Public Sans SemiBold/256-511.pbf')).toBe(
      '256-511'
    );
    // The area labels are italic (BND-10).
    expect(read('public/glyphs/Public Sans Italic/0-255.pbf')).toBe('0-255');
    expect(read('public/glyphs/Public Sans Italic/256-511.pbf')).toBe(
      '256-511'
    );
    expect(
      JSON.parse(read('data/boundaries/today.geojson')).features
    ).toHaveLength(11);
    expect(
      JSON.parse(read('data/boundaries/1910.geojson')).features
    ).toHaveLength(7);
    expect(
      JSON.parse(read('data/boundaries/1994.geojson')).features
    ).toHaveLength(9);
    expect(readdirSync(join(root, 'public/glyphs'))).toHaveLength(3);
  });

  it('fails clearly when mapshaper writes no output for a layer', async () => {
    const output = outputs();

    delete output['ne_10m_land.json'];

    await expect(prepare(root, deps(output))).rejects.toThrow(
      'mapshaper wrote no ne_10m_land.json'
    );
  });

  const expectStop = async (text: string, message: string) => {
    const path = join(root, 'outline.geojson');
    const fake = deps();

    writeFileSync(path, text);

    await expect(prepare(root, fake, 'outline.geojson')).rejects.toThrow(
      `${path}: ${message}`
    );
    expect(fake.download).not.toHaveBeenCalled();
  };

  // BND-06
  it.each([
    [0, []],
    [2, ['Merafong City', 'Merafong City']],
    [1, ['Rand West City']],
  ])(
    'stops on an outline of %i shapes %j, before a download',
    async (count, names) => {
      await expectStop(
        JSON.stringify({
          features: names.map(name => ({ properties: { adm3_name: name } })),
        }),
        `${count} shapes [${names}], not 1 "Merafong City"`
      );
    }
  );

  // BND-06
  it.each(['not JSON', '{ "type": "Feature" }'])(
    'stops on an outline file that holds %s, before a download',
    async text => {
      await expectStop(text, 'not a GeoJSON FeatureCollection');
    }
  );
});

describe('writeKinds', () => {
  let root: string;

  const bare = (key: string, value: unknown) =>
    key === 'startKind' || key === 'endKind' ? undefined : value;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'kinds-'));
    mkdirSync(join(root, 'data/boundaries'), { recursive: true });
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  const textOf = (
    made: ReturnType<typeof versions>,
    name: keyof typeof FILES,
    replacer?: typeof bare
  ) => `${JSON.stringify(made[name], replacer)}\n`;

  const writeAll = (
    made: ReturnType<typeof versions>,
    replacer?: typeof bare
  ) => {
    for (const [name, path] of Object.entries(FILES)) {
      writeFileSync(
        join(root, path),
        textOf(made, name as keyof typeof FILES, replacer)
      );
    }

    writeKinds(root);
  };

  // BND-01
  it('puts the kinds on the three files, in key order, and changes nothing else', () => {
    const made = versions();

    writeAll(made, bare);

    for (const [name, path] of Object.entries(FILES)) {
      expect(readFileSync(join(root, path), 'utf8')).toBe(
        textOf(made, name as keyof typeof FILES)
      );
    }
  });

  // BND-01
  it('writes the same files when it runs again', () => {
    const made = versions();

    writeAll(made);

    expect(readFileSync(join(root, FILES.today), 'utf8')).toBe(
      textOf(made, 'today')
    );
  });
});

describe('the HDX source row', () => {
  // NFR-08
  it('names the upload of 2026-12-18 and the outline, with the same credit', () => {
    const row = sources.sources.find(({ id }) => id === BOUNDARY_SOURCE_HDX);

    expect(row).toMatchObject({
      attribution: 'OCHA ROSEA, MDB 2016 (CC BY-IGO)',
      licence: 'CC BY-IGO',
      licenceLink: 'https://creativecommons.org/licenses/by/3.0/igo/',
    });
    for (const text of [
      '88ac22a2-113f-4e34-9859-bef1a9d068d9',
      'updated 2026-12-18',
      MERAFONG_OUTLINE,
      'downloads nothing from HDX',
    ]) {
      expect(row?.processing).toContain(text);
    }
  });
});

describe('the source rows of the provinces and neighbours', () => {
  const processing = (id: string) =>
    sources.sources.find(row => row.id === id)?.processing;

  // NFR-08, BND-05
  it('says that the start of Lesotho and eSwatini on 1910-05-31 is a change of source, and gives the first days of the provinces', () => {
    const text = processing(BOUNDARY_SOURCE);

    for (const part of [
      'Lesotho and eSwatini from 1910-05-31, high confidence',
      'a change of source',
      'No border moves on that day',
      'The Free State and the Western Cape from 1994-04-27',
      'The seven other provinces have high confidence from 2006-03-01',
      'Gauteng and North West have low confidence until 2009-04-03',
    ]) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain('low confidence until 1994-04-27');
  });

  // NFR-08
  it('gives only the Orange Free State to natural-earth-admin-1-v4, from 1910-05-31 to 1994-04-27', () => {
    const text = processing(BOUNDARY_SOURCE_1994);

    expect(text).toContain(
      'Only the Orange Free State is from this file: from 1910-05-31 to 1994-04-27'
    );
    expect(text).not.toContain('from 1994-04-27 to 2006-03-01');
  });

  // NFR-08
  it('does not say that the 1910 Lesotho and eSwatini differ from the shapes of today', () => {
    expect(processing(BOUNDARY_SOURCE_1910)).not.toContain(
      "differ slightly from today's"
    );
  });

  // NFR-08, BND-05
  it('gives afrith-provinces-1994 seven provinces, the judgment on Matatiele and the Act for the land north of the Pongola', () => {
    const text = processing(BOUNDARY_SOURCE_AFRITH_1994);

    for (const part of [
      'The seven provinces other than the Orange Free State and the Western Cape',
      "takes today's line where it touches the Western Cape",
      'Act 36 of 1978',
      'The session did not read the schedule of that Act',
      'The source is CCT 73/05, paragraphs 8 and 9, at pmg.org.za/docs/2007/070821mat2702.pdf',
      'Act 200 of 1993, Schedule 1, Part 1',
    ]) {
      expect(text).toContain(part);
    }
    expect(text).not.toContain('which stayed in the Cape');
  });
});

describe('cut', () => {
  const base = version(province('x').geometry, 'Gauteng', {
    confidence: 'high',
    source: BOUNDARY_SOURCE,
    validFrom: '1910-05-31',
    validTo: '2000-01-01',
  });
  const change = (validFrom: string, validTo: string) => ({
    end: toDay(validTo),
    feature: version(province('x').geometry, 'Gauteng', {
      confidence: 'low',
      source: BOUNDARY_SOURCE,
      validFrom,
      validTo,
    }),
  });

  it('ends the base where a change starts inside it', () => {
    const [before] = cut(base, [change('1950-01-01', '1960-01-01')]);

    expect(before.properties.validTo).toBe(toDay('1950-01-01'));
  });

  it('starts the base again on the end day of a change that starts with it', () => {
    const [after] = cut(base, [change('1910-05-31', '1960-01-01')]);

    expect(after.properties.validFrom).toBe(toDay('1960-01-01'));
  });

  it('takes changes that follow each other', () => {
    expect(
      cut(base, [
        change('1950-01-01', '1960-01-01'),
        change('1960-01-01', '2000-01-01'),
      ])
    ).toHaveLength(1);
  });

  it('throws when two changes inside the base overlap', () => {
    expect(() =>
      cut(base, [
        change('1950-01-01', '1970-01-01'),
        change('1960-01-01', '1980-01-01'),
      ])
    ).toThrow('the changes of gauteng overlap or pass its end');
  });

  it('throws when a change ends after the base', () => {
    expect(() => cut(base, [change('1950-01-01', '2010-01-01')])).toThrow(
      'the changes of gauteng overlap or pass its end'
    );
  });
});
