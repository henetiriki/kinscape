import type { Hatch } from '#ks/lib/domain/map/types.ts';

/** The RGBA pixels of a square tile, as `addImage` takes them. */
export type HatchTile = {
  data: Uint8ClampedArray;
  height: number;
  width: number;
};

/**
 * The tile of the hatch of a contested area (#1771 plan D4): stripes at 45°, running from the top
 * left to the bottom right, as the Legend swatch draws them. `stripe` is the width across the
 * stripes and `period` the gap from one stripe to the next, both in CSS px.
 *
 * The side is the period times √2, at the device `ratio`, rounded to a whole pixel. Along a row the
 * pattern then repeats each side, so two tiles join with no seam. The stripes are about 3px wide
 * and 9px apart across the stripes. The opacity of the hatch is in the alpha of the pixels.
 */
export const hatchImage = (
  { colour, opacity, period, stripe }: Hatch,
  ratio: number
): HatchTile => {
  const side = Math.round(period * Math.SQRT2 * ratio);
  // Along a row, a stripe that is `stripe` wide across is `stripe` × √2 wide.
  const width = stripe * Math.SQRT2 * ratio;
  const [red, green, blue] = [1, 3, 5].map(at =>
    Number.parseInt(colour.slice(at, at + 2), 16)
  );
  const data = new Uint8ClampedArray(side * side * 4);

  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      // The stripe is centred on `width / 2`; the pixel centre is half a pixel on from x − y.
      const along = (((x - y) % side) + side) % side;
      const away = Math.abs(along + 0.5 - width / 2);
      const distance = Math.min(away, side - away);
      const cover = Math.min(1, Math.max(0, width / 2 - distance + 0.5));
      const at = (y * side + x) * 4;

      data.set([red, green, blue, Math.round(cover * opacity * 255)], at);
    }
  }

  return { data, height: side, width: side };
};
