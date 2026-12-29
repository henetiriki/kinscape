import type { ReactNode, Ref } from 'react';

import { SLOTS } from '@ks/app/components/layout/slots.mts';

import styles from '@ks/app/components/layout/MapLayout.module.css';

/** The interface declares each slot and does not map `SLOTS`: the design system reads the props from their declarations. */
interface MapLayoutSlots {
  /** The account control, on desktop. */
  account?: ReactNode;
  /** The "Add a pin" button, on desktop: 12px left of the account control. */
  action?: ReactNode;
  /** The map. */
  children?: ReactNode;
  /** The source credits, on desktop. */
  credits?: ReactNode;
  /** The date dock. */
  dock?: ReactNode;
  /** Gets the dock box, so a caller can measure its height. It is not a slot. */
  dockRef?: Ref<HTMLDivElement>;
  /** The Layers button, on a phone. */
  layers?: ReactNode;
  /** The popup area over the map. The box always renders, also with no content. */
  overlay?: ReactNode;
  /** `top` puts the overlay at the slot's top edge; otherwise it centres. */
  overlayAt?: 'top';
  /** Gets the overlay box, so a caller can measure the free map area. It is not a slot. */
  overlayRef?: Ref<HTMLDivElement>;
  /** The side panel, or the sheet on a phone. */
  panel?: ReactNode;
  /** The search bar. */
  search?: ReactNode;
  /** The zoom controls, on desktop. */
  zoom?: ReactNode;
}

/** The ref of each slot box that a caller can measure. The other slots have none. */
const refs = (
  dock: Ref<HTMLDivElement> | undefined,
  overlay: Ref<HTMLDivElement> | undefined
): Partial<Record<string, Ref<HTMLDivElement>>> => ({
  dock,
  overlay,
});

/**
 * The map screen's frame: the map is `children`, and each slot is a placed box over it.
 * Desktop and phone forms switch at `breakpoint`; every edge is a `layout` token.
 * The `overlay` content centres unless `overlayAt` is `top`, which puts it at the slot's top edge.
 * The overlay box always renders, and `overlayRef` gets it. `dockRef` gets the dock box.
 */
export const MapLayout = ({
  children,
  dockRef,
  overlayAt,
  overlayRef,
  ...slots
}: MapLayoutSlots) => (
  <div className={styles.layout}>
    {children}
    {SLOTS.map(
      slot =>
        (slot === 'overlay' || slots[slot]) && (
          <div
            className={styles[slot]}
            data-at={slot === 'overlay' ? overlayAt : undefined}
            data-slot={slot}
            data-testid={`${slot}-slot`}
            key={slot}
            ref={refs(dockRef, overlayRef)[slot]}>
            {slots[slot]}
          </div>
        )
    )}
  </div>
);
