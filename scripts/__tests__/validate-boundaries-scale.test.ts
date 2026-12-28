import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { BoundaryData } from '@ks/lib/domain/boundaries/types.ts';

import {
  box,
  source,
  version,
} from '@ks/scripts/__tests__/boundary-fixture.ts';
import {
  measure,
  offsetOf,
  scaleData,
  stepOf,
} from '@ks/scripts/validate-boundaries-scale.mts';
import { writeFixture } from '@ks/server/boundaries/__tests__/write-fixture.ts';
import { loadBoundaryData } from '@ks/server/boundaries/load.mts';

const { data } = loadBoundaryData('data');

describe('stepOf', () => {
  // BND-07
  it('is more than the width of the data', () => {
    const [first] = data.boundaries;
    const wide: BoundaryData = {
      ...data,
      boundaries: [box(0, 0, 3, 1), box(10, 0, 12.5, 1)].map(coordinates => ({
        ...first,
        geometry: { ...first.geometry, coordinates },
      })),
    };

    expect(stepOf(wide)).toBe(14);
  });
});

describe('offsetOf', () => {
  // BND-07
  it('moves copies east and west, each by the step', () => {
    expect([1, 2, 3, 4].map(copy => offsetOf(copy, 20))).toEqual([
      20, -20, 40, -40,
    ]);
  });
});

describe('scaleData', () => {
  // BND-07
  it('makes exactly the requested count of versions', () => {
    for (const count of [data.boundaries.length, 600, 1640]) {
      expect(scaleData(data, count).boundaries).toHaveLength(count);
    }
  });

  // BND-07
  it('keeps the first copy as it is and gives each later copy a suffix and a new place', () => {
    const scaled = scaleData(data, data.boundaries.length * 2);
    const [first] = data.boundaries;
    const second = scaled.boundaries[data.boundaries.length];

    expect(scaled.boundaries[0]).toEqual(first);
    expect(second.polity).toBe(`${first.polity}~1`);
    expect(second.geometry.coordinates[0][0][0][0]).toBe(
      first.geometry.coordinates[0][0][0][0] + stepOf(data)
    );
    expect(scaled.polities.map(row => row.id)).toContain(
      `${data.polities[0].id}~1`
    );
    expect(scaled.names).toHaveLength(data.names.length * 2);
    expect(scaled.types).toHaveLength(data.types.length * 2);
    expect(scaled.parents).toHaveLength(data.parents.length * 2);
  });
});

describe('measure', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'scale-'));
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  // BND-07
  it('reports the count, each check, the total and no error for copies of valid data', () => {
    writeFixture(root, 'polities.json', {
      names: [{ name: 'N', polity: 'p1', validFrom: 0, validTo: null }],
      parents: [],
      polities: [{ id: 'p1' }],
      types: [{ polity: 'p1', type: 'colony', validFrom: 0, validTo: null }],
    });
    writeFixture(root, 'sources.json', { sources: [source] });
    writeFixture(root, 'boundaries/a.geojson', {
      features: [version({})],
      type: 'FeatureCollection',
    });

    const lines = measure(3, root);

    expect(lines[0]).toBe('3 versions');
    expect(lines).toEqual(
      expect.arrayContaining([expect.stringMatching(/^overlaps +\d+ ms$/)])
    );
    expect(lines.at(-1)).toMatch(/^errors +0$/);
  });
});
