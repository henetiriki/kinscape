import { describe, expect, it } from 'vitest';

import { centreOf } from '@ks/e2e/view';
import {
  FIRST_VIEW,
  inMaxBounds,
  OCEAN_POINT,
  OCEAN_ZOOM,
} from '@ks/lib/domain/map/view.mts';
import { mercatorY } from '@ks/lib/domain/map/zoom.mts';

// PIN-10
describe('OCEAN_POINT', () => {
  it('is 16.5° east and 34.5° south, as longitude and latitude', () => {
    expect(OCEAN_POINT).toEqual([16.5, -34.5]);
  });

  it('lies inside MAX_BOUNDS', () => {
    const [longitude, latitude] = OCEAN_POINT;

    expect(inMaxBounds({ latitude, longitude })).toBe(true);
  });
});

// PIN-10
describe('OCEAN_ZOOM', () => {
  it('is 6, so the Cape coast shows beside the group', () => {
    expect(OCEAN_ZOOM).toBe(6);
  });
});

// EXP-04
describe('inMaxBounds', () => {
  it('holds a point inside the box and on its edge', () => {
    expect(inMaxBounds({ latitude: -33.9, longitude: 18.4 })).toBe(true);
    expect(inMaxBounds({ latitude: -42, longitude: 8 })).toBe(true);
    expect(inMaxBounds({ latitude: -14, longitude: 42 })).toBe(true);
  });

  it('refuses a point past each edge', () => {
    expect(inMaxBounds({ latitude: -33, longitude: 7.9 })).toBe(false);
    expect(inMaxBounds({ latitude: -33, longitude: 42.1 })).toBe(false);
    expect(inMaxBounds({ latitude: -42.1, longitude: 18 })).toBe(false);
    expect(inMaxBounds({ latitude: -13.9, longitude: 18 })).toBe(false);
  });
});

// MAP-01
describe('centreOf', () => {
  it('gives the middle longitude', () => {
    expect(centreOf(FIRST_VIEW)[0]).toBe(24.75);
  });

  it('gives the latitude whose Mercator y is midway between the edges', () => {
    const [, latitude] = centreOf(FIRST_VIEW);

    expect(mercatorY(latitude)).toBeCloseTo(
      (mercatorY(-35.5) + mercatorY(-21.5)) / 2,
      10
    );
  });

  it('gives the equator for bounds that are symmetric about it', () => {
    expect(
      centreOf([
        [-10, -20],
        [30, 20],
      ])
    ).toEqual([10, 0]);
  });
});
