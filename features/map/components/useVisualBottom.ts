import type { RefObject } from 'react';

import { useLayoutEffect, useState } from 'react';

/**
 * The space from the top of the element to the bottom of the visual viewport, while `open`. The
 * soft keyboard shrinks the visual viewport, so a list that fits this space has no row under the
 * keyboard. The hook adds `offsetTop`, because iOS Safari can scroll the layout viewport when the
 * keyboard opens. With no `visualViewport`, the window height is the bottom.
 */
export const useVisualBottom = (
  ref: RefObject<HTMLElement | null>,
  open: boolean
): number | undefined => {
  const [space, setSpace] = useState<number>();

  useLayoutEffect(() => {
    if (!open) return;

    const viewport = window.visualViewport;
    const measure = () => {
      const bottom = viewport
        ? viewport.offsetTop + viewport.height
        : window.innerHeight;

      setSpace(bottom - ref.current!.getBoundingClientRect().top);
    };

    measure();
    viewport?.addEventListener('resize', measure);
    viewport?.addEventListener('scroll', measure);

    return () => {
      viewport?.removeEventListener('resize', measure);
      viewport?.removeEventListener('scroll', measure);
    };
  }, [open, ref]);

  return space;
};
