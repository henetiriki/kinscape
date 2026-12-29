import { describe, expect, it } from 'vitest';

import { map } from '@ks/design/tokens.generated.ts';
import { hatchImage } from '@ks/lib/domain/map/hatch.mts';

const alphaAt = (
  { data, width }: ReturnType<typeof hatchImage>,
  x: number,
  y: number
) => data[(y * width + x) * 4 + 3];

describe('hatchImage', () => {
  // BND-04
  it.each([
    [1, 13],
    [2, 25],
  ])('has a whole-pixel side at ratio %i: %i', (ratio, side) => {
    const tile = hatchImage(map.hatch, ratio);

    expect([tile.width, tile.height, tile.data.length]).toEqual([
      side,
      side,
      side * side * 4,
    ]);
  });

  // BND-04
  it.each([1, 2])(
    'draws a stripe 3 CSS px wide at ratio %i: a row holds 3 × √2 px of stripe',
    ratio => {
      const tile = hatchImage({ ...map.hatch, opacity: 1 }, ratio);
      const row = Array.from(
        { length: tile.width },
        (_, x) => alphaAt(tile, x, 0) / 255
      );
      const covered = row.reduce((sum, alpha) => sum + alpha, 0);

      expect(covered).toBeCloseTo(3 * Math.SQRT2 * ratio, 0);
      expect(Math.max(...row)).toBe(1);
      expect(Math.min(...row)).toBe(0);
    }
  );

  // BND-04
  it.each([1, 2])(
    'joins two tiles with no seam at ratio %i: a pixel equals the one down and right, across the edge',
    ratio => {
      const tile = hatchImage(map.hatch, ratio);

      for (let y = 0; y < tile.height; y++) {
        for (let x = 0; x < tile.width; x++) {
          expect(alphaAt(tile, x, y)).toBe(
            alphaAt(tile, (x + 1) % tile.width, (y + 1) % tile.height)
          );
        }
      }
    }
  );

  // BND-04
  it('runs the stripes from the top left to the bottom right, as the Legend swatch does', () => {
    const tile = hatchImage({ ...map.hatch, opacity: 1 }, 2);
    const brightest = (y: number) =>
      Array.from({ length: tile.width }, (_, x) => alphaAt(tile, x, y)).indexOf(
        255
      );

    // The centre of a stripe moves one pixel to the right for each row down.
    expect((brightest(1) - brightest(0) + tile.width) % tile.width).toBe(1);
  });

  // BND-04
  it('takes the colour and the opacity of the token', () => {
    const tile = hatchImage(map.hatch, 1);
    const opaque = tile.data.findIndex(
      (_, at) => at % 4 === 3 && tile.data[at] > 0
    );

    expect([...tile.data.slice(opaque - 3, opaque)]).toEqual([139, 74, 28]);
    expect(Math.max(...tile.data.filter((_, at) => at % 4 === 3))).toBe(
      Math.round(map.hatch.opacity * 255)
    );
  });
});
