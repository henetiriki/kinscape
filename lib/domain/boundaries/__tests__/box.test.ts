import { describe, expect, it } from 'vitest';

import { boxOf } from '@ks/lib/domain/boundaries/box.mts';

describe('boxOf', () => {
  // BND-07
  it('gives the west, south, east and north of all polygons', () => {
    const polygon = (w: number, s: number, e: number, n: number) => [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ];

    expect(boxOf([polygon(0, -2, 3, 1), polygon(10, 4, 12.5, 6)])).toEqual([
      0, -2, 12.5, 6,
    ]);
  });

  it('gives an empty box for no polygon', () => {
    expect(boxOf([])).toEqual([Infinity, Infinity, -Infinity, -Infinity]);
  });
});
