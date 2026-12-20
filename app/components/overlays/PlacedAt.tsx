import type { CSSProperties, ReactNode } from 'react';

import { PopupPointer } from '@ks/app/components/overlays/Popup';

import styles from '@ks/app/components/overlays/PlacedAt.module.css';

/** Gives the popup half the width of the element at its point, so it starts past that element. */
const clearOf = (selector: string) => (node: HTMLElement | null) => {
  const target = document.querySelector<HTMLElement>(selector);

  node?.style.setProperty('--clear', `${(target?.offsetWidth ?? 0) / 2}px`);
};

/**
 * A popup at a map point, in pixels from the corner of the overlay area: on the `side` of the
 * point (left by default), `gap` away, with the point `popup-point-y` down its edge. Near the top of
 * the map the popup stops at the free area, and its pointer keeps pointing at the point.
 *
 * With `fit`, the box sits in a column from `furniture-top` to the top of the dock. A spacer above it
 * shrinks first, so a tall box moves up and then scrolls. The pointer is the column's, so it stays
 * at the point. A `fit` box draws no pointer of its own.
 *
 * `clear` is a selector of an element centred on the point. On the right side, the popup starts
 * `gap` past the edge of that element.
 */
export const PlacedAt = ({
  children,
  clear,
  fit = false,
  gap,
  side = 'left',
  x,
  y,
}: {
  children: ReactNode;
  clear?: string;
  fit?: boolean;
  /** The layout token for the space between the popup and the point. */
  gap: 'pin-popup-gap' | 'popup-gap';
  side?: 'left' | 'right';
  x: number;
  y: number;
}) => (
  <div
    className={styles.placed}
    data-fit={fit ? '' : undefined}
    data-side={side}
    data-testid='placed-at'
    ref={clear === undefined ? undefined : clearOf(clear)}
    style={
      {
        '--gap': `var(--layout-${gap})`,
        '--x': `${x}px`,
        '--y': `${y}px`,
      } as CSSProperties
    }>
    {fit ? (
      <>
        <div className={styles.box}>{children}</div>
        <PopupPointer className={styles.pointer} />
      </>
    ) : (
      children
    )}
  </div>
);
