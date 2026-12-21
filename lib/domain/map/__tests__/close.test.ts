import { describe, expect, it } from 'vitest';

import {
  CLOSE_PX,
  closeGroups,
  splitZoom,
  worldPoint,
} from '@ks/lib/domain/map/close.mts';
import { MAX_ZOOM } from '@ks/lib/domain/map/view.mts';

const ZOOM = 5;

/** A point on the equator, `px` px east of the origin at `ZOOM`. */
const east = (key: string, px: number, count = 1) => ({
  count,
  key,
  position: [(360 * px) / (512 * 2 ** ZOOM), 0] as [number, number],
});

const keysOf = (zoom: number, ...points: ReturnType<typeof east>[]) =>
  closeGroups(points, zoom)
    .map(group => group.keys.toSorted())
    .toSorted();

// EXP-08
describe('worldPoint', () => {
  it('puts the origin in the middle of the world', () => {
    const [x, y] = worldPoint([0, 0]);

    expect(x).toBeCloseTo(256, 9);
    expect(y).toBeCloseTo(256, 9);
  });

  it('grows east and shrinks north', () => {
    const [x, y] = worldPoint([90, 45]);

    expect(x).toBeCloseTo(384, 9);
    expect(y).toBeLessThan(256);
  });
});

// EXP-08
describe('closeGroups', () => {
  it('has a 40px threshold', () => {
    expect(CLOSE_PX).toBe(40);
  });

  it('joins two points 39px apart and keeps two points 40px apart', () => {
    expect(keysOf(ZOOM, east('a', 0), east('b', 39))).toEqual([['a', 'b']]);
    expect(keysOf(ZOOM, east('a', 0), east('b', 40))).toEqual([['a'], ['b']]);
  });

  it('seeds a group from the first free point and takes the points near it only', () => {
    // b and c are each 30px from a, but 60px from each other: a seeds, then both join.
    expect(keysOf(ZOOM, east('a', 30), east('b', 0), east('c', 60))).toEqual([
      ['a', 'b', 'c'],
    ]);
    // a is first and free, so it takes b (39px); c is 78px from a and stays free.
    expect(keysOf(ZOOM, east('a', 0), east('b', 39), east('c', 78))).toEqual([
      ['a', 'b'],
      ['c'],
    ]);
  });

  it('joins groups that are closer than 40px after the first pass', () => {
    // a takes b (39px) but not c (40px). The middle of a and b is then 20.5px from c.
    const groups = keysOf(ZOOM, east('a', 0), east('b', 39), east('c', 40));

    expect(groups).toEqual([['a', 'b', 'c']]);
  });

  it('puts the middle at the mean of the Pin points', () => {
    const [group] = closeGroups([east('a', 0, 3), east('b', 30, 1)], ZOOM);
    const [x] = worldPoint(group.middle);

    expect(group.count).toBe(4);
    expect(x * 2 ** ZOOM - worldPoint([0, 0])[0] * 2 ** ZOOM).toBeCloseTo(
      7.5,
      3
    );
  });

  it('leaves no two groups closer than 40px', () => {
    const points = Array.from({ length: 60 }, (_, index) =>
      east(`p${index}`, index * 13)
    );
    const groups = closeGroups(points, ZOOM);

    for (const [index, one] of groups.entries()) {
      for (const other of groups.slice(index + 1)) {
        const [x1] = worldPoint(one.middle);
        const [x2] = worldPoint(other.middle);

        expect(Math.abs(x1 - x2) * 2 ** ZOOM).toBeGreaterThanOrEqual(40 - 1e-6);
      }
    }

    expect(groups.reduce((sum, { count }) => sum + count, 0)).toBe(60);
  });

  it('gives no group for no points', () => {
    expect(closeGroups([], ZOOM)).toEqual([]);
  });
});

// EXP-08
describe('splitZoom', () => {
  it('gives the first zoom at which the group has two parts', () => {
    const zoom = splitZoom([east('a', 0), east('b', 30)], ZOOM);

    // 30px at ZOOM reach 40px at ZOOM + log2(40 / 30).
    expect(zoom).toBeGreaterThan(ZOOM + Math.log2(40 / 30) - 1e-9);
    expect(zoom).toBeLessThan(ZOOM + Math.log2(40 / 30) + 0.06);
  });

  it('stops where one Pin and a marker of two show', () => {
    const points = [east('a', 0), east('b', 5), east('c', 35)];
    const zoom = splitZoom(points, ZOOM);

    expect(
      closeGroups(points, zoom)
        .map(({ count }) => count)
        .toSorted()
    ).toEqual([1, 2]);
  });

  it('gives the closest zoom for points that never split', () => {
    expect(
      splitZoom(
        [
          { count: 1, key: 'a', position: [0, 0] },
          { count: 1, key: 'b', position: [0, 0] },
        ],
        ZOOM
      )
    ).toBe(MAX_ZOOM);
  });
});
