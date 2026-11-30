'use client';

import type { RefObject } from 'react';

import { useLayoutEffect, useState } from 'react';

import type { Padding } from '@ks/features/map/types';

const KEYS = ['bottom', 'left', 'right', 'top'] as const;

/** The gap between each edge of the `box` and the same edge of the `layout`. */
const gaps = (box: DOMRect, layout: DOMRect): Padding => ({
  bottom: layout.bottom - box.bottom,
  left: box.left - layout.left,
  right: layout.right - box.right,
  top: box.top - layout.top,
});

/** The free area stays at least this high and wide: MapLibre cannot fit a view into no area. */
const FLOOR = 1;

/** The padding with room for the floor: the far edges give way, so the gaps stay in step with the box. */
const withFloor = (padding: Padding, layout: DOMRect): Padding => ({
  ...padding,
  bottom: Math.min(
    padding.bottom,
    Math.max(0, layout.height - FLOOR - padding.top)
  ),
  right: Math.min(
    padding.right,
    Math.max(0, layout.width - FLOOR - padding.left)
  ),
});

const same = (a: Padding | undefined, b: Padding) =>
  a !== undefined && KEYS.every(key => a[key] === b[key]);

/**
 * The map padding: the gaps between each edge of the `overlay` box and the layout that holds it
 * (NFR-05). It is `undefined` until the first measurement, which runs before the first paint. A
 * `ResizeObserver` on both boxes follows each change, so the padding holds at any text size. A box
 * with no area (a landscape phone at 200% text) gives up 1px of its bottom and right gap.
 */
export const useFreeArea = (overlay: RefObject<HTMLElement | null>) => {
  const [padding, setPadding] = useState<Padding>();

  useLayoutEffect(() => {
    const box = overlay.current!;
    const layout = box.parentElement!;
    const measure = () => {
      const around = layout.getBoundingClientRect();
      const next = withFloor(gaps(box.getBoundingClientRect(), around), around);

      setPadding(current => (same(current, next) ? current : next));
    };
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(box);
    observer.observe(layout);

    return () => observer.disconnect();
  }, [overlay]);

  return padding;
};
