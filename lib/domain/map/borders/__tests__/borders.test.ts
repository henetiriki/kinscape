import { describe, expect, it } from 'vitest';

import type { BoundaryVersion, Day } from '@ks/lib/domain/boundaries/types.ts';

import {
  borderLines,
  chainsOf,
  edgesOn,
  periodsOf,
} from '@ks/lib/domain/map/borders/borders.mts';

const square = (x: number, y = 0, size = 1): number[][] => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
  [x, y],
];

const version = (
  ring: number[][],
  validFrom = 0,
  validTo: null | number = null,
  confidence: 'high' | 'low' = 'low'
): BoundaryVersion =>
  ({
    confidence,
    contested: false,
    file: 'x.geojson',
    geometry: { coordinates: [[ring]], type: 'MultiPolygon' },
    level: 'polity',
    polity: 'p',
    source: 's',
    validFrom: validFrom as Day,
    validTo: validTo as Day | null,
  }) satisfies BoundaryVersion;

const lengths = (lines: ReturnType<typeof borderLines>): number[] =>
  lines.map(({ geometry }) => geometry.coordinates.length - 1).sort();

// BND-05
describe('periodsOf', () => {
  it('bounds a period by each two dates that follow each other, and ends the last at null', () => {
    expect(
      periodsOf([version(square(0), 0, 5), version(square(2), 3, null)])
    ).toEqual([
      { from: 0, to: 3 },
      { from: 3, to: 5 },
      { from: 5, to: null },
    ]);
  });
});

// BND-05
describe('edgesOn', () => {
  it('holds a shared edge once with both owners, and skips an edge of no length', () => {
    const a = version(square(0));
    const b = version([...square(1), [1, 0]]);
    const edges = edgesOn([a, b]);

    expect(edges.size).toBe(7);
    expect(
      [...edges.values()].filter(({ owners }) => owners.size === 2)
    ).toHaveLength(1);
  });
});

// BND-05
describe('chainsOf', () => {
  it('has no chain for no edge', () => {
    expect(chainsOf([])).toEqual([]);
  });
});

// BND-05
describe('borderLines', () => {
  it('draws a shared edge once, and ends lines where three edges meet', () => {
    const lines = borderLines([version(square(0)), version(square(1))], []);

    expect(lengths(lines)).toEqual([1, 3, 3]);
    expect(lines.every(({ properties }) => properties.kind === 'border')).toBe(
      true
    );
  });

  it('draws no line on the coast', () => {
    const coast = [
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
    ];
    const lines = borderLines([version(square(0)), version(square(1))], coast);

    expect(lengths(lines)).toEqual([1, 2, 2]);
  });

  it('draws a closed ring as one line', () => {
    const lines = borderLines([version(square(0))], []);

    expect(lines).toHaveLength(1);
    expect(lines[0].geometry.coordinates).toHaveLength(5);
    expect(lines[0].geometry.coordinates[0]).toEqual(
      lines[0].geometry.coordinates[4]
    );
  });

  it('keeps one line for a closed ring over a change of owner with the other winding', () => {
    const lines = borderLines(
      [version(square(0), 0, 5), version([...square(0)].reverse(), 5, null)],
      []
    );

    expect(lines).toHaveLength(1);
    expect(lines[0].properties).toMatchObject({ validFrom: 0, validTo: null });
  });

  it('is solid if one owner has high confidence, else dashed', () => {
    const lines = borderLines(
      [version(square(0)), version(square(1), 0, null, 'high')],
      []
    );
    const styles = lines
      .map(({ geometry, properties }) => [
        properties.confidence,
        geometry.coordinates.length - 1,
      ])
      .sort();

    // The high ring of the second Polity holds the shared edge. The low line of the first ends at it.
    expect(styles).toEqual([
      ['high', 4],
      ['low', 3],
    ]);
  });

  it('keeps one line over a change in part', () => {
    const lines = borderLines(
      [version(square(10)), version(square(0), 0, 5), version(square(1), 3)],
      []
    );
    const far = lines.filter(
      ({ geometry }) => geometry.coordinates[0][0] >= 10
    );

    expect(far).toHaveLength(1);
    expect(far[0].properties).toMatchObject({ validFrom: 0, validTo: null });
    expect(lines.some(({ properties }) => properties.validFrom === 3)).toBe(
      true
    );
  });

  it('starts a new line after a period with no chain', () => {
    const lines = borderLines(
      [version(square(0), 0, 2), version(square(0), 4, 6)],
      []
    );

    expect(
      lines.map(({ properties }) => [properties.validFrom, properties.validTo])
    ).toEqual([
      [0, 2],
      [4, 6],
    ]);
  });

  it('has no line for no version', () => {
    expect(borderLines([], [])).toEqual([]);
  });
});
