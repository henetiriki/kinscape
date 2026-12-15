import type { Shot } from '#ks/lib/design/types.ts';

/** One raster thread: several threads can tile a page in a different order on each run, which changes the image bytes. */
export const LAUNCH_ARGS = ['--num-raster-threads=1'];

/** The map style phone board is a long page; every other phone file is one screen. */
const PHONE_BOARD = 'map-style-phone';

/** A phone on its side: as wide as a phone is tall. */
const LANDSCAPE = new Set(['map-phone-landscape']);

/** Boards taller than one screen. */
const FULL_PAGE = new Set([
  'draft-inferred-pin',
  'draft-pin-row-no-place',
  'fuzzy-date-readings',
  'map-style',
]);

/** Phone screens and the tall boards each have their own size. */
export const shotFor = (name: string): Shot => {
  if (LANDSCAPE.has(name)) {
    return { fullPage: false, height: 392, scale: 2, width: 844 };
  }

  if (name.includes('phone')) {
    return {
      fullPage: name === PHONE_BOARD,
      height: 844,
      scale: 2,
      width: 392,
    };
  }

  if (FULL_PAGE.has(name)) {
    return { fullPage: true, height: 900, scale: 1, width: 1440 };
  }

  return { fullPage: false, height: 900, scale: 1, width: 1440 };
};
