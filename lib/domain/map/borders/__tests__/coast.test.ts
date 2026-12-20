import { describe, expect, it } from 'vitest';

import {
  COAST_KM,
  coastIndex,
  edgeKey,
  isCoast,
} from '@ks/lib/domain/map/borders/coast.mts';

// The coast runs along the equator from x 0 to x 1. One degree is about 111 km there.
const index = () =>
  coastIndex([
    [
      [0, 0],
      [1, 0],
    ],
    [
      [5, 5],
      [5, 5],
    ],
  ]);

// BND-05
describe('edgeKey', () => {
  it('is the same for both directions', () => {
    expect(edgeKey([0, 1], [2, 3])).toBe(edgeKey([2, 3], [0, 1]));
  });
});

// BND-05
describe('isCoast', () => {
  it('is true if both ends are coastline points, whoever owns the edge', () => {
    expect(isCoast(index(), [0, 0], [1, 0], 2)).toBe(true);
  });

  it('is false for an edge with two owners that is only near the coast', () => {
    expect(isCoast(index(), [0.2, 0.001], [0.4, 0.001], 2)).toBe(false);
  });

  it('is true for an edge of one owner within the distance at both ends and the middle', () => {
    expect(isCoast(index(), [0.2, 0.001], [0.4, 0.001], 1)).toBe(true);
  });

  it('is false if one end is further than the distance', () => {
    expect(isCoast(index(), [0.2, 0.001], [0.4, 0.05], 1)).toBe(false);
  });

  it('is false if only the middle is further than the distance', () => {
    const bent = coastIndex([
      [
        [0, 0],
        [0.1, 0],
      ],
      [
        [0.3, 0],
        [0.4, 0],
      ],
    ]);

    expect(isCoast(bent, [0.05, 0.001], [0.35, 0.001], 1)).toBe(false);
  });

  it('keeps the limit at COAST_KM', () => {
    const degrees = COAST_KM / 111.2;

    expect(
      isCoast(index(), [0.2, degrees * 0.99], [0.4, degrees * 0.99], 1)
    ).toBe(true);
    expect(
      isCoast(index(), [0.2, degrees * 1.02], [0.4, degrees * 1.02], 1)
    ).toBe(false);
  });

  it('measures the distance to the end of a segment', () => {
    expect(isCoast(index(), [1.005, 0], [1.006, 0], 1)).toBe(true);
    expect(isCoast(index(), [1.1, 0], [1.2, 0], 1)).toBe(false);
  });

  it('reads a segment of no length', () => {
    expect(isCoast(index(), [5, 5.001], [5, 5.002], 1)).toBe(true);
  });

  it('answers the same on the second call', () => {
    const coast = index();

    expect(isCoast(coast, [0.2, 0.001], [0.4, 0.001], 1)).toBe(true);
    expect(isCoast(coast, [0.4, 0.001], [0.2, 0.001], 1)).toBe(true);
    expect(coast.near.size).toBe(1);
  });
});
