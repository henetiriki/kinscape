// Writes public/map/land-texture.png: the tile of the paper texture on the land. The filter comes
// from the Map board. Run it with `scripts/ci-container.sh map:texture`, so the pinned Chromium
// draws the noise and the bytes stay the same.
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

import { launch } from '#ks/scripts/design-shots.mts';

/** The side of the tile in px. MapLibre takes a `fill-pattern` image up to 512 px. */
export const TILE = 512;
/** The tile repeats 3 × 3 in the SVG, so the lighting has no edge in the centre tile. */
const REPEAT = 3;
/** The board draws 1600 user units on 1440 px. */
const BOARD_UNITS = 1600;
const BOARD_PX = 1440;

export type TextureFilter = {
  azimuth: string;
  baseFrequency: string;
  diffuseConstant: string;
  elevation: string;
  lightingColour: string;
  numOctaves: string;
  seed: string;
  surfaceScale: string;
};

const attribute = (block: string, name: string): string => {
  const found = new RegExp(`\\s${name}="([^"]*)"`).exec(block);

  if (!found) throw new Error(`The texture filter has no ${name}.`);

  return found[1] as string;
};

/** Reads the attributes of `<filter id="texture">` from the HTML of the Map board. */
export const textureFilter = (html: string): TextureFilter => {
  const block = /<filter id="texture"[\s\S]*?<\/filter>/.exec(html)?.[0];

  if (!block) throw new Error('The board has no filter with the id texture.');

  return {
    azimuth: attribute(block, 'azimuth'),
    baseFrequency: attribute(block, 'baseFrequency'),
    diffuseConstant: attribute(block, 'diffuseConstant'),
    elevation: attribute(block, 'elevation'),
    lightingColour: attribute(block, 'lighting-color'),
    numOctaves: attribute(block, 'numOctaves'),
    seed: attribute(block, 'seed'),
    surfaceScale: attribute(block, 'surfaceScale'),
  };
};

/** An SVG of `REPEAT × TILE` px on a side, at the scale of the desktop board. */
export const tileSvg = (filter: TextureFilter): string => {
  const side = TILE * REPEAT;
  const units = (side * BOARD_UNITS) / BOARD_PX;
  const tile = units / REPEAT;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${units} ${units}">`,
    `<filter id="t" filterUnits="userSpaceOnUse" x="0" y="0" width="${units}" height="${units}">`,
    `<feTurbulence type="fractalNoise" baseFrequency="${filter.baseFrequency}" numOctaves="${filter.numOctaves}" seed="${filter.seed}" stitchTiles="stitch" x="${tile}" y="${tile}" width="${tile}" height="${tile}" result="noise"/>`,
    `<feTile in="noise" result="tiled"/>`,
    `<feDiffuseLighting in="tiled" surfaceScale="${filter.surfaceScale}" lighting-color="${filter.lightingColour}" diffuseConstant="${filter.diffuseConstant}"><feDistantLight azimuth="${filter.azimuth}" elevation="${filter.elevation}"/></feDiffuseLighting>`,
    `</filter>`,
    `<rect width="${units}" height="${units}" filter="url(#t)"/>`,
    `</svg>`,
  ].join('');
};

/**
 * Turns an RGBA picture into black with the alpha `255 − L`, where `L` is the red channel. At the
 * layer opacity, this gives the result of the `multiply` blend of the board.
 */
export const toAlphaTile = (picture: PNG): Buffer => {
  const out = new PNG({ height: picture.height, width: picture.width });

  for (let at = 0; at < picture.data.length; at += 4) {
    out.data[at + 3] = 255 - (picture.data[at] as number);
  }

  return PNG.sync.write(out, { colorType: 4, inputColorType: 6 });
};

/* v8 ignore start -- launches Chromium; only runs when invoked directly */
if (import.meta.main) {
  const { chromium } = await import('@playwright/test');
  const filter = textureFilter(
    readFileSync('design/canvas/project/Map.dc.html', 'utf8')
  );
  const browser = await launch(chromium);

  try {
    const page = await browser.newPage({
      viewport: { height: TILE * REPEAT, width: TILE * REPEAT },
    });

    await page.setContent(`<body style="margin:0">${tileSvg(filter)}</body>`);

    const shot = await page.screenshot({
      clip: { height: TILE, width: TILE, x: TILE, y: TILE },
      type: 'png',
    });

    writeFileSync(
      'public/map/land-texture.png',
      toAlphaTile(PNG.sync.read(shot))
    );
  } finally {
    await browser.close();
  }
}
/* v8 ignore stop */
