import type { Shot } from '#ks/lib/design/types.ts';

/** One raster thread: several threads can tile a page in a different order on each run, which changes the image bytes. */
export const LAUNCH_ARGS = ['--num-raster-threads=1'];

/**
 * Prepares a snapshot page for a screenshot. Chromium keeps the text position of a `<select>` that
 * it calculated before the font loaded, so the text sits 1px high. The function waits for the fonts.
 * Then it makes Chromium calculate each `<select>` again. `page.evaluate` runs it in the page, so it
 * uses no import.
 */
export const settleSnapshot = async (): Promise<void> => {
  // The first layout asks for the fonts. Without it, `ready` can resolve before a font loads.
  document.body.getBoundingClientRect();
  await document.fonts.ready;

  for (const select of document.querySelectorAll('select')) {
    const { display } = select.style;

    select.style.display = 'none';
    select.getBoundingClientRect();
    select.style.display = display;
  }
};

/** Throws if a name of `names` is no snapshot of `all`. */
export const checkNames = (names: string[], all: string[]): void => {
  const unknown = names.filter(name => !all.includes(name));

  if (unknown.length > 0) {
    throw new Error(`No snapshot named: ${unknown.join(', ')}`);
  }
};

/** The map style phone board is a long page; every other phone file is one screen. */
const PHONE_BOARD = 'map-style-phone';

/** A phone on its side: as wide as a phone is tall. */
const LANDSCAPE = new Set(['map-phone-landscape']);

/** Boards taller than one screen. */
const FULL_PAGE = new Set(['fuzzy-date-readings', 'map-style']);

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
