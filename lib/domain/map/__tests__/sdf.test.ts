import { describe, expect, it } from 'vitest';

import { alphaToSdf, squaredDistances } from '@ks/lib/domain/map/sdf.mts';

// PIN-03: the Event glyphs are SDF icons, so a halo can be drawn around each.
describe('squaredDistances', () => {
  it('gives the squared distance to the nearest target in a row', () => {
    expect([
      ...squaredDistances([false, false, true, false, false], 5, 1),
    ]).toEqual([4, 1, 0, 1, 4]);
  });

  it('measures a diagonal in both axes', () => {
    const targets = [
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ];

    expect([...squaredDistances(targets, 3, 3)]).toEqual([
      2, 1, 2, 1, 0, 1, 2, 1, 2,
    ]);
  });

  it('measures an image that is wider than it is high', () => {
    const targets = [true, false, false, false, false, false, false, false];

    expect([...squaredDistances(targets, 4, 2)]).toEqual([
      0, 1, 4, 9, 1, 2, 5, 10,
    ]);
  });

  it('measures an image that is higher than it is wide', () => {
    const targets = [true, false, false, false, false, false];

    expect([...squaredDistances(targets, 2, 3)]).toEqual([0, 1, 1, 2, 4, 5]);
  });

  it('picks the nearer of two targets', () => {
    expect([
      ...squaredDistances([true, false, false, false, false, true], 6, 1),
    ]).toEqual([0, 1, 4, 4, 1, 0]);
  });

  it('measures a column of three pixels with a target in the middle row of a 4 x 3 image', () => {
    const targets = [...'011110011010'].map(bit => bit === '1');

    expect([...squaredDistances(targets, 4, 3)]).toEqual([
      1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1,
    ]);
  });

  it('gives a very large value when there is no target', () => {
    expect(squaredDistances([false, false], 2, 1)[0]).toBeGreaterThan(1e10);
  });
});

describe('alphaToSdf', () => {
  // A 3 x 3 solid square in the middle of a 9 x 9 image.
  const alpha = Uint8Array.from({ length: 81 }, (_, index) => {
    const x = index % 9;
    const y = Math.floor(index / 9);

    return x >= 3 && x <= 5 && y >= 3 && y <= 5 ? 255 : 0;
  });
  const sdf = alphaToSdf(alpha, 9, 9, 4);
  const at = (x: number, y: number) => sdf[y * 9 + x];

  it('puts the edge near 0.75 of the range, which MapLibre reads', () => {
    expect(at(3, 4)).toBeGreaterThan(191);
    expect(at(2, 4)).toBeLessThan(191);
  });

  it('rises toward the inside and falls to 0 outside the radius', () => {
    expect(at(4, 4)).toBeGreaterThan(at(3, 4));
    expect(at(2, 4)).toBeGreaterThan(at(1, 4));
    expect(at(0, 0)).toBe(0);
  });

  it('keeps the size of the image', () => {
    expect(sdf).toHaveLength(81);
  });

  it('gives exact bytes for one solid pixel in a 5 x 5 image, with radius 4', () => {
    const one = Uint8Array.from({ length: 25 }, (_, index) =>
      index === 12 ? 255 : 0
    );

    expect([...alphaToSdf(one, 5, 5, 4)]).toEqual([
      43, 81, 96, 81, 43, 81, 133, 159, 133, 81, 96, 159, 223, 159, 96, 81, 133,
      159, 133, 81, 43, 81, 96, 81, 43,
    ]);
  });

  it('treats an alpha of 127 as outside and 128 as inside', () => {
    expect([...alphaToSdf([127, 128, 127], 3, 1, 4)]).toEqual([159, 223, 159]);
  });

  it('gives 255 for an image that is all solid and 0 for one that is empty', () => {
    expect([...alphaToSdf([255, 255, 255, 255], 2, 2, 4)]).toEqual([
      255, 255, 255, 255,
    ]);
    expect([...alphaToSdf([0, 0, 0, 0], 2, 2, 4)]).toEqual([0, 0, 0, 0]);
  });
});
