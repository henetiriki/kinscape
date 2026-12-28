import type { Box, Coordinates } from '#ks/lib/domain/boundaries/types.ts';

/** A loop, not `Math.min(...points)`: a spread of a big polygon can overflow the stack. */
export const boxOf = (coordinates: Coordinates): Box => {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity];

  for (const [x, y] of coordinates.flat(2)) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }

  return box;
};
