'use client';

import type { PointerEvent, RefObject } from 'react';

import { useEffect, useRef, useState } from 'react';

import type { FanPin } from '@ks/features/map/types';

import { CountMarker } from '@ks/features/map/components/CountMarker';
import { PinFan } from '@ks/features/map/components/PinFan';

import styles from '@ks/features/map/components/PlaceMarker.module.css';

/**
 * While the fan is open, folds it on a press outside the Place and on a mouse move outside it. The
 * fan replaces the count button as it opens, so a browser can lose the leave event. The move then
 * still folds the fan.
 */
const useFoldOutside = (
  root: RefObject<HTMLElement | null>,
  open: boolean,
  setOpen: (open: boolean) => void
) => {
  useEffect(() => {
    if (!open) return;

    const outside = (event: globalThis.PointerEvent) =>
      !root.current?.contains(event.target as Node);
    const foldOnDown = (event: globalThis.PointerEvent) => {
      if (outside(event)) setOpen(false);
    };
    const foldOnMove = (event: globalThis.PointerEvent) => {
      if (event.pointerType === 'mouse' && outside(event)) setOpen(false);
    };

    document.addEventListener('pointerdown', foldOnDown);
    document.addEventListener('pointermove', foldOnMove);

    return () => {
      document.removeEventListener('pointerdown', foldOnDown);
      document.removeEventListener('pointermove', foldOnMove);
    };
  }, [open, root, setOpen]);
};

/**
 * The count marker of Pins that overlap, and its fan (PIN-06, EXP-08). A mouse fans the Pins
 * out on hover and folds them when it leaves. On touch, the first tap fans them out and a tap
 * elsewhere folds them. A click on a fan Pin opens it and folds the fan.
 * With `onZoom`, the marker zooms in: hover shows only its hover look, and a press calls `onZoom`.
 * A press by keyboard is a `click` with `detail` 0.
 */
export const PlaceMarker = ({
  onOpen,
  onZoom,
  pins,
  selected,
}: {
  onOpen: (id: string) => void;
  /** Zooms in on the group. `keyboard` is true for a press by keyboard. With none, the Pins fan out. */
  onZoom?: (keyboard: boolean) => void;
  pins: FanPin[];
  /** The open Pin is one of these Pins. */
  selected?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const hover = (show: boolean) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && !onZoom) setOpen(show);
  };

  useFoldOutside(root, open, setOpen);

  const marker = (
    <CountMarker
      count={pins.length}
      onClick={event => (onZoom ? onZoom(event.detail === 0) : setOpen(true))}
      selected={selected}
      zoom={onZoom !== undefined}
    />
  );

  return (
    <div
      className={styles.place}
      data-open={open || undefined}
      data-testid='place-marker'
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      ref={root}>
      {open ? (
        <PinFan
          onOpen={id => {
            setOpen(false);
            onOpen(id);
          }}
          pins={pins}>
          {marker}
        </PinFan>
      ) : (
        marker
      )}
    </div>
  );
};
