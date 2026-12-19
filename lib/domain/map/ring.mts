/** The 24 × 24 box of an icon path (`GLYPH` in `features/map/icons.ts`); the ring centres in it. */
const CENTRE = 12;

/** The share of each dash period that a dash covers: 3.5 of the 5.83 px of the ring on `Map-pin-count.dc.html`. */
const DASH_SHARE = 0.6;

const point = (radius: number, angle: number) =>
  `${(CENTRE + radius * Math.cos(angle)).toFixed(3)} ${(CENTRE + radius * Math.sin(angle)).toFixed(3)}`;

/** The `stroke-dasharray` of the ring on an svg circle: the dash and the gap of one period, to one decimal. */
export const dashArray = ({
  dashes,
  radius,
}: {
  dashes: number;
  radius: number;
}): string => {
  const period = (2 * Math.PI * radius) / dashes;

  return [DASH_SHARE, 1 - DASH_SHARE]
    .map(share => (period * share).toFixed(1))
    .join(' ');
};

/**
 * The path of a dashed ring: one closed arc segment for each dash, around the centre of the box.
 * MapLibre cannot dash a circle paint, so the Pins layer draws this as a filled icon image. The
 * outer edge sits `radius + width / 2` from the centre.
 */
export const dashedRing = ({
  dashes,
  radius,
  width,
}: {
  dashes: number;
  radius: number;
  width: number;
}): string => {
  const period = (2 * Math.PI) / dashes;
  const outer = radius + width / 2;
  const inner = radius - width / 2;

  return Array.from({ length: dashes }, (_, index) => {
    const start = index * period;
    const end = start + period * DASH_SHARE;

    return [
      `M ${point(outer, start)}`,
      `A ${outer} ${outer} 0 0 1 ${point(outer, end)}`,
      `L ${point(inner, end)}`,
      `A ${inner} ${inner} 0 0 0 ${point(inner, start)}`,
      'Z',
    ].join(' ');
  }).join(' ');
};
