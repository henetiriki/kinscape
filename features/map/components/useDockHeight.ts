'use client';

import type { RefObject } from 'react';

import { useLayoutEffect } from 'react';

/**
 * Sets `--dock-height` on the box that holds the dock: the real height of the dock, as the cards
 * and the map padding read it (NFR-05). It runs in a layout effect, before the first paint, and a
 * `ResizeObserver` follows each change, so a wrapped dock moves the cards at any width and text size.
 */
export const useDockHeight = (dock: RefObject<HTMLElement | null>) => {
  useLayoutEffect(() => {
    const box = dock.current;

    if (!box) return;

    const layout = box.parentElement!;
    const measure = () =>
      layout.style.setProperty(
        '--dock-height',
        `${box.getBoundingClientRect().height}px`
      );
    const observer = new ResizeObserver(measure);

    measure();
    observer.observe(box);

    return () => {
      observer.disconnect();
      layout.style.removeProperty('--dock-height');
    };
  }, [dock]);
};
