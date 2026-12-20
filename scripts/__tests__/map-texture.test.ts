import { readFileSync, statSync } from 'node:fs';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';

import {
  textureFilter,
  TILE,
  tileSvg,
  toAlphaTile,
} from '@ks/scripts/map-texture.mts';

const BOARD = readFileSync('design/canvas/project/Map.dc.html', 'utf8');
const FILE = 'public/map/land-texture.png';

describe('textureFilter', () => {
  it('reads the attributes of the texture filter of the Map board', () => {
    expect(textureFilter(BOARD)).toEqual({
      azimuth: '315',
      baseFrequency: '0.011',
      diffuseConstant: '1.1',
      elevation: '38',
      lightingColour: '#ffffff',
      numOctaves: '5',
      seed: '11',
      surfaceScale: '4',
    });
  });

  it('stops when the board has no texture filter', () => {
    expect(() => textureFilter('<svg></svg>')).toThrow(/no filter/);
  });

  it('stops when the filter lacks an attribute', () => {
    expect(() =>
      textureFilter('<filter id="texture"><feTurbulence/></filter>')
    ).toThrow(/no azimuth/);
  });
});

describe('tileSvg', () => {
  const svg = tileSvg(textureFilter(BOARD));

  it('is 3 × 3 tiles at the scale of the desktop board', () => {
    expect(svg).toContain(`width="${TILE * 3}" height="${TILE * 3}"`);
    expect(svg).toContain('viewBox="0 0 1706.666');
  });

  it('stitches one tile, repeats it, then lights it', () => {
    expect(svg).toMatch(/stitchTiles="stitch"/);
    expect(svg.indexOf('feTurbulence')).toBeLessThan(svg.indexOf('feTile'));
    expect(svg.indexOf('feTile')).toBeLessThan(
      svg.indexOf('feDiffuseLighting')
    );
    expect(svg).toContain('baseFrequency="0.011"');
    expect(svg).toContain('stitchTiles="stitch" x="0" y="0"');
  });
});

describe('toAlphaTile', () => {
  it('makes each pixel black with the alpha 255 minus its grey value', () => {
    const picture = new PNG({ height: 1, width: 2 });

    picture.data.set([200, 200, 200, 255, 55, 55, 55, 255]);

    const out = PNG.sync.read(toAlphaTile(picture), { skipRescale: true });

    expect([...out.data]).toEqual([0, 0, 0, 55, 0, 0, 0, 200]);
  });
});

describe('the committed tile', () => {
  // Read inside each test, so a missing file fails the tile tests only.
  const tile = () => PNG.sync.read(readFileSync(FILE));
  const steps = (across: boolean) => {
    const picture = tile();
    const alpha = (x: number, y: number) =>
      picture.data[(y * picture.width + x) * 4 + 3] as number;
    const inner: number[] = [];
    const edge: number[] = [];

    for (let a = 0; a < TILE; a++) {
      for (let b = 0; b < TILE - 1; b++) {
        inner.push(
          Math.abs(
            across
              ? alpha(b, a) - alpha(b + 1, a)
              : alpha(a, b) - alpha(a, b + 1)
          )
        );
      }

      edge.push(
        Math.abs(
          across
            ? alpha(TILE - 1, a) - alpha(0, a)
            : alpha(a, TILE - 1) - alpha(a, 0)
        )
      );
    }

    // A spread of every inner step overflows the stack.
    const largest = (values: number[]) =>
      values.reduce((most, value) => Math.max(most, value), 0);

    return { edge: largest(edge), inner: largest(inner) };
  };
  /** The mean alpha of each row, or of each column. */
  const means = (across: boolean) => {
    const picture = tile();
    const line = Array.from({ length: TILE }, (_, a) => a);

    return line.map(
      a =>
        line.reduce((sum, b) => {
          const [x, y] = across ? [a, b] : [b, a];

          return (
            sum + (picture.data[(y * picture.width + x) * 4 + 3] as number)
          );
        }, 0) / TILE
    );
  };

  it('is 512 × 512 px', () => {
    const { height, width } = tile();

    expect([width, height]).toEqual([TILE, TILE]);
  });

  // NFR-02
  it('is at most 150 KB', () => {
    expect(statSync(FILE).size).toBeLessThanOrEqual(150 * 1024);
  });

  it('has the left edge next to the right edge and the top edge next to the bottom edge', () => {
    for (const across of [true, false]) {
      const { edge, inner } = steps(across);

      expect(edge).toBeLessThanOrEqual(inner);
    }
  });

  // A line along the edges shows as a grid on the land, though the two edges meet.
  it('has no line along its edges', () => {
    for (const across of [true, false]) {
      const all = means(across);
      const inner = all.slice(1, -1);

      for (const edge of [all[0] as number, all[TILE - 1] as number]) {
        expect(edge).toBeGreaterThanOrEqual(Math.min(...inner));
        expect(edge).toBeLessThanOrEqual(Math.max(...inner));
      }
    }
  });
});
