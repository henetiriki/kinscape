import type { Locator } from '@playwright/test';

/** The bounding box of an element. It throws on an element with no box, and names it. */
export const box = async (locator: Locator) => {
  const found = await locator.boundingBox();

  if (!found) throw new Error(`No box for ${locator.toString()}`);

  return found;
};
