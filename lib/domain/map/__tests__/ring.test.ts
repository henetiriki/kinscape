import { describe, expect, it } from 'vitest';

import { dashArray, dashedRing } from '@ks/lib/domain/map/ring.mts';

const RING = { dashes: 14, radius: 13, width: 2 };

/** The x and y of each `M` and `L` point. */
const corners = (path: string) =>
  [...path.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map(
    ([, x, y]) => [Number(x), Number(y)] as const
  );

describe('dashedRing', () => {
  // PIN-10
  it('draws one closed shape for each dash', () => {
    const path = dashedRing(RING);

    expect(path.match(/M/g)).toHaveLength(14);
    expect(path.match(/Z/g)).toHaveLength(14);
  });

  it('keeps each corner between the inner and the outer edge of the ring', () => {
    const distances = corners(dashedRing(RING)).map(([x, y]) =>
      Math.hypot(x - 12, y - 12)
    );

    expect(Math.max(...distances)).toBeCloseTo(14, 2);
    expect(Math.min(...distances)).toBeCloseTo(12, 2);
  });

  it('draws the dash count that the token gives', () => {
    expect(dashedRing({ ...RING, dashes: 3 }).match(/M/g)).toHaveLength(3);
  });
});

// PIN-10
describe('dashArray', () => {
  it('gives the dash and the gap of one period of the ring, to one decimal', () => {
    expect(dashArray({ dashes: 14, radius: 10.5 })).toBe('2.8 1.9');
  });

  it('follows the dash count and the radius', () => {
    expect(dashArray({ dashes: 7, radius: 21 })).toBe('11.3 7.5');
  });
});
