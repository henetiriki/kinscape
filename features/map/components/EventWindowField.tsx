'use client';

import { useId } from 'react';

import { Segmented } from '@ks/app/components/actions/Segmented';
import { Text } from '@ks/app/components/foundation/Text';

import styles from '@ks/features/map/components/EventWindowField.module.css';

const WINDOWS = [0, 1, 5, 10, 25] as const;

const OPTIONS = WINDOWS.map(window => ({
  label: String(window),
  value: String(window),
}));

/** The years before and after a point event in which its Pin shows. */
export const EventWindowField = ({
  onChange,
  value,
}: {
  onChange: (value: (typeof WINDOWS)[number]) => void;
  value: (typeof WINDOWS)[number];
}) => {
  const name = useId();

  return (
    <div className={styles.field}>
      <Text variant='label'>Event window</Text>
      <span className={styles.description}>
        Years before and after a birth, death or other point event
      </span>
      <div className={styles.row}>
        <Segmented
          label='Event window'
          name={name}
          onChange={picked =>
            onChange(Number(picked) as (typeof WINDOWS)[number])
          }
          options={OPTIONS}
          value={String(value)}
        />
        <span className={styles.description}>yrs</span>
      </div>
    </div>
  );
};
