'use client';

import type { ComponentProps, ReactNode } from 'react';

import { Button } from '@ks/app/components/actions/Button';
import { TextField } from '@ks/app/components/forms/TextField';
import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/app/components/forms/LookupField.module.css';

type Lookup = {
  /** Shows the busy state of the Look up button while a lookup runs. */
  busy?: boolean;
  /** The results list or a message, under the row. */
  children?: ReactNode;
  label: string;
  /** Disables the Look up button. The button is also disabled while `busy`. */
  lookUpDisabled?: boolean;
  onLookUp: () => void;
} & Omit<ComponentProps<typeof TextField>, 'hideLabel' | 'label' | 'size'>;

/**
 * A text field with a Look up button at its end. The label sits above the row, and the input takes
 * its name from it. The button aligns to the top, so a message under the field never moves it.
 */
export const LookupField = ({
  busy,
  children,
  label,
  lookUpDisabled,
  onLookUp,
  ...rest
}: Lookup) => (
  <div className={styles.stack}>
    <Text variant='label'>{label}</Text>
    <div className={styles.row}>
      <div className={styles.field}>
        <TextField {...rest} hideLabel label={label} />
      </div>
      <Button
        busy={busy ? 'Looking up…' : undefined}
        disabled={lookUpDisabled}
        onClick={onLookUp}
        type='button'
        variant='secondary'
        wrap>
        Look up
      </Button>
    </div>
    {children}
  </div>
);
