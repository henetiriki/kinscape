import type { ComponentProps } from 'react';

import type { ControlState } from '@ks/app/components/foundation/types';

import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/overlays/PlaceRow.module.css';

/**
 * One Place in a picker. It shows the name, an optional "also {name}" note and a second line. The
 * whole row is one button that picks the Place. It has the states of `PickerRow`.
 */
export const PlaceRow = ({
  also,
  line,
  name,
  state,
  ...rest
}: {
  /** The name of the Place on the map date, when it differs from the name that matched. */
  also?: string;
  /** The second line, such as the precision and the innermost Polity. */
  line: string;
  name: string;
  state?: ControlState;
} & Omit<ComponentProps<'button'>, 'children' | 'className' | 'type'>) => (
  <button className={styles.row} data-state={state} type='button' {...rest}>
    <span className={styles.top}>
      <Text as='span' variant='title'>
        {name}
      </Text>
      {also && (
        <span className={styles.also}>
          <Text variant='small'>also {also}</Text>
        </span>
      )}
    </span>
    <Text variant='small'>{line}</Text>
  </button>
);
