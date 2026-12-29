import type { Locator } from '@playwright/test';

type Rect = { height: number; width: number; x: number; y: number };

/** Whether two boxes share no area. */
export const apart = (a: Rect, b: Rect) =>
  a.x + a.width <= b.x ||
  b.x + b.width <= a.x ||
  a.y + a.height <= b.y ||
  b.y + b.height <= a.y;

/** The bounding box of an element. It throws on an element with no box, and names it. */
export const box = async (locator: Locator) => {
  const found = await locator.boundingBox();

  if (!found) throw new Error(`No box for ${locator.toString()}`);

  return found;
};
