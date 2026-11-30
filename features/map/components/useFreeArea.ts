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

const same = (a: Padding | undefined, b: Padding) =>
  a !== undefined && KEYS.every(key => a[key] === b[key]);

/**
 * The map padding: the gaps between each edge of the `overlay` box and the layout that holds it
 * (NFR-05). It is `undefined` until the first measurement, which runs before the first paint. A
 * `ResizeObserver` on both boxes follows each change, so the padding holds at any text size.
 */
export const useFreeArea = (overlay: RefObject<HTMLElement | null>) => {
  const [padding, setPadding] = useState<Padding>();

  useLayoutEffect(() => {
    const box = overlay.current!;
    const layout = box.parentElement!;
    const measure = () => {
      const next = gaps(
        box.getBoundingClientRect(),
        layout.getBoundingClientRect()
      );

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
