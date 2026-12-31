import type * as TurfArea from '@turf/area';
import type * as Turf from '@turf/intersect';

import { area } from '@turf/area';
import { intersect } from '@turf/intersect';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Version } from '@ks/scripts/__tests__/types.ts';

import {
  asDay,
  goesOn,
  startsOf,
  toDay,
} from '@ks/lib/domain/boundaries/model.mts';
import {
  box,
  source,
  version,
} from '@ks/scripts/__tests__/boundary-fixture.ts';
import { makeRoot, removeRoot } from '@ks/scripts/__tests__/temp-root';
import { run, validateBoundaries } from '@ks/scripts/validate-boundaries.mts';
import { writeFixture } from '@ks/server/boundaries/__tests__/write-fixture.ts';

vi.mock('@turf/area', async importOriginal => {
  const original = await importOriginal<typeof TurfArea>();

  return { ...original, area: vi.fn(original.area) };
});

vi.mock('@turf/intersect', async importOriginal => {
  const original = await importOriginal<typeof Turf>();

  return { ...original, intersect: vi.fn(original.intersect) };
});

const D1950 = toDay('1950-01-01');

let root: string;

beforeEach(() => {
  root = makeRoot('validate-');
});

afterEach(() => {
  removeRoot(root);
});

describe('validateBoundaries', () => {
  const write = (name: string, content: unknown) =>
    writeFixture(root, name, content);

  /** One row for each known Polity, from its first version to its last end. */
  const spanEach = (
    versions: Version[],
    polities: string[],
    make: (polity: string) => object
  ) =>
    polities.flatMap(polity => {
      const own = versions
        .map(v => version(v).properties)
        .filter(row => row.polity === polity);

      if (own.length === 0) {
        return [];
      }

      const open = own.some(row => row.validTo === null);

      return [
        {
          ...make(polity),
          polity,
          validFrom: Math.min(...own.map(row => row.validFrom)),
          validTo: open ? null : Math.max(...own.map(row => row.validTo ?? 0)),
        },
      ];
    });

  /** A version with no `endKind` gets the value of the rule: `event` where no version of its Polity starts on its end, else `null`. */
  const withEndKinds = (versions: Version[]): Version[] => {
    const starts = startsOf(
      versions.map(v => ({
        polity: v.polity ?? 'p1',
        validFrom: asDay(v.validFrom ?? 0),
      }))
    );

    return versions.map(v => {
      const continues =
        v.validTo === undefined ||
        v.validTo === null ||
        goesOn(starts, v.polity ?? 'p1', asDay(v.validTo));

      return v.endKind === undefined
        ? { ...v, endKind: continues ? null : 'event' }
        : v;
    });
  };

  const setup = (
    versions: Version[],
    names?: unknown[],
    polities: string[] = ['p1', 'p2'],
    lists: { parents?: unknown[]; types?: unknown[] } = {}
  ) => {
    write('polities.json', {
      names:
        names ??
        spanEach(versions, polities, polity => ({ name: `Name of ${polity}` })),
      parents: lists.parents ?? [],
      polities: polities.map(id => ({ id })),
      types:
        lists.types ?? spanEach(versions, polities, () => ({ type: 'colony' })),
    });
    write('sources.json', { sources: [source] });

    return write('boundaries/a.geojson', {
      features: withEndKinds(versions).map(version),
      type: 'FeatureCollection',
    });
  };

  it('passes when the data folder does not exist or has no boundary files', () => {
    expect(validateBoundaries(join(root, 'missing'))).toEqual([]);
    expect(validateBoundaries(root)).toEqual([]);
  });

  // NFR-08, BND-07
  it('fails a cited source whose licence is not on the list', () => {
    setup([{}]);
    write('sources.json', { sources: [{ ...source, licence: 'ODbL 1.0' }] });

    expect(validateBoundaries(root)).toEqual([
      'Source "s1": licence "ODbL 1.0" is not on the list in scripts/validate-boundaries.mts',
    ]);
  });

  // BND-07
  it('passes each listed licence', () => {
    setup([{}]);

    for (const licence of ['Public domain', 'CC0-1.0', 'CC BY-IGO']) {
      write('sources.json', { sources: [{ ...source, licence }] });

      expect(validateBoundaries(root)).toEqual([]);
    }
  });

  // NFR-08, BND-07
  it('does not check the licence of a source that no version cites', () => {
    setup([{}]);
    write('sources.json', {
      sources: [source, { ...source, id: 's2', licence: 'ODbL 1.0' }],
    });

    expect(validateBoundaries(root)).toEqual([]);
  });

  // NFR-08
  it('checks the licence of a row only in cites against the second list', () => {
    setup([{ cites: ['s2'] }]);

    for (const licence of [
      'In copyright: cited for facts',
      'Open Parliament Licence v3.0',
      'CC0-1.0',
    ]) {
      write('sources.json', {
        sources: [source, { ...source, id: 's2', licence }],
      });

      expect(validateBoundaries(root)).toEqual([]);
    }

    write('sources.json', {
      sources: [source, { ...source, id: 's2', licence: 'ODbL 1.0' }],
    });

    expect(validateBoundaries(root)).toEqual([
      'Source "s2": licence "ODbL 1.0" is not on the list in scripts/validate-boundaries.mts',
    ]);
  });

  // NFR-08
  it('fails the source of a version with a licence of the second list only', () => {
    setup([{ cites: ['s2'] }]);
    write('sources.json', {
      sources: [
        { ...source, licence: 'In copyright: cited for facts' },
        { ...source, id: 's2', licence: 'In copyright: cited for facts' },
      ],
    });

    expect(validateBoundaries(root)).toEqual([
      'Source "s1": licence "In copyright: cited for facts" is not on the list in scripts/validate-boundaries.mts',
    ]);
  });

  // NFR-08
  it('fails a cited id that has no row, naming the version and the id', () => {
    const path = setup([{ cites: ['nope'] }], undefined, ['p1']);

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: unknown cited source "nope"`,
    ]);
  });

  // NFR-08
  it('fails a cited id that is the own source, naming the version and the id', () => {
    const path = setup([{ cites: ['s1'] }], undefined, ['p1']);

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: cites its own source "s1"`,
    ]);
  });

  // NFR-08
  it('fails a cited id that is listed twice, naming the version and the id', () => {
    const path = setup([{ cites: ['s2', 's2'] }], undefined, ['p1']);

    write('sources.json', { sources: [source, { ...source, id: 's2' }] });

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: cites "s2" twice`,
    ]);
  });

  it('passes versions that meet end to start', () => {
    setup([
      { validFrom: 0, validTo: 10 },
      { validFrom: 10, validTo: null },
    ]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('passes Polities that follow one another over the same area', () => {
    setup([
      { polity: 'p1', validFrom: 0, validTo: 10 },
      { polity: 'p2', validFrom: 10 },
    ]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('fails an unflagged overlap, naming both Polities and the date', () => {
    setup([
      { polity: 'p1', validFrom: D1950 },
      { coordinates: box(0.5, 0, 1.5, 1), polity: 'p2', validFrom: D1950 },
    ]);

    expect(validateBoundaries(root)).toEqual([
      'p1 and p2 overlap on 1950-01-01 and are not both contested',
    ]);
  });

  it('passes the same overlap when both are contested', () => {
    setup([
      { contested: true, polity: 'p1', validFrom: D1950 },
      {
        contested: true,
        coordinates: box(0.5, 0, 1.5, 1),
        polity: 'p2',
        validFrom: D1950,
      },
    ]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  describe('areas', () => {
    const typed = (type: string, from = 0, to: null | number = null) => [
      { polity: 'p1', type, validFrom: from, validTo: to },
    ];
    const area = { confidence: 'low', level: 'area' };

    // BND-07 (#1657 plan D5)
    it('fails an area version of high confidence, naming the version', () => {
      const path = setup([{ ...area, confidence: 'high' }], undefined, ['p1'], {
        types: typed('area'),
      });

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: an area has low confidence`,
      ]);
    });

    // BND-07 (#1662 plan D3)
    it('fails an area version of medium confidence at load, naming the file and the feature', () => {
      const path = setup(
        [{ ...area, confidence: 'medium' }],
        undefined,
        ['p1'],
        {
          types: typed('area'),
        }
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: features[0] (p1 from 1652-01-01) has invalid properties`,
      ]);
    });

    // BND-07
    it('fails an area version of a Polity of the type colony', () => {
      const path = setup([area], undefined, ['p1'], {
        types: typed('colony'),
      });

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: level area needs the type area on 1652-01-01`,
      ]);
    });

    // BND-07
    it('fails a polity version of a Polity of the type area', () => {
      const path = setup([{}], undefined, ['p1'], { types: typed('area') });

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: level polity needs a type other than area on 1652-01-01`,
      ]);
    });

    // BND-07
    it('names the first day on which the types differ', () => {
      const path = setup([area], undefined, ['p1'], {
        types: [...typed('area', 0, 12), ...typed('colony', 12)],
      });

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: level area needs the type area on 1652-01-13`,
      ]);
    });

    // BND-10
    it('passes two areas that overlap on one date', () => {
      setup(
        [
          { ...area, polity: 'p1' },
          { ...area, coordinates: box(0.5, 0, 1.5, 1), polity: 'p2' },
        ],
        undefined,
        ['p1', 'p2'],
        {
          types: [
            ...typed('area'),
            { polity: 'p2', type: 'area', validFrom: 0, validTo: null },
          ],
        }
      );

      expect(validateBoundaries(root)).toEqual([]);
    });
  });

  describe('districts', () => {
    const district = { level: 'district', polity: 'd1' };
    const row = (polity: string, type: string, to: null | number = null) => ({
      polity,
      type,
      validFrom: 0,
      validTo: to,
    });
    const under = (parent: string, from = 0, to: null | number = null) => ({
      child: 'd1',
      parent,
      validFrom: from,
      validTo: to,
    });
    const lists = (
      parents: unknown[] = [under('p1')],
      types: unknown[] = [row('p1', 'colony'), row('d1', 'district')]
    ) => ({ parents, types });
    const names = ['p1', 'd1', 'p2'].map(polity => ({
      name: `Name of ${polity}`,
      polity,
      validFrom: 0,
      validTo: null,
    }));
    const setupDistricts = (
      versions: Version[],
      listed: ReturnType<typeof lists> = lists(),
      polities = ['p1', 'd1']
    ) =>
      setup(
        versions,
        names.filter(({ polity }) => polities.includes(polity)),
        polities,
        listed
      );

    // BND-07
    it('fails a district version of a Polity of the type colony', () => {
      const path = setupDistricts(
        [{ coordinates: box(0, 0, 2, 2) }, district],
        lists(undefined, [row('p1', 'colony'), row('d1', 'colony')])
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: level district needs the type district on 1652-01-01`,
      ]);
    });

    // BND-07
    it('fails a polity version of a Polity of the type district', () => {
      const path = setupDistricts(
        [{ coordinates: box(0, 0, 2, 2) }, district],
        lists(undefined, [row('p1', 'district'), row('d1', 'district')])
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: level polity needs a type other than district on 1652-01-01`,
      ]);
    });

    // BND-03
    it('fails a district with no parent on a day of its version', () => {
      const path = setupDistricts(
        [
          { coordinates: box(0, 0, 2, 2) },
          { ...district, validFrom: 0, validTo: 30 },
        ],
        lists([under('p1', 0, 10)])
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: district with no parent on 1652-01-11`,
      ]);
    });

    // BND-03
    it('fails a district with no parent row at all, and a parent with no version at all', () => {
      const path = setupDistricts([district], lists([]));

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: district with no parent on 1652-01-01`,
      ]);

      setupDistricts([district]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: parent p1 has no Boundary version on 1652-01-01`,
      ]);
    });

    // BND-07
    it('passes a district inside its parent', () => {
      setupDistricts([{ coordinates: box(0, 0, 2, 2) }, district]);

      expect(validateBoundaries(root)).toEqual([]);
    });

    // BND-07
    it('fails a district that sticks out of its parent by more than 1 km²', () => {
      const path = setupDistricts([
        { coordinates: box(0.5, 0, 2, 2) },
        district,
      ]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: outside p1 by more than 1 km² on 1652-01-01`,
      ]);
    });

    // BND-07
    it('passes a district that sticks out of its parent by less than 1 km²', () => {
      setupDistricts([{ coordinates: box(0.00001, 0, 2, 2) }, district]);

      expect(validateBoundaries(root)).toEqual([]);
    });

    // BND-03
    it('fails on the day that the parent shrinks until the district is outside', () => {
      const path = setupDistricts([
        { coordinates: box(0, 0, 2, 2), validTo: 10 },
        { coordinates: box(0, 0, 0.5, 2), validFrom: 10 },
        district,
      ]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: outside p1 by more than 1 km² on 1652-01-11`,
      ]);
    });

    // BND-07
    it('fails a parent with no Boundary version of the level polity on a day', () => {
      const path = setupDistricts([
        { coordinates: box(0, 0, 2, 2), validTo: 10 },
        { ...district, validFrom: 0, validTo: 30 },
      ]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: parent p1 has no Boundary version on 1652-01-11`,
      ]);
    });

    // BND-03
    it('compares a district with each of two parents on its own days', () => {
      const versions = (second: unknown) => [
        { coordinates: box(0, 0, 2, 2), validTo: 10 },
        { coordinates: second, polity: 'p2', validFrom: 10 },
        district,
      ];
      const listed = lists(
        [under('p1', 0, 10), under('p2', 10)],
        [row('p1', 'colony'), row('p2', 'colony'), row('d1', 'district')]
      );
      const path = setupDistricts(versions(box(0, 0, 2, 2)), listed, [
        'p1',
        'p2',
        'd1',
      ]);

      expect(validateBoundaries(root)).toEqual([]);

      setupDistricts(versions(box(5, 5, 6, 6)), listed, ['p1', 'p2', 'd1']);

      expect(validateBoundaries(root)).toEqual([
        `${path}: d1 from 1652-01-01: outside p2 by more than 1 km² on 1652-01-11`,
      ]);
    });
  });

  it('fails when only one of the overlapping features is contested', () => {
    setup([
      { contested: true, polity: 'p1' },
      { coordinates: box(0.5, 0, 1.5, 1), polity: 'p2' },
    ]);

    expect(validateBoundaries(root)).toHaveLength(1);
  });

  it('passes Polities that only share an edge', () => {
    setup([{ polity: 'p1' }, { coordinates: box(1, 0, 2, 1), polity: 'p2' }]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('passes an overlap under the tolerance', () => {
    setup([
      { polity: 'p1' },
      { coordinates: box(0.99999, 0, 2, 1), polity: 'p2' },
    ]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('passes Polities whose bounding boxes miss each other', () => {
    setup([{ polity: 'p1' }, { coordinates: box(5, 5, 6, 6), polity: 'p2' }]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('passes Polities whose bounding boxes meet but shapes do not', () => {
    const a = [
      [
        [
          [0, 0],
          [2, 0],
          [0, 2],
          [0, 0],
        ],
      ],
    ];
    const b = [
      [
        [
          [2, 2],
          [2, 1.5],
          [1.5, 2],
          [2, 2],
        ],
      ],
    ];

    setup([
      { coordinates: a, polity: 'p1' },
      { coordinates: b, polity: 'p2' },
    ]);

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('ignores overlaps between different levels', () => {
    setup(
      [{ polity: 'p1' }, { level: 'district', polity: 'p2' }],
      undefined,
      undefined,
      {
        parents: [{ child: 'p2', parent: 'p1', validFrom: 0, validTo: null }],
        types: [
          { polity: 'p1', type: 'colony', validFrom: 0, validTo: null },
          { polity: 'p2', type: 'district', validFrom: 0, validTo: null },
        ],
      }
    );

    expect(validateBoundaries(root)).toEqual([]);
  });

  // BND-07
  it('passes a Polity that ends and comes back', () => {
    const [a, b, c, d] = [
      '1852-01-17',
      '1877-04-12',
      '1881-08-03',
      '1900-09-01',
    ].map(toDay);

    setup(
      [
        { validFrom: a, validTo: b },
        { validFrom: c, validTo: d },
      ],
      [
        { name: 'Old', polity: 'p1', validFrom: a, validTo: b },
        { name: 'New', polity: 'p1', validFrom: c, validTo: d },
      ]
    );

    expect(validateBoundaries(root)).toEqual([]);
  });

  // BND-07
  it('passes a gap in Boundary versions under one name', () => {
    setup(
      [
        { validFrom: 0, validTo: 10 },
        { validFrom: 20, validTo: null },
      ],
      [{ name: 'N', polity: 'p1', validFrom: 0, validTo: null }]
    );

    expect(validateBoundaries(root)).toEqual([]);
  });

  // BND-07
  it('fails overlapping Boundary versions of one Polity', () => {
    setup([
      { validFrom: 0, validTo: 10 },
      { validFrom: 9, validTo: null },
    ]);

    expect(validateBoundaries(root)).toEqual([
      'Boundary versions for p1 overlap on 1652-01-10',
    ]);
  });

  // BND-07
  it('fails a Boundary version on a day that no name covers', () => {
    const path = setup(
      [{ validFrom: 0, validTo: 30 }],
      [
        { name: 'Old', polity: 'p1', validFrom: 0, validTo: 10 },
        { name: 'New', polity: 'p1', validFrom: 12, validTo: 30 },
      ]
    );

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: no name on 1652-01-11`,
    ]);
  });

  // BND-07
  it('fails a Boundary version of a Polity with no name', () => {
    const path = setup([{ validFrom: 0, validTo: 30 }], []);

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: no name on 1652-01-01`,
    ]);
  });

  it('fails a self-intersecting polygon', () => {
    const path = setup([
      {
        coordinates: [
          [
            [
              [0, 0],
              [1, 1],
              [1, 0],
              [0, 1],
              [0, 0],
            ],
          ],
        ],
      },
    ]);

    expect(validateBoundaries(root)).toEqual([
      `${path}: p1 from 1652-01-01: invalid geometry`,
    ]);
  });

  it('fails geometry that cannot be read as polygons', () => {
    setup([{ coordinates: [null] }]);

    expect(validateBoundaries(root)).toEqual([
      expect.stringContaining('invalid geometry'),
    ]);
  });

  it('fails an unknown Polity', () => {
    setup([{ polity: 'ghost' }]);

    expect(validateBoundaries(root)).toEqual([
      expect.stringContaining('ghost from 1652-01-01: unknown Polity'),
    ]);
  });

  it('fails an unknown source', () => {
    setup([{ source: 'nope' }]);

    expect(validateBoundaries(root)).toEqual([
      expect.stringContaining('unknown source "nope"'),
    ]);
  });

  it('fails valid-from that is not before valid-to', () => {
    setup(
      [{ validFrom: 5, validTo: 5 }],
      [{ name: 'N', polity: 'p1', validFrom: 9, validTo: 3 }],
      undefined,
      { types: [] }
    );

    expect(validateBoundaries(root)).toEqual([
      'Boundary version p1 from 1652-01-06: valid-from must be before valid-to',
      'Name p1 from 1652-01-10: valid-from must be before valid-to',
    ]);
  });

  describe('start kinds', () => {
    // BND-01
    it.each([undefined, 'guess'])(
      'fails a version with the start kind %s, naming the Polity and the day',
      startKind => {
        setup([{}]);
        const { properties, ...rest } = version({});
        const path = write('boundaries/a.geojson', {
          features: [{ ...rest, properties: { ...properties, startKind } }],
          type: 'FeatureCollection',
        });

        expect(validateBoundaries(root)).toEqual([
          `${path}: features[0] (p1 from 1652-01-01) has invalid properties`,
        ]);
      }
    );
  });

  describe('end kinds', () => {
    // BND-01
    it('fails a version that ends where no version of its Polity starts, with no end kind', () => {
      const path = setup([{ endKind: null, validFrom: 0, validTo: 10 }]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: needs an end kind: no version of p1 starts on 1652-01-11`,
      ]);
    });

    // BND-01
    it('fails a version that has an end kind where a version of its Polity starts', () => {
      const path = setup([
        { endKind: 'event', validFrom: 0, validTo: 10 },
        { validFrom: 10 },
      ]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: end kind must be null: p1 goes on from 1652-01-11`,
      ]);
    });

    // BND-01
    it('fails a version with no end that has an end kind', () => {
      const path = setup([{ endKind: 'record' }]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: end kind must be null: the version has no end`,
      ]);
    });

    // BND-01
    it.each(['event', 'record', 'inferred', 'unknown'])(
      'passes an end with the end kind %s',
      endKind => {
        setup([{ endKind, validFrom: 0, validTo: 10 }]);

        expect(validateBoundaries(root)).toEqual([]);
      }
    );

    // BND-01
    it('does not take the start of another Polity for the start of this one', () => {
      const path = setup([
        { endKind: null, polity: 'p1', validFrom: 0, validTo: 10 },
        { polity: 'p2', validFrom: 10 },
      ]);

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: needs an end kind: no version of p1 starts on 1652-01-11`,
      ]);
    });

    // BND-01
    it('looks for the next version in every file', () => {
      setup(
        [{ endKind: null, validFrom: 0, validTo: 10 }],
        [{ name: 'N', polity: 'p1', validFrom: 0, validTo: null }],
        ['p1'],
        {
          types: [
            { polity: 'p1', type: 'colony', validFrom: 0, validTo: null },
          ],
        }
      );
      write('boundaries/b.geojson', {
        features: [version({ validFrom: 10 })],
        type: 'FeatureCollection',
      });

      expect(validateBoundaries(root)).toEqual([]);
    });
  });

  it('passes a name history that meets end to start', () => {
    setup(
      [],
      [
        { name: 'Old', polity: 'p1', validFrom: 0, validTo: 10 },
        { name: 'New', polity: 'p1', validFrom: 10, validTo: null },
      ]
    );

    expect(validateBoundaries(root)).toEqual([]);
  });

  // BND-07
  it('passes a gap in a name history of a Polity with no Boundary version', () => {
    setup(
      [],
      [
        { name: 'Old', polity: 'p1', validFrom: 0, validTo: 10 },
        { name: 'New', polity: 'p1', validFrom: 12, validTo: null },
      ]
    );

    expect(validateBoundaries(root)).toEqual([]);
  });

  it('fails an overlap in a name history', () => {
    setup(
      [],
      [
        { name: 'Old', polity: 'p1', validFrom: 0, validTo: null },
        { name: 'New', polity: 'p1', validFrom: 12, validTo: null },
      ]
    );

    expect(validateBoundaries(root)).toEqual([
      'Names for p1 overlap on 1652-01-13',
    ]);
  });

  it('fails a name for an unknown Polity', () => {
    setup([], [{ name: 'N', polity: 'ghost', validFrom: 0, validTo: null }]);

    expect(validateBoundaries(root)).toEqual([
      'Name "N": unknown Polity ghost',
    ]);
  });

  describe('types and parents', () => {
    const row = (polity: string, type: string, from = 0, to?: number) => ({
      polity,
      type,
      validFrom: from,
      validTo: to ?? null,
    });

    const parent = (child: string, of: string, from = 0, to?: number) => ({
      child,
      parent: of,
      validFrom: from,
      validTo: to ?? null,
    });

    const named = (...polities: string[]) =>
      polities.map(polity => ({
        name: `Name of ${polity}`,
        polity,
        validFrom: 0,
        validTo: null,
      }));

    // BND-07
    it('fails a type row or a parent row of an unknown Polity', () => {
      setup([], named('p1'), ['p1'], {
        parents: [parent('ghost', 'p1'), parent('p1', 'spook')],
        types: [row('ghost', 'colony')],
      });

      expect(validateBoundaries(root)).toEqual([
        'Type "colony" from 1652-01-01: unknown Polity ghost',
        'Parent of ghost from 1652-01-01: unknown Polity ghost',
        'Parent of p1 from 1652-01-01: unknown Polity spook',
      ]);
    });

    // BND-07
    it('fails a type row or a parent row whose valid-from is not before valid-to', () => {
      setup([], named('p1', 'p2'), ['p1', 'p2'], {
        parents: [parent('p1', 'p2', 9, 3)],
        types: [row('p1', 'colony', 9, 3)],
      });

      expect(validateBoundaries(root)).toEqual([
        'Type p1 from 1652-01-10: valid-from must be before valid-to',
        'Parent p1 from 1652-01-10: valid-from must be before valid-to',
      ]);
    });

    // BND-07
    it('fails two types of one Polity on one day', () => {
      setup([], undefined, ['p1'], {
        types: [row('p1', 'colony'), row('p1', 'country', 12)],
      });

      expect(validateBoundaries(root)).toEqual([
        'Types for p1 overlap on 1652-01-13',
      ]);
    });

    // BND-07
    it('fails two parents of one Polity on one day', () => {
      setup([], named('p2', 'p3'), ['p1', 'p2', 'p3'], {
        parents: [parent('p1', 'p2'), parent('p1', 'p3', 12)],
      });

      expect(validateBoundaries(root)).toEqual([
        'Parents for p1 overlap on 1652-01-13',
      ]);
    });

    // BND-07
    it('fails a loop of parents once, naming a Polity and the first day', () => {
      setup([], named('p1', 'p2', 'p3', 'p4'), ['p1', 'p2', 'p3', 'p4'], {
        parents: [
          parent('p1', 'p2'),
          parent('p2', 'p1'),
          parent('p3', 'p4', 5),
        ],
      });

      expect(validateBoundaries(root)).toEqual([
        'Parents of p1 form a loop on 1652-01-01',
      ]);
    });

    // BND-07
    it('fails a Polity that is its own parent', () => {
      setup([], named('p1'), ['p1'], { parents: [parent('p1', 'p1', 5)] });

      expect(validateBoundaries(root)).toEqual([
        'Parents of p1 form a loop on 1652-01-06',
      ]);
    });

    // BND-07
    it('fails a loop that starts on a later day', () => {
      setup([], named('p1', 'p2'), ['p1', 'p2'], {
        parents: [parent('p1', 'p2'), parent('p2', 'p1', 5)],
      });

      expect(validateBoundaries(root)).toEqual([
        'Parents of p1 form a loop on 1652-01-06',
      ]);
    });

    // BND-07
    it('fails a parent with no name on a day of its parent row', () => {
      setup(
        [],
        [{ name: 'N', polity: 'p2', validFrom: 0, validTo: 10 }],
        ['p1', 'p2'],
        { parents: [parent('p1', 'p2')] }
      );

      expect(validateBoundaries(root)).toEqual([
        'Parent of p1 from 1652-01-01: p2 has no name on 1652-01-11',
      ]);
    });

    // BND-07
    it('fails a parent that has no name at all', () => {
      setup([], [], ['p1', 'p2'], { parents: [parent('p1', 'p2', 3)] });

      expect(validateBoundaries(root)).toEqual([
        'Parent of p1 from 1652-01-04: p2 has no name on 1652-01-04',
      ]);
    });

    // BND-07
    it('fails a Polity with a Boundary version and no type', () => {
      const path = setup(
        [{ validFrom: 0, validTo: 30 }],
        undefined,
        undefined,
        {
          types: [row('p1', 'colony', 0, 10)],
        }
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: no type on 1652-01-11`,
      ]);
    });

    // BND-07
    it('fails a province with a Boundary version and no parent', () => {
      const path = setup(
        [{ validFrom: 0, validTo: 30 }],
        [...named('p1'), ...named('p2')],
        undefined,
        {
          parents: [parent('p1', 'p2', 0, 10)],
          types: [row('p1', 'province')],
        }
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: province with no parent on 1652-01-11`,
      ]);
    });

    // BND-07
    it('looks for the parent of a province only on the days of its province type', () => {
      const path = setup(
        [{ validFrom: 0, validTo: 30 }],
        undefined,
        undefined,
        {
          types: [row('p1', 'colony', 0, 5), row('p1', 'province', 5, 20)],
        }
      );

      expect(validateBoundaries(root)).toEqual([
        `${path}: p1 from 1652-01-01: no type on 1652-01-21`,
        `${path}: p1 from 1652-01-01: province with no parent on 1652-01-06`,
      ]);
    });

    // BND-07
    it('passes types and parents that cover each Boundary version', () => {
      setup(
        [{ validFrom: 0, validTo: 10 }],
        [...named('p2'), ...named('p1')],
        undefined,
        {
          parents: [parent('p1', 'p2')],
          types: [row('p1', 'province', 0, 20), row('p1', 'country', 20)],
        }
      );

      expect(validateBoundaries(root)).toEqual([]);
    });

    // BND-07
    it('ignores a province row that starts after a Boundary version ends', () => {
      setup([{ validFrom: 0, validTo: 10 }], undefined, undefined, {
        types: [row('p1', 'colony', 0, 10), row('p1', 'province', 10)],
      });

      expect(validateBoundaries(root)).toEqual([]);
    });
  });

  // BND-07
  it('lists Polity pairs that overlap in the order of their first versions in the file', () => {
    setup(
      [
        { coordinates: box(10, 10, 11, 11), polity: 'p3', validFrom: 200 },
        {
          coordinates: box(10.5, 10, 11.5, 11),
          polity: 'p4',
          validFrom: 200,
        },
        { polity: 'p1', validFrom: 100 },
        { coordinates: box(0.5, 0, 1.5, 1), polity: 'p2', validFrom: 100 },
      ],
      undefined,
      ['p1', 'p2', 'p3', 'p4']
    );

    expect(validateBoundaries(root)).toEqual([
      'p3 and p4 overlap on 1652-07-19 and are not both contested',
      'p1 and p2 overlap on 1652-04-10 and are not both contested',
    ]);
  });

  // BND-07
  it('intersects each pair of geometries once', () => {
    const near = box(0.5, 0, 1.5, 1);

    setup(
      [
        { polity: 'p1', validFrom: 0, validTo: 10 },
        { polity: 'p1', validFrom: 10 },
        { coordinates: near, polity: 'p2', validFrom: 0, validTo: 10 },
        { coordinates: near, polity: 'p2', validFrom: 10 },
        { coordinates: box(50, 50, 51, 51), polity: 'p3' },
      ],
      undefined,
      ['p1', 'p2', 'p3']
    );
    vi.mocked(intersect).mockClear();

    expect(validateBoundaries(root)).toEqual([
      'p1 and p2 overlap on 1652-01-01 and are not both contested',
    ]);
    expect(intersect).toHaveBeenCalledTimes(1);
  });

  // BND-07
  it('adds the areas of a Polity pair in the order of the file, not of the sweep', () => {
    const tiny = 5e-11;

    setup(
      [
        {
          coordinates: box(0, 0, 1, 3),
          polity: 'p1',
          validFrom: 20,
          validTo: 30,
        },
        {
          coordinates: box(0, 0, 1, 1),
          polity: 'p1',
          validFrom: 0,
          validTo: 10,
        },
        {
          coordinates: box(0, 0, 1, 2),
          polity: 'p1',
          validFrom: 10,
          validTo: 20,
        },
        {
          coordinates: box(0, 0, 1, 4),
          polity: 'p2',
          validFrom: 5,
          validTo: 25,
        },
      ],
      undefined,
      ['p1', 'p2']
    );
    // The sweep asks for the areas in time order. The tolerance is 1e6: the sum
    // 1e6 + tiny + tiny stays 1e6, and tiny + tiny + 1e6 rises above it.
    vi.mocked(area)
      .mockReturnValueOnce(tiny)
      .mockReturnValueOnce(tiny)
      .mockReturnValueOnce(1_000_000);

    expect(validateBoundaries(root)).toEqual([]);
  });

  // BND-07
  it('gives the time of each check to a callback, in order', () => {
    setup([{}]);

    const seen: string[] = [];

    validateBoundaries(root, (name, ms) => {
      expect(ms).toBeGreaterThanOrEqual(0);
      seen.push(name);
    });

    expect(seen[0]).toBe('geometry');
    expect(seen.at(-1)).toBe('districts-inside');
    expect(seen.at(-2)).toBe('overlaps');
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('reports loader errors', () => {
    const path = write('boundaries/bad.geojson', { type: 'Feature' });

    expect(validateBoundaries(root)).toEqual([
      `${path}: type must be "FeatureCollection"`,
    ]);
  });
});

describe('run', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 0 and prints nothing when valid', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(run(root)).toBe(0);
    expect(error).not.toHaveBeenCalled();
  });

  it('returns 1 and prints each error when invalid', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    writeFileSync(join(root, 'polities.json'), '{ nope');

    expect(run(root)).toBe(1);
    expect(error).toHaveBeenCalledWith(
      `${join(root, 'polities.json')}: not valid JSON`
    );
  });
});
