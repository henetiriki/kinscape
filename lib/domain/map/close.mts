import { MAX_ZOOM } from '#ks/lib/domain/map/view.mts';
import { mercatorY, WORLD_PX } from '#ks/lib/domain/map/zoom.mts';

/** Two Pins that are closer than this many px overlap on the map (EXP-08, the `Map-style` board). */
export const CLOSE_PX = 40;

/** A step of `splitZoom`, in zoom levels. */
const ZOOM_STEP = 0.05;

/**
 * A distance of exactly `CLOSE_PX` stays apart. A float error of 1e-9px in the round trip through
 * longitude must not join two points that are 40px apart.
 */
const EDGE = 1e-9;

/** Places that overlap: the keys of the Places, the Pins they hold, and the mean of the Pin points. */
export type CloseGroup = {
  count: number;
  keys: string[];
  middle: [number, number];
};

/** A Place that shows Pins: how many, and where, as longitude and latitude. */
export type ClosePoint = {
  count: number;
  key: string;
  position: [number, number];
};

/** A group in px of the world at zoom 0, before it joins others. */
type Item = { count: number; keys: string[]; x: number; y: number };

/** The position as px of the zoom-0 world, 512px wide. A zoom `z` scales it by `2 ** z`. */
export const worldPoint = ([longitude, latitude]: [number, number]): [
  number,
  number,
] => [
  ((longitude + 180) / 360) * WORLD_PX,
  ((1 - mercatorY(latitude) / Math.PI) / 2) * WORLD_PX,
];

const fromWorld = (x: number, y: number): [number, number] => [
  (x / WORLD_PX) * 360 - 180,
  ((2 * Math.atan(Math.exp(Math.PI * (1 - (2 * y) / WORLD_PX))) - Math.PI / 2) *
    180) /
    Math.PI,
];

/** One pass: each free item takes in the free items that are closer than `CLOSE_PX`. A grid of cells makes the pass linear. */
const seedPass = (items: Item[], zoom: number): Item[] => {
  const scale = 2 ** zoom;
  const limit = (CLOSE_PX - EDGE) ** 2;
  const cell = (value: number) => Math.floor((value * scale) / CLOSE_PX);
  const grid = new Map<string, number[]>();

  for (const [index, { x, y }] of items.entries()) {
    const key = `${cell(x)},${cell(y)}`;

    grid.set(key, [...(grid.get(key) ?? []), index]);
  }

  const taken = new Set<number>();
  const groups: Item[] = [];

  for (const [index, seed] of items.entries()) {
    if (taken.has(index)) continue;

    taken.add(index);

    const members = [seed];

    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (const other of grid.get(
          `${cell(seed.x) + dx},${cell(seed.y) + dy}`
        ) ?? []) {
          const near = items[other];

          if (
            !taken.has(other) &&
            ((near.x - seed.x) * scale) ** 2 +
              ((near.y - seed.y) * scale) ** 2 <
              limit
          ) {
            taken.add(other);
            members.push(near);
          }
        }
      }
    }

    groups.push(merge(members));
  }

  return groups;
};

/** The group of `members`: each Pin counts once, so the middle is the mean weighted by the Pin counts (EXP-08). */
const merge = (members: Item[]): Item => {
  const count = members.reduce((sum, item) => sum + item.count, 0);

  return {
    count,
    keys: members.flatMap(({ keys }) => keys),
    x: members.reduce((sum, item) => sum + item.x * item.count, 0) / count,
    y: members.reduce((sum, item) => sum + item.y * item.count, 0) / count,
  };
};

/**
 * The groups of Places that overlap at `zoom`: seed groups, and then the groups whose middles are
 * closer than `CLOSE_PX` join, until no two are (EXP-08).
 */
export const closeGroups = (
  points: ClosePoint[],
  zoom: number
): CloseGroup[] => {
  let items: Item[] = points.map(({ count, key, position }) => {
    const [x, y] = worldPoint(position);

    return { count, keys: [key], x, y };
  });
  let before = Infinity;

  while (items.length < before) {
    before = items.length;
    items = seedPass(items, zoom);
  }

  return items.map(({ count, keys, x, y }) => ({
    count,
    keys,
    middle: fromWorld(x, y),
  }));
};

/**
 * The first zoom above `zoom`, in steps of 0.05, at which the Places of one group form two groups
 * or more. If they never do, the closest zoom (EXP-08).
 */
export const splitZoom = (points: ClosePoint[], zoom: number): number => {
  for (let at = zoom + ZOOM_STEP; at < MAX_ZOOM; at += ZOOM_STEP) {
    if (closeGroups(points, at).length > 1) return at;
  }

  return MAX_ZOOM;
};
