import type { ComponentProps } from 'react';

import type { ControlState } from '@ks/app/components/foundation/types';

import styles from '@ks/features/map/components/CountMarker.module.css';

/**
 * One marker for Pins that overlap (PIN-06, EXP-08). It shows the number of Pins and has the
 * name "{count} Pins". With `zoom`, a press zooms in on the group and the name is
 * "{count} Pins, zoom in". `selected` draws the ring of the open Pin. `state` shows a look for the
 * component card.
 */
export const CountMarker = ({
  count,
  selected,
  state,
  zoom,
  ...rest
}: {
  count: number;
  selected?: boolean;
  state?: ControlState;
  zoom?: boolean;
} & Omit<
  ComponentProps<'button'>,
  'aria-label' | 'children' | 'className'
>) => (
  <button
    aria-label={`${count} Pins${zoom ? ', zoom in' : ''}`}
    className={styles.marker}
    data-state={state}
    type='button'
    {...rest}>
    {selected && (
      <span
        aria-hidden='true'
        className={styles.ring}
        data-ring=''
        data-testid='ring'
      />
    )}
    <span className={styles.disc}>{count}</span>
  </button>
);

/** The text of the ocean group, and the start of its name. The list finds the group by it. */
export const OCEAN_GROUP_NAME = 'No known place';

/**
 * The ocean group (PIN-10): one pill, "No known place · {count}", for the Unmapped pins on the Map
 * date. The name is "No known place · {count} Pins", or "· 1 Pin". With `onClick` it is a button
 * with the five looks of the board. With none it is a `span` that has no hover, focus or pressed
 * look, so no user meets a button with no action. `role="img"` gives that `span` its name.
 */
export const OceanGroup = ({
  count,
  onClick,
  selected,
  state,
}: {
  count: number;
  onClick?: () => void;
  selected?: boolean;
  state?: ControlState;
}) => {
  const name = `${OCEAN_GROUP_NAME} · ${count} ${count === 1 ? 'Pin' : 'Pins'}`;
  const inner = (
    <span className={styles.frame}>
      {selected && (
        <span
          aria-hidden='true'
          className={styles.groupRing}
          data-ring=''
          data-testid='ring'
        />
      )}
      <span className={styles.pill}>{`${OCEAN_GROUP_NAME} · ${count}`}</span>
    </span>
  );

  return onClick === undefined ? (
    <span aria-label={name} className={styles.group} role='img'>
      {inner}
    </span>
  ) : (
    <button
      aria-label={name}
      className={`${styles.group} ${styles.press}`}
      data-state={state}
      onClick={onClick}
      type='button'>
      {inner}
    </button>
  );
};
